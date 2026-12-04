/**
 * 서버(Supabase)와 이야기하는 함수 모음
 *
 * 화면 코드는 supabase를 직접 부르지 않고 이 파일의 함수만 써요.
 * → 나중에 서버를 바꾸더라도 이 파일만 고치면 됩니다.
 *
 * 필요한 것: 페이지에 <script src="js/vendor/supabase-2.119.2.js"></script> (window.supabase)
 */
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { searchTerm } from './validate.js';

let client = null;

/** 로그인 정보 저장소: localStorage가 막히면 메모리에 (인앱 브라우저 대비) */
function safeAuthStorage() {
  const memory = new Map();
  let ls = null;
  try {
    ls = globalThis.localStorage;
    ls.setItem('__sb_test__', '1');
    ls.removeItem('__sb_test__');
  } catch {
    ls = null;
  }
  return {
    getItem(key) {
      try {
        if (ls) {
          const v = ls.getItem(key);
          if (v !== null) return v;
        }
      } catch { /* 무시 */ }
      return memory.has(key) ? memory.get(key) : null;
    },
    setItem(key, value) {
      memory.set(key, value);
      try { ls?.setItem(key, value); } catch { /* 무시 */ }
    },
    removeItem(key) {
      memory.delete(key);
      try { ls?.removeItem(key); } catch { /* 무시 */ }
    },
  };
}

/** 서버 연결. 라이브러리를 못 불러왔으면 null */
export function getClient() {
  if (client) return client;
  const lib = globalThis.supabase;
  if (!lib?.createClient) return null;
  client = lib.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: safeAuthStorage(),
    },
  });
  return client;
}

function need() {
  const c = getClient();
  if (!c) throw new Error('서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.');
  return c;
}

/** Supabase 에러를 한국어 안내로 */
export function friendlyError(error) {
  const msg = String(error?.message ?? error ?? '');
  const code = error?.code;
  if (code === '23505' || /duplicate key/.test(msg)) return '이미 있는 값이에요.';
  if (code === '42501' || /permission denied|row-level security/.test(msg)) return '권한이 없어요. 로그인 상태를 확인해 주세요.';
  if (/Failed to fetch|NetworkError|network/i.test(msg)) return '서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.';
  if (/JWT|token/i.test(msg)) return '로그인이 만료됐어요. 다시 로그인해 주세요.';
  return msg || '알 수 없는 오류가 났어요.';
}

function check({ data, error }) {
  if (error) {
    const e = new Error(friendlyError(error));
    e.code = error.code;
    throw e;
  }
  return data;
}

// ── 로그인 ──
export async function getUser() {
  const c = getClient();
  if (!c) return null;
  const { data } = await c.auth.getSession();
  return data.session?.user ?? null;
}

export async function signInWithKakao(redirectTo) {
  const { error } = await need().auth.signInWithOAuth({ provider: 'kakao', options: { redirectTo } });
  if (error) throw new Error(friendlyError(error));
}

export async function signOut() {
  await need().auth.signOut();
}

export async function getProfile(userId) {
  if (!userId) return null;
  return check(await need().from('profiles').select('id, nickname, created_at').eq('id', userId).maybeSingle());
}

export async function createProfile(userId, nickname) {
  return check(await need().from('profiles').insert({ id: userId, nickname, age_confirmed: true }).select().single());
}

export async function updateNickname(userId, nickname) {
  return check(await need().from('profiles').update({ nickname }).eq('id', userId).select().single());
}

/** 로그인 + 프로필을 한 번에: { user, profile } */
export async function getMe() {
  const user = await getUser();
  if (!user) return { user: null, profile: null };
  try {
    return { user, profile: await getProfile(user.id) };
  } catch {
    return { user, profile: null };
  }
}

// ── 작품 목록·읽기 ──
// work_list = 목록 전용 표 (작가 닉네임·읽은 사람 수 포함, 본문 없음). schema.sql 참고
const LIST_COLUMNS = 'id, title, summary, category, format, genres, warnings, fandom, cover_path, cover_source, created_at, author_nickname, plays';

/**
 * 공개 작품 목록
 * filters: { category, format, genre, fandom, excludeTags: [], q(검색어), sort: 'new' | 'popular' }
 */
export async function listWorks(filters = {}, { page = 0, pageSize = 20 } = {}) {
  let q = need().from('work_list').select(LIST_COLUMNS)
    .eq('visibility', 'public').eq('blinded', false);
  if (filters.category) q = q.eq('category', filters.category);
  if (filters.format) q = q.eq('format', filters.format);
  if (filters.genre) q = q.contains('genres', [filters.genre]);
  if (filters.fandom) q = q.eq('fandom', filters.fandom);
  if (filters.excludeTags?.length) {
    const list = filters.excludeTags.map((t) => `"${String(t).replace(/["\\]/g, '')}"`).join(',');
    q = q.not('warnings', 'ov', `{${list}}`);
  }
  const term = searchTerm(filters.q);
  if (term) q = q.or(`title.ilike.*${term}*,fandom.ilike.*${term}*`);
  if (filters.sort === 'popular') q = q.order('plays', { ascending: false });
  q = q.order('created_at', { ascending: false }).range(page * pageSize, page * pageSize + pageSize - 1);
  const rows = check(await q);
  // 화면 코드는 author.nickname 모양을 씀
  return rows.map((r) => ({ ...r, author: { nickname: r.author_nickname } }));
}

/** 인기 태그: [{ kind: 'fandom' | 'genre', tag, works }] */
export async function popularTags(limit = 12) {
  return check(await need().rpc('popular_tags', { p_limit: limit })) ?? [];
}

/** 작품 하나. 비공개(또는 없음)면 null */
export async function getWork(id) {
  return check(await need().from('works').select(`*, author:profiles(nickname)`).eq('id', id).maybeSingle());
}

/** 비공개 작품을 비밀번호로 열기. 틀리면 null */
export async function openPrivateWork(id, password) {
  const rows = check(await need().rpc('open_private_work', { p_work: id, p_password: password }));
  const work = rows?.[0] ?? null;
  if (!work) return null;
  const profile = await getProfile(work.author_id).catch(() => null);
  return { ...work, author: profile ? { nickname: profile.nickname } : null };
}

export async function myWorks(userId) {
  return check(await need().from('works')
    .select('id, title, visibility, blinded, format, category, cover_path, updated_at')
    .eq('author_id', userId).order('updated_at', { ascending: false }));
}

export function coverUrl(path) {
  if (!path) return null;
  return `${SUPABASE_URL}/storage/v1/object/public/covers/${path.split('/').map(encodeURIComponent).join('/')}`;
}

// ── 발행 ──
export async function insertWork(row) {
  return check(await need().from('works').insert(row).select('id').single());
}

/** 고치기. 내 작품이 아니거나 없으면 null */
export async function updateWork(id, row) {
  return check(await need().from('works').update(row).eq('id', id).select('id').maybeSingle());
}

export async function deleteWork(id) {
  return check(await need().from('works').delete().eq('id', id).select('id, cover_path').maybeSingle());
}

export async function setWorkPassword(id, password) {
  check(await need().rpc('set_work_password', { p_work: id, p_password: password }));
}

export async function uploadCover(userId, file) {
  const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type] ?? 'img';
  const name = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}${Math.random().toString(36).slice(2)}`;
  const path = `${userId}/${name}.${ext}`;
  check(await need().storage.from('covers').upload(path, file, { contentType: file.type, upsert: false }));
  return path;
}

export async function removeCover(path) {
  if (!path) return;
  await need().storage.from('covers').remove([path]).catch(() => {});
}

// ── 신고 ──
export async function reportWork(workId, reason, detail) {
  check(await need().from('reports').insert({ work_id: workId, reason, detail: detail ?? '' }));
}

// ── 엔딩 달성률 ──
export async function recordPlay(workId) {
  await need().rpc('record_play', { p_work: workId });
}

export async function recordEnding(workId, endingId) {
  await need().rpc('record_ending', { p_work: workId, p_ending: endingId });
}

/** { plays, endings: { endingId: 횟수 } } */
export async function getEndingStats(workId) {
  const c = need();
  const [plays, endings] = await Promise.all([
    c.from('work_stats').select('plays').eq('work_id', workId).maybeSingle(),
    c.from('ending_stats').select('ending_id, reaches').eq('work_id', workId),
  ]);
  const map = {};
  for (const row of check(endings) ?? []) map[row.ending_id] = Number(row.reaches);
  return { plays: Number(check(plays)?.plays ?? 0), endings: map };
}

/** 달성률 글자: "이 엔딩을 본 독자 12%" */
export function formatRate(stats, endingId) {
  const reaches = stats?.endings?.[endingId] ?? 0;
  if (!stats?.plays) return null;
  const pct = Math.min(100, Math.round((reaches / stats.plays) * 1000) / 10);
  return `이 엔딩을 본 독자 ${pct}% (${reaches}명 / ${stats.plays}명)`;
}
