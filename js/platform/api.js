/**
 * 서버(Supabase)와 이야기하는 함수 모음
 *
 * 화면 코드는 supabase를 직접 부르지 않고 이 파일의 함수만 써요.
 * → 나중에 서버를 바꾸더라도 이 파일만 고치면 됩니다.
 *
 * 필요한 것: 페이지에 <script src="js/vendor/supabase-2.119.2.js"></script> (window.supabase)
 */
import { seriesTitle } from '../engine/episode-reads.js?v=ep1';
import { SUPABASE_URL, SUPABASE_KEY, GOOGLE_CLIENT_ID } from './config.js';
import { startGoogleLogin } from './google-login.js';
import { searchTerm } from './validate.js';
import { filterFanShelf } from './fan-shelf.js';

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
  if (code === 'PGRST201') return '작품 정보를 불러오는 데 문제가 생겼어요. 잠시 뒤 다시 열어 주세요.';
  // 표가 없음 = Supabase에 supabase/schema.sql을 아직 안 돌림 (README 6-1)
  if (code === 'PGRST205' || code === '42P01' || /schema cache|does not exist/.test(msg)) return '사이트 서버가 아직 준비 중이에요. 잠시 뒤 다시 시도해 주세요. (관리자: README 6-1의 schema.sql 실행 필요)';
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

/** 로그인 수단: 카카오 · 구글 (Supabase 대시보드에서 둘 다 켜 둬야 해요. README 6장) */
export const LOGIN_PROVIDERS = { kakao: '카카오', google: '구글' };

export async function signInWith(provider, redirectTo, { next = '' } = {}) {
  if (!Object.hasOwn(LOGIN_PROVIDERS, provider)) throw new Error('지원하지 않는 로그인 방법이에요.');
  // 구글: 클라이언트 ID가 있으면 구글에 직접 연결 (구글 화면에 우리 사이트 주소가 뜸). google-login.js
  if (provider === 'google' && GOOGLE_CLIENT_ID) {
    const back = new URL(redirectTo);
    if (await startGoogleLogin({ clientId: GOOGLE_CLIENT_ID, redirectUri: `${back.origin}${back.pathname}`, next })) return;
  }
  const options = provider === 'google'
    ? { redirectTo, queryParams: { prompt: 'select_account' } } // 구글: 여러 계정 중 고르게
    : { redirectTo };
  const { error } = await need().auth.signInWithOAuth({ provider, options });
  if (error) throw new Error(friendlyError(error));
}
export const signInWithKakao = (redirectTo) => signInWith('kakao', redirectTo);

/** 구글이 준 로그인 증표로 Supabase 로그인 (google-login.js의 finishGoogleLogin이 부름) */
export async function signInWithGoogleToken(token, nonce) {
  const { error } = await need().auth.signInWithIdToken({ provider: 'google', token, nonce });
  if (error) throw new Error(friendlyError(error));
}

/** 지금 로그인한 수단 이름 (카카오/구글), 모르면 '' */
export function providerLabel(user) {
  const p = user?.app_metadata?.provider;
  return LOGIN_PROVIDERS[p] ?? '';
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
const LIST_COLUMNS = 'id, title, summary, category, format, genres, warnings, fandom, cover_path, cover_source, created_at, author_nickname, plays, likes, reposts, bookmarks, comments, comments_off, appearance, hook, chars';

/**
 * 공개 작품 목록
 * filters: { category, fanShelf, format, genre, fandom, appearance, excludeTags: [], q(검색어), sort: 'new' | 'popular' | 'likes' }
 */
// 연재 회차 묶기 칸 (supabase/operations/series-enable.sql). 서버에 아직 없으면 예전 목록으로 돌아가요.
// installment_mode(상태 딱지용)는 나중에 더해진 칸이라, 그것만 없으면 그것만 빼고 다시 해요.
const SERIES_COLUMNS = ', series_id, series_no, series_done, episode_count, latest_at';
const STATUS_COLUMN = ', installment_mode';
let seriesColumns = true;
let statusColumn = true;
const missingSeriesColumn = (error) => error?.code === '42703' || /series_|episode_count|latest_at|installment_mode/.test(error?.message ?? '');
const missingStatusColumn = (error) => /installment_mode/.test(error?.message ?? '');
/** build(칸, 연재칸있음) → 요청. 연재 칸이 없다는 오류면 예전 칸으로 다시 */
async function seriesAwareList(build) {
  if (seriesColumns && statusColumn) {
    const res = await build(LIST_COLUMNS + SERIES_COLUMNS + STATUS_COLUMN, true);
    if (!res.error || !missingSeriesColumn(res.error)) return res;
    if (missingStatusColumn(res.error)) statusColumn = false;
    else seriesColumns = false;
  }
  if (seriesColumns) {
    const res = await build(LIST_COLUMNS + SERIES_COLUMNS, true);
    if (!res.error || !missingSeriesColumn(res.error)) return res;
    seriesColumns = false;
  }
  return build(LIST_COLUMNS, false);
}

export async function listWorks(filters = {}, { page = 0, pageSize = 20 } = {}) {
  return withAuthor(check(await seriesAwareList((columns, series) => listQuery(columns, series, filters, page, pageSize))));
}

function listQuery(columnsList, series, filters, page, pageSize) {
  let q = applyFilters(need().from('work_list').select(columnsList), filters);
  if (series) q = q.is('series_id', null); // 2화부터는 첫 화 카드 한 장에 모아요
  const term = searchTerm(filters.q);
  if (term) {
    const columns = filters.category === 'original' ? ['title', 'author_nickname', 'summary']
      : filters.fanShelf ? ['title', 'fandom', 'summary'] : ['title', 'fandom'];
    q = q.or(columns.map((column) => `${column}.ilike.*${term}*`).join(','));
  }
  if (filters.sort === 'popular') q = q.order('plays', { ascending: false });
  if (filters.sort === 'likes') q = q.order('likes', { ascending: false }).order('plays', { ascending: false });
  // 새로운 순: 새 회차가 올라온 연재도 위로
  return q.order(series ? 'latest_at' : 'created_at', { ascending: false }).range(page * pageSize, page * pageSize + pageSize - 1);
}

/** Only the signed-in reader's own bookmarks (RLS); omit no-longer-public works. */
export async function listBookmarkedWorks() {
  const client = need();
  const saved = check(await client.from('bookmarks').select('work_id')
    .order('created_at', { ascending: false }).limit(50)) ?? [];
  const ids = saved.map((row) => row.work_id);
  if (!ids.length) return [];
  const rows = withAuthor(check(await applyFilters(client.from('work_list').select(LIST_COLUMNS), {}).in('id', ids)));
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.map((id) => byId.get(id)).filter(Boolean);
}

/** 화면 코드는 author.nickname 모양을 씀 */
// 회차가 묶인 첫 화는 목록에서 작품 이름("…1화"를 뗀 제목)과 전체 회차 수로 보여요.
const withAuthor = (rows) => (rows ?? []).map((r) => ({
  ...r, author: { nickname: r.author_nickname },
  ...(Number(r.episode_count) > 0 ? { title: seriesTitle(r.title), episode_title: r.title, series_total: Number(r.episode_count) + 1 } : {}),
}));

/** 공개 작품만 + 거르기(분류·형식·장르·원작·외모 묘사·지뢰 태그) */
function applyFilters(q, filters) {
  q = q.eq('visibility', 'public').eq('blinded', false);
  if (filters.fanShelf) q = filterFanShelf(q, filters.fanShelf);
  else if (filters.category) q = q.eq('category', filters.category);
  if (filters.appearance === 'none' || filters.appearance === 'described') q = q.eq('appearance', filters.appearance);
  if (filters.format) q = q.eq('format', filters.format);
  const genres = [...new Set([filters.genre, filters.categoryGenre].filter(Boolean))];
  if (genres.length) q = q.contains('genres', genres);
  if (filters.fandom) q = q.eq('fandom', filters.fandom);
  if (filters.excludeTags?.length) {
    const list = filters.excludeTags.map((t) => `"${String(t).replace(/["\\]/g, '')}"`).join(',');
    q = q.not('warnings', 'ov', `{${list}}`);
  }
  return q;
}

/**
 * 탐색: 첫 문장 블라인드 뽑기용. 첫 2줄(hook)이 있는 최근 작품 중에서 섞어서 돌려줌
 * (제목·작가는 화면에서 가렸다가 독자가 고르면 보여 줘요)
 */
export async function blindHooks(filters = {}, count = 12) {
  const rows = withAuthor(check(await seriesAwareList((columnsList, series) => {
    const q = applyFilters(need().from('work_list').select(columnsList), filters);
    return (series ? q.is('series_id', null) : q).not('hook', 'is', null).order('created_at', { ascending: false }).limit(60);
  })));
  for (let i = rows.length - 1; i > 0; i--) { // 섞기
    const j = Math.floor(Math.random() * (i + 1));
    [rows[i], rows[j]] = [rows[j], rows[i]];
  }
  return rows.slice(0, count);
}

/** 여운 키워드 모아 보기: [{ keyword, votes }] */
export async function afterglowKeywords() {
  return (check(await need().rpc('afterglow_keywords')) ?? []).map((r) => ({ keyword: r.keyword, votes: Number(r.votes) }));
}

/** 그 키워드를 많이 받은 작품 (많은 순) */
export async function afterglowWorks(keyword, filters = {}) {
  const ranked = check(await need().rpc('afterglow_works', { p_keyword: keyword, p_limit: 30 })) ?? [];
  if (!ranked.length) return [];
  const votes = new Map(ranked.map((r) => [r.work_id, Number(r.votes)]));
  const rows = withAuthor(check(await applyFilters(need().from('work_list').select(LIST_COLUMNS), filters).in('id', [...votes.keys()])));
  return rows.map((r) => ({ ...r, afterglow: votes.get(r.id) ?? 0 })).sort((a, b) => b.afterglow - a.afterglow);
}

// ── 반응: 좋아요·리포스트·북마크 (로그인 필요) ──
export const REACTIONS = ['likes', 'reposts', 'bookmarks'];

/** 내가 누른 것: { likes: Set(작품 id), reposts: Set, bookmarks: Set } */
export async function myReactions(workIds) {
  const out = Object.fromEntries(REACTIONS.map((k) => [k, new Set()]));
  if (!workIds.length || !(await getUser())) return out;
  const c = need();
  const results = await Promise.all(REACTIONS.map((k) => c.from(k).select('work_id').in('work_id', workIds)));
  REACTIONS.forEach((k, i) => { for (const r of check(results[i]) ?? []) out[k].add(r.work_id); });
  return out;
}

/** 누르기(on=true) / 취소(on=false) */
export async function setReaction(kind, workId, on) {
  if (!REACTIONS.includes(kind)) throw new Error('알 수 없는 반응이에요.');
  const table = need().from(kind);
  if (on) {
    const { error } = await table.insert({ work_id: workId });
    if (error && error.code !== '23505') check({ error }); // 이미 눌렀으면 괜찮음
  } else {
    check(await table.delete().eq('work_id', workId));
  }
}

/** 인기 태그: [{ kind: 'fandom' | 'genre', tag, works }] */
export async function popularTags(limit = 12) {
  return check(await need().rpc('popular_tags', { p_limit: limit })) ?? [];
}

/** 작품 하나. 비공개(또는 없음)면 null */
export async function getWork(id) {
  // 작품과 프로필 사이에는 좋아요·북마크 등 관계도 있으므로 작가 FK를 명시해요.
  return check(await need().from('works').select('*, author:profiles!works_author_id_fkey(nickname)').eq('id', id).maybeSingle());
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
  const base = 'id, title, visibility, blinded, format, category, cover_path, updated_at, created_at';
  const ask = (columnsList) => need().from('works').select(columnsList).eq('author_id', userId).order('updated_at', { ascending: false });
  let res = await ask(`${base}, series_id, series_no, series_done`);
  if (res.error && missingSeriesColumn(res.error)) res = await ask(base);
  return check(res);
}

/**
 * 연재 묶음의 회차들 (첫 화 + 묶인 회차). 보는 사람 권한(RLS)으로 읽어서 비공개 회차는 작가에게만 와요.
 * 서버에 연재 칸이 없으면 null.
 */
export async function getSeriesRows(rootId) {
  const client = getClient();
  if (!client || !/^[0-9a-f-]{36}$/i.test(String(rootId))) return null;
  const { data, error } = await client.from('works')
    .select('id, author_id, title, visibility, blinded, chars, created_at, series_id, series_no, series_done')
    .or(`id.eq.${rootId},series_id.eq.${rootId}`);
  if (error && missingSeriesColumn(error)) return null;
  return check({ data, error }) ?? [];
}

/** 내 작품을 다른 내 작품(첫 화)의 N화로 묶기 / 풀기 (seriesId = null). 서버 규칙이 내 작품끼리만 허락해요. */
export async function setWorkSeries(id, seriesId, seriesNo, userId) {
  const row = seriesId ? { series_id: seriesId, series_no: seriesNo } : { series_id: null, series_no: null };
  return check(await need().from('works').update(row).eq('id', id).eq('author_id', userId)
    .select('id, series_id, series_no').maybeSingle());
}

/** 첫 화에서 연재 완결 표시 켜고 끄기 */
export async function setSeriesDone(id, done, userId) {
  return check(await need().from('works').update({ series_done: Boolean(done) }).eq('id', id).eq('author_id', userId)
    .select('id, series_done').maybeSingle());
}

// 발행 탭: 내 작업 연결과 실제 공개 범위만 확인해요. 큰 본문은 내려받지 않아요.
const PUBLICATION_STATUS = 'id, title, visibility, blinded, cover_path, cover_source, format, genres, appearance, links, comments_off, updated_at, reading_mode:story->meta->>readingMode, installment_mode:story->meta->>installmentMode';

export async function getOwnWorkStatus(workId, userId) {
  if (!workId || !userId) return null;
  return check(await need().from('works').select(PUBLICATION_STATUS)
    .eq('id', workId).eq('author_id', userId).maybeSingle());
}

export async function findOwnDraftPublications(draftId, userId) {
  if (!/^[a-zA-Z0-9_-]{1,60}$/.test(draftId ?? '') || !userId) return [];
  return check(await need().from('works').select(PUBLICATION_STATUS)
    .eq('author_id', userId).eq('story->meta->>id', draftId)
    .order('updated_at', { ascending: false }).limit(2)) ?? [];
}

export function coverUrl(path) {
  if (!path) return null;
  return `${SUPABASE_URL}/storage/v1/object/public/covers/${path.split('/').map(encodeURIComponent).join('/')}`;
}

// ── 발행 ──
export async function insertWork(row) {
  return check(await need().from('works').insert(row).select('id, visibility, updated_at').single());
}

/** 고치기. 내 작품이 아니거나 없으면 null */
export async function updateWork(id, row, { userId, updatedAt } = {}) {
  let request = need().from('works').update(row).eq('id', id);
  if (userId) request = request.eq('author_id', userId);
  if (updatedAt) request = request.eq('updated_at', updatedAt);
  return check(await request.select('id, visibility, updated_at').maybeSingle());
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

/** 작품 하나의 숫자: { plays, likes, reposts, bookmarks } */
export async function workCounts(workId) {
  const row = check(await need().from('work_stats').select('plays, likes, reposts, bookmarks, comments').eq('work_id', workId).maybeSingle());
  const n = (k) => Number(row?.[k] ?? 0);
  return { plays: n('plays'), likes: n('likes'), reposts: n('reposts'), bookmarks: n('bookmarks'), comments: n('comments') };
}

// ── 여운 키워드 (엔딩 화면에서 고르기) ──
export async function myAfterglow(workId) {
  if (!(await getUser())) return [];
  return (check(await need().from('afterglow_votes').select('keyword').eq('work_id', workId)) ?? []).map((r) => r.keyword);
}
export async function setAfterglow(workId, keyword, on) {
  const table = need().from('afterglow_votes');
  if (on) {
    const { error } = await table.insert({ work_id: workId, keyword });
    if (error && error.code !== '23505') check({ error });
  } else {
    check(await table.delete().eq('work_id', workId).eq('keyword', keyword));
  }
}

// ── 댓글 ──
const COMMENT_COLUMNS = 'id, body, created_at, user_id, author:profiles!comments_user_id_fkey(nickname)';
export const COMMENTS_PAGE = 30;
export async function listComments(workId, page = 0) {
  const query = columns => need().from('comments').select(columns).eq('work_id', workId)
    .order('created_at', { ascending: false }).range(page * COMMENTS_PAGE, page * COMMENTS_PAGE + COMMENTS_PAGE - 1);
  const result = await query(COMMENT_COLUMNS + ', anonymous_nickname');
  return check(result.error?.code === '42703' ? await query(COMMENT_COLUMNS) : result) ?? [];
}
export async function addComment(workId, body) {
  return check(await need().from('comments').insert({ work_id: workId, body }).select(COMMENT_COLUMNS).single());
}
export async function deleteComment(id) {
  check(await need().from('comments').delete().eq('id', id));
}

let anonymousCommentProbe;
export function anonymousCommentsAvailable() {
  return anonymousCommentProbe ??= Promise.resolve().then(async () => {
    const { data, error } = await need().rpc('dream_anonymous_comments_available');
    return !error && data === true;
  }).catch(() => false);
}
export async function addAnonymousComment(workId, body) {
  const row = check(await need().rpc('dream_add_anonymous_comment', { p_work: workId, p_body: body }).single());
  return { ...row, user_id: null };
}
export async function myAnonymousComments(workId) {
  return check(await need().rpc('dream_my_anonymous_comments', { p_work: workId })) ?? [];
}
export async function deleteMyAnonymousComment(id) {
  if (!check(await need().rpc('dream_delete_my_anonymous_comment', { p_comment: id }))) {
    throw new Error('댓글을 지우지 못했어요.');
  }
}

export const AUTHOR_FEEDBACK_PAGE = 16;

/** Comment inbox for the signed-in author. The ownership filter is part of the DB query. */
export async function listReceivedComments({ workId, page = 0 } = {}) {
  const user = await getUser();
  if (!user?.id) throw new Error('로그인한 작가만 확인할 수 있어요.');
  const first = page * AUTHOR_FEEDBACK_PAGE;
  const fields = 'id, work_id, body, created_at, author:profiles!comments_user_id_fkey(nickname), work:works!comments_work_id_fkey!inner(author_id)';
  const fetchPage = (columns) => {
    let query = need().from('comments').select(columns).eq('work.author_id', user.id);
    if (workId) query = query.eq('work_id', workId);
    return query.order('created_at', { ascending: false }).order('id', { ascending: false })
      .range(first, first + AUTHOR_FEEDBACK_PAGE);
  };
  const result = await fetchPage(fields + ', anonymous_nickname');
  return check(result.error?.code === '42703' ? await fetchPage(fields) : result) ?? [];
}

// ── 응원 쪽지 (작가만 읽음, 보낸 사람은 작가에게 익명) ──
export async function sendCheer(workId, body, endingId = null) {
  // 보낸 사람은 다시 읽을 수 없어서, 넣은 뒤 돌려받지 않음(select 안 함)
  check(await need().from('cheer_notes').insert({ work_id: workId, body, ending_id: endingId }));
}
/** 내 작품들에 온 응원 쪽지 (서버 규칙상 내 작품 것만 옴) */
export async function cheerInbox({ workId, page = 0 } = {}) {
  const first = page * AUTHOR_FEEDBACK_PAGE;
  let query = need().from('cheer_notes').select('id, work_id, body, ending_id, created_at');
  if (workId) query = query.eq('work_id', workId);
  return check(await query.order('created_at', { ascending: false }).order('id', { ascending: false })
    .range(first, first + AUTHOR_FEEDBACK_PAGE)) ?? [];
}
export async function deleteCheer(id) {
  check(await need().from('cheer_notes').delete().eq('id', id));
}

// ── 막힘 제보 (로그인 없이, 장면 위치만) ──
export async function reportStuck(workId, sceneId, blockIndex) {
  check(await need().rpc('report_stuck', { p_work: workId, p_scene: sceneId, p_block: blockIndex }));
}
export async function stuckReports() {
  return check(await need().from('stuck_reports').select('work_id, scene_id, block_index, reports, last_at').order('last_at', { ascending: false }).limit(200)) ?? [];
}
export async function deleteStuck(workId, sceneId, blockIndex) {
  check(await need().from('stuck_reports').delete().eq('work_id', workId).eq('scene_id', sceneId).eq('block_index', blockIndex));
}

/** 달성률 글자: "이 엔딩을 본 독자 12%" */
export function formatRate(stats, endingId) {
  const reaches = stats?.endings?.[endingId] ?? 0;
  if (!stats?.plays) return null;
  const pct = Math.min(100, Math.round((reaches / stats.plays) * 1000) / 10);
  return `이 엔딩을 본 독자 ${pct}% (${reaches}명 / ${stats.plays}명)`;
}
