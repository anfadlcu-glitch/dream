// 구글에 직접 연결하는 로그인 (구글 화면에 Supabase 주소 대신 우리 사이트 주소가 뜨게)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildGoogleUrl, parseGoogleHash, checkPending, sha256Hex, GOOGLE_AUTH_URL } from '../js/platform/google-login.js';

test('구글 주소: 증표(id_token)를 우리 account.html로 돌려받고, nonce·state를 붙임', () => {
  const u = new URL(buildGoogleUrl({ clientId: 'abc.apps.googleusercontent.com', redirectUri: 'https://anfadlcu-glitch.github.io/dream/account.html', hashedNonce: 'h', state: 's' }));
  assert.equal(`${u.origin}${u.pathname}`, GOOGLE_AUTH_URL);
  assert.equal(u.searchParams.get('redirect_uri'), 'https://anfadlcu-glitch.github.io/dream/account.html');
  assert.equal(u.searchParams.get('response_type'), 'id_token');
  assert.equal(u.searchParams.get('nonce'), 'h');
  assert.equal(u.searchParams.get('state'), 's');
  assert.equal(u.searchParams.get('scope'), 'openid email profile');
});

test('돌아온 주소 읽기: 증표·취소·관계없는 주소', () => {
  assert.deepEqual(parseGoogleHash('#state=s&id_token=t.o.k'), { token: 't.o.k', state: 's' });
  assert.deepEqual(parseGoogleHash('#error=access_denied&state=s'), { error: 'access_denied', state: 's' });
  assert.equal(parseGoogleHash('#comments'), null);
  assert.equal(parseGoogleHash(''), null);
});

test('state가 다르거나 10분이 지났거나 요청이 없으면 거절', () => {
  const now = 1_000_000;
  assert.equal(checkPending({ state: 's', at: now - 1000 }, 's', now), null);
  assert.match(checkPending({ state: 's', at: now }, 'x', now), /맞지 않아요/);
  assert.match(checkPending({ state: 's', at: now - 11 * 60 * 1000 }, 's', now), /시간이 지났어요/);
  assert.match(checkPending(null, 's', now), /찾지 못했어요/);
  assert.match(checkPending({ state: '', at: now }, '', now), /맞지 않아요/);
});

test('nonce는 SHA-256 16진수로 구글에 보냄 (Supabase 방식)', async () => {
  assert.equal(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('config에는 공개 클라이언트 ID만 (보안 비밀번호 금지)', () => {
  const src = readFileSync(new URL('../js/platform/config.js', import.meta.url), 'utf8');
  const id = /GOOGLE_CLIENT_ID = '([^']*)'/.exec(src)[1];
  assert.ok(id === '' || /^[\w-]+\.apps\.googleusercontent\.com$/.test(id), id);
  assert.ok(!/GOCSPX-/.test(src), '구글 클라이언트 보안 비밀번호(GOCSPX-…)가 들어 있으면 안 돼요');
});
