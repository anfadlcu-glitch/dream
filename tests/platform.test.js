import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateNickname, validatePassword, validateCoverFile, suggestFormat, buildWorkRow, safeNext, pageHere, parseTags, normalizeFandom, searchTerm } from '../js/platform/validate.js';
import { detectInApp, externalOpenUrl } from '../js/platform/inapp.js';
import { createEmptyStory } from '../js/editor/model.js';

test('닉네임 규칙 (DB와 같음)', () => {
  assert.equal(validateNickname('여름'), null);
  assert.equal(validateNickname('summer_01'), null);
  assert.match(validateNickname('a'), /2~12/);
  assert.match(validateNickname('가'.repeat(13)), /2~12/);
  assert.match(validateNickname('여름 바다'), /한글/);
  assert.match(validateNickname('ㅋㅋㅋ'), /한글/);
});

test('비밀번호·표지 파일 검사', () => {
  assert.equal(validatePassword('1234'), null);
  assert.ok(validatePassword('123'));
  assert.equal(validateCoverFile({ type: 'image/png', size: 1000 }), null);
  assert.match(validateCoverFile({ type: 'image/gif', size: 1000 }), /JPG/);
  assert.match(validateCoverFile({ type: 'image/jpeg', size: 3 * 1024 * 1024 }), /2MB/);
});

test('형식 추천: 선택지가 있으면 인터랙티브', () => {
  const s = createEmptyStory();
  assert.equal(suggestFormat(s), 'general');
  s.scenes.scene1.blocks.push({ type: 'choice', options: [] });
  assert.equal(suggestFormat(s), 'interactive');
});

test('발행 데이터 만들기와 검사', () => {
  const s = createEmptyStory();
  s.meta.title = '비 오는 날';
  s.meta.category = 'dream';
  s.meta.warnings = ['짝사랑', ' '];
  let r = buildWorkRow(s, { format: 'interactive', genres: ['로맨스', '없는장르'], visibility: 'public' });
  assert.deepEqual(r.errors, []);
  assert.equal(r.row.category, 'dream');
  assert.deepEqual(r.row.genres, ['로맨스']);
  assert.deepEqual(r.row.warnings, ['짝사랑']);
  assert.equal(r.row.cover_path, null);

  r = buildWorkRow(s, { visibility: 'private', isNew: true, password: '' });
  assert.match(r.errors.join(), /비밀번호/);
  r = buildWorkRow(s, { visibility: 'private', isNew: false, hadPassword: true, password: '' });
  assert.deepEqual(r.errors, [], '이미 비밀번호가 있으면 다시 안 써도 됨');

  r = buildWorkRow(s, { visibility: 'public', hasNewCover: true });
  assert.match(r.errors.join(), /출처/);
  r = buildWorkRow(s, { visibility: 'public', coverPath: 'u/a.png', coverSource: 'ai' });
  assert.deepEqual(r.errors, []);
  assert.equal(r.row.cover_source, 'ai');

  s.meta.title = '';
  assert.match(buildWorkRow(s, {}).errors.join(), /제목/);
});

test('로그인 후 돌아갈 주소는 우리 사이트 안만', () => {
  assert.equal(safeNext('editor.html'), 'editor.html');
  assert.equal(safeNext('./read.html?id=1#comments'), 'read.html?id=1#comments');
  // GitHub Pages(계정명.github.io/저장소명/)에서 사이트 밖으로 나가는 절대 경로는 거부
  assert.equal(safeNext('/editor.html'), null);
  assert.equal(safeNext('../other/index.html'), null);
  assert.equal(safeNext('javascript:alert(1)'), null);
  assert.equal(safeNext('read.html?x=1\\evil'), null);
  assert.equal(safeNext('https://evil.com'), null);
  assert.equal(safeNext('//evil.com'), null);
  assert.equal(safeNext('/\\evil.com'), null);
  assert.equal(safeNext(null), null);
  assert.equal(pageHere({ pathname: '/dream/read.html', search: '?id=1', hash: '' }), 'read.html?id=1');
  assert.equal(pageHere({ pathname: '/dream/', search: '' }), 'index.html');
  assert.equal(safeNext(pageHere({ pathname: '/dream/work.html', search: '?id=w1' }, '#comments')), 'work.html?id=w1#comments');
});

test('지뢰 태그 입력 정리', () => {
  assert.deepEqual(parseTags(' 사망, 공포 ,사망,, '), ['사망', '공포']);
});

const UA = {
  xIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Twitter for iPhone/10.0',
  xAndroid: 'Mozilla/5.0 (Linux; Android 14; SM-S918N; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36 TwitterAndroid',
  kakao: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.4.5',
  safari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  chrome: 'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36',
};

test('인앱 브라우저 알아보기', () => {
  assert.deepEqual(detectInApp(UA.xIos), { inApp: true, name: 'X(트위터)', os: 'ios' });
  assert.equal(detectInApp(UA.xAndroid).os, 'android');
  assert.equal(detectInApp(UA.kakao).name, '카카오톡');
  assert.equal(detectInApp(UA.safari).inApp, false);
  assert.equal(detectInApp(UA.chrome).inApp, false);
});

test('외부 브라우저로 여는 주소', () => {
  const url = 'https://example.github.io/account.html?next=%2Feditor.html';
  assert.equal(externalOpenUrl(url, UA.safari), null);
  assert.equal(externalOpenUrl(url, UA.xIos), null, '아이폰은 자동으로 못 엶 → 안내만');
  assert.match(externalOpenUrl(url, UA.kakao), /^kakaotalk:\/\/web\/openExternal\?url=https%3A/);
  assert.equal(externalOpenUrl(url, UA.xAndroid), 'intent://example.github.io/account.html?next=%2Feditor.html#Intent;scheme=https;package=com.android.chrome;end');
});

test('엔딩 달성률 글자', async () => {
  const { formatRate, friendlyError, coverUrl } = await import('../js/platform/api.js');
  assert.equal(formatRate({ plays: 0, endings: {} }, 'a'), null);
  assert.equal(formatRate({ plays: 8, endings: { a: 1 } }, 'a'), '이 엔딩을 본 독자 12.5% (1명 / 8명)');
  assert.equal(formatRate({ plays: 3, endings: {} }, 'b'), '이 엔딩을 본 독자 0% (0명 / 3명)');
  assert.match(friendlyError({ code: '23505', message: 'duplicate key' }), /이미/);
  assert.match(friendlyError({ message: 'new row violates row-level security policy' }), /권한/);
  assert.match(coverUrl('u1/a b.png'), /\/storage\/v1\/object\/public\/covers\/u1\/a%20b\.png$/);
});

test('원작 이름 정리와 발행 데이터', () => {
  assert.equal(normalizeFandom('  #  원작   이름 '), '원작 이름');
  assert.equal(normalizeFandom(null), '');
  const story = (category, fandom) => ({ meta: { title: '제목', category, fandom }, scenes: {} });
  assert.equal(buildWorkRow(story('dream', '#내 원작'), {}).row.fandom, '내 원작');
  assert.equal(buildWorkRow(story('fanfic', '   '), {}).row.fandom, null, '비어 있으면 없음');
  assert.equal(buildWorkRow(story('original', '원작'), {}).row.fandom, null, '1차 창작은 원작 없음');
  assert.match(buildWorkRow(story('dream', '가'.repeat(51)), {}).errors.join(), /원작 이름은 50자/);
});

test('검색어 정리: 서버 검색 문법을 깨는 글자 제거', () => {
  assert.equal(searchTerm('  #소꿉친구 '), '소꿉친구');
  assert.equal(searchTerm('a,b),title.eq.x'), 'a b title eq x');
  assert.equal(searchTerm('100% "진심" *'), '100 진심');
  assert.equal(searchTerm(',,,'), '');
  assert.equal(searchTerm('가'.repeat(40)).length, 30);
});

// ── 리뉴얼: 발행할 때 외모 묘사·첫 문장·분량 ──
import { storyChars, storyHook } from '../js/engine/summary.js';

test('발행 row에 외모 묘사(정해진 값만)·첫 문장·분량이 자동으로 들어감', () => {
  const story = {
    meta: { title: '밤', category: 'dream' }, start: 's',
    reader: { fields: { 이름: { label: '이름', default: '서윤' } } },
    characters: { c1: { name: '은우' } },
    scenes: { s: { blocks: [
      { type: 'narration', text: '비가 왔다.', if: { flag: 'x' } },
      { type: 'messenger', messages: [{ divider: '다음 날' }, { from: 'c1', text: '{이름:아} 자?' }, { from: 'me', text: '아니' }, { from: 'c1', text: '셋째 줄' }] },
    ] } },
  };
  const { row } = buildWorkRow(story, { appearance: 'described' });
  assert.equal(row.appearance, 'described');
  assert.equal(row.hook, '은우: 서윤아 자?\n나: 아니', '조건부 글은 건너뛰고 앞의 2줄, 이름은 기본 이름으로');
  assert.equal(row.chars, storyChars(story));
  assert.equal(buildWorkRow(story, { appearance: 'url(x)' }).row.appearance, 'none');
});

test('분량은 독자가 읽는 글만 셈, 첫 문장은 200자로 자름', () => {
  const story = { start: 's', scenes: { s: { blocks: [
    { type: 'narration', text: '가나다' },
    { type: 'choice', prompt: '라마', options: [{ text: '바', goto: 'zzzzzzzz' }] },
  ] } } };
  assert.equal(storyChars(story), 6);
  assert.equal(storyHook({ start: 's', scenes: { s: { blocks: [{ type: 'narration', text: '가'.repeat(300) }] } } }).length, 200);
  assert.equal(storyHook({ start: 's', scenes: { s: { blocks: [] } } }), null);
});

test('작가 링크: https만, 2개까지, 이름 필수 (서버 규칙과 같음)', async () => {
  const { normalizeLinks, buildWorkRow } = await import('../js/platform/validate.js');
  assert.deepEqual(normalizeLinks([{ label: ' X ', url: ' https://x.com/me ' }, { label: '', url: '' }]), { links: [{ label: 'X', url: 'https://x.com/me' }], errors: [] });
  for (const url of ['javascript:alert(1)', 'http://x.com', 'https://x.com/"onclick', 'https://localhost', 'data:text/html,hi']) {
    assert.ok(normalizeLinks([{ label: 'a', url }]).errors.length, url);
  }
  assert.ok(normalizeLinks([{ label: '', url: 'https://x.com' }]).errors.length);
  assert.ok(normalizeLinks([{ label: '가'.repeat(21), url: 'https://x.com' }]).errors.length);
  assert.ok(normalizeLinks([1, 2, 3].map((n) => ({ label: `l${n}`, url: `https://a${n}.com` }))).errors.length);
  const { row } = buildWorkRow({ meta: { title: 't' }, scenes: {}, endings: {} }, { links: [{ label: 'X', url: 'https://x.com' }], commentsOff: true });
  assert.deepEqual(row.links, [{ label: 'X', url: 'https://x.com' }]);
  assert.equal(row.comments_off, true);
});

// ── 로그인 수단: 카카오 · 구글 ──
test('로그인 수단은 카카오·구글 두 가지, 모르는 수단은 거절', async () => {
  const api = await import('../js/platform/api.js');
  assert.deepEqual(Object.keys(api.LOGIN_PROVIDERS), ['kakao', 'google']);
  assert.equal(api.providerLabel({ app_metadata: { provider: 'google' } }), '구글');
  assert.equal(api.providerLabel({ app_metadata: { provider: 'kakao' } }), '카카오');
  assert.equal(api.providerLabel({ app_metadata: { provider: 'github' } }), '');
  assert.equal(api.providerLabel(null), '');
  await assert.rejects(api.signInWith('github', 'http://localhost/'), /지원하지 않는/);
});

test('서버 표가 없을 때(스키마 미설치) 영어 대신 한국어 안내', async () => {
  const { friendlyError } = await import('../js/platform/api.js');
  const msg = friendlyError({ code: 'PGRST205', message: "Could not find the table 'public.profiles' in the schema cache" });
  assert.match(msg, /준비 중/);
  assert.match(msg, /schema\.sql/);
});
