// @ts-check
/**
 * 구글 로그인 (구글에 직접 연결)
 *
 * 왜: Supabase의 구글 로그인을 그대로 쓰면 구글 화면에 「xxxx.supabase.co(으)로 이동」이 떠서
 *     독자가 해킹처럼 느낄 수 있어요. 그래서 구글이 우리 사이트 주소(account.html)로 바로 돌아오게 하고,
 *     구글이 준 로그인 증표(id_token)를 Supabase에 넘겨 로그인해요 (signInWithIdToken).
 *     구글 화면에는 우리 사이트 주소(anfadlcu-glitch.github.io)가 떠요.
 *
 * 안전장치
 *  - state: 우리가 보낸 요청에서 돌아온 게 맞는지 (다른 사이트가 억지로 로그인시키는 것 막기)
 *  - nonce: 이 증표가 이번 요청 것인지. 구글에는 SHA-256 값을, Supabase에는 원래 값을 보내요 (Supabase 방식)
 *  - 둘 다 10분 지나면 버려요. 증표는 주소창에서 바로 지워요
 *  - 외부 스크립트를 쓰지 않아요 (구글 주소로 '이동'만 함 → CSP 그대로)
 *
 * 필요한 것: config.js의 GOOGLE_CLIENT_ID (공개해도 되는 값). 비어 있으면 예전 방식(Supabase 경유)으로 해요.
 */

const KEY = 'inovel:googleLogin';
const MAX_AGE_MS = 10 * 60 * 1000;
export const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';

/** 구글 로그인 화면 주소 */
export function buildGoogleUrl({ clientId, redirectUri, hashedNonce, state }) {
  const url = new URL(GOOGLE_AUTH_URL);
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'id_token',
    scope: 'openid email profile',
    nonce: hashedNonce,
    state,
    prompt: 'select_account',
  }).toString();
  return url.toString();
}

/** 구글에서 돌아온 주소의 #id_token=… 읽기. 구글 응답이 아니면 null */
export function parseGoogleHash(hash) {
  const p = new URLSearchParams(String(hash ?? '').replace(/^#/, ''));
  if (p.has('id_token')) return { token: p.get('id_token'), state: p.get('state') ?? '' };
  if (p.has('error') && p.has('state')) return { error: p.get('error'), state: p.get('state') ?? '' };
  return null;
}

/** 저장해 둔 요청과 맞는지 (state 같음 + 10분 안) */
export function checkPending(pending, state, now = Date.now()) {
  if (!pending || typeof pending !== 'object') return '로그인 요청을 찾지 못했어요. 다시 눌러 주세요.';
  if (!state || pending.state !== state) return '로그인 요청이 맞지 않아요. 다시 눌러 주세요.';
  if (!(now - Number(pending.at) < MAX_AGE_MS)) return '로그인 시간이 지났어요. 다시 눌러 주세요.';
  return null;
}

function randomHex(bytes = 32) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

// 페이지를 오가도 남아야 해서 sessionStorage (막힌 브라우저면 null → 예전 방식으로)
function session() {
  try {
    const s = window.sessionStorage;
    s.setItem(`${KEY}:test`, '1');
    s.removeItem(`${KEY}:test`);
    return s;
  } catch {
    return null;
  }
}

/**
 * 구글 화면으로 이동. 이동했으면 true, 할 수 없으면 false (부른 쪽이 Supabase 방식으로)
 * @param {{ clientId: string, redirectUri: string, next?: string }} o
 */
export async function startGoogleLogin({ clientId, redirectUri, next = '' }) {
  const store = session();
  if (!clientId || !store || !globalThis.crypto?.subtle) return false;
  const nonce = randomHex();
  const state = randomHex(16);
  store.setItem(KEY, JSON.stringify({ nonce, state, next, at: Date.now() }));
  location.assign(buildGoogleUrl({ clientId, redirectUri, hashedNonce: await sha256Hex(nonce), state }));
  return true;
}

/**
 * account.html이 열릴 때: 구글에서 돌아온 거면 Supabase에 로그인.
 * @param {(token: string, nonce: string) => Promise<void>} signIn
 * @returns {Promise<{ next: string } | { error: string } | null>} 구글 응답이 아니면 null
 */
export async function finishGoogleLogin(signIn) {
  const got = parseGoogleHash(location.hash);
  if (!got) return null;
  // 증표가 주소창·방문 기록에 남지 않게 바로 지움
  history.replaceState(null, '', `${location.pathname}${location.search}`);
  const store = session();
  let pending = null;
  try { pending = JSON.parse(store?.getItem(KEY) ?? 'null'); } catch { pending = null; }
  store?.removeItem(KEY);
  const problem = checkPending(pending, got.state);
  if (problem) return { error: problem };
  if ('error' in got) return { error: got.error === 'access_denied' ? '구글 로그인을 취소했어요.' : `구글 로그인 실패 (${got.error})` };
  try {
    await signIn(String(got.token), pending.nonce);
  } catch (e) {
    return { error: e instanceof Error ? e.message : '구글 로그인에 실패했어요.' };
  }
  return { next: typeof pending.next === 'string' ? pending.next : '' };
}
