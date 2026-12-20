/**
 * 연재 회차 도우미: 이 브라우저에서 열어 본 회차 기억, 회차 이름 정리.
 * 저장은 createStorage(막히면 메모리로 대신) 위에서만 해요.
 */
const MAX_READ = 500;
const key = (scope) => `ep-read:${scope}`;

/** 열어 본 회차 id 묶음 */
export function readEpisodeIds(storage, scope) {
  const list = storage?.get(key(scope), []);
  return new Set(Array.isArray(list) ? list.filter((id) => typeof id === 'string') : []);
}

/** 회차를 열면 '읽음'으로 남겨요. 이미 있으면 저장하지 않아요. */
export function markEpisodeRead(storage, scope, id) {
  if (!storage || typeof id !== 'string' || !id) return;
  const ids = readEpisodeIds(storage, scope);
  if (ids.has(id)) return;
  storage.set(key(scope), [...ids, id].slice(-MAX_READ));
}

/** 회차 제목이 "4화"처럼 번호뿐이면 빈 칸으로 (번호를 두 번 쓰지 않게) */
export function episodeOwnTitle(title, no) {
  const text = String(title ?? '').trim();
  const bare = /^(?:제\s*)?(\d+)\s*화\.?$/u.exec(text);
  return bare && Number(bare[1]) === no ? '' : text;
}

/** "3화 · 방송 사고" 또는 "3화" */
export function episodeLabel(ep) {
  const own = episodeOwnTitle(ep.title, ep.no);
  return own ? `${ep.no}화 · ${own}` : `${ep.no}화`;
}

/** 따로 올린 회차 제목에서 끝의 "3화"를 떼어 작품 제목만 (예: "우리 학교 스트리머 3화" → "우리 학교 스트리머") */
export function seriesTitle(title) {
  const text = String(title ?? '').trim();
  const stripped = text.replace(/\s*[-–—·:|]?\s*(?:제\s*)?\d+\s*화\.?\s*$/u, '').trim();
  return stripped || text;
}

/** 열어 본 회차 중 가장 뒤 회차의 다음 화 (마지막이면 그 회차). 없으면 null */
export function nextUnreadEpisode(rows, readIds) {
  let last = -1;
  rows.forEach((row, index) => { if (readIds.has(row.id)) last = index; });
  if (last < 0) return null;
  return rows[Math.min(last + 1, rows.length - 1)];
}

/** "12월 3일" (올린 날짜를 모르면 빈 칸) */
export function episodeDate(iso) {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
}
