// @ts-check
/**
 * 이어 읽던 작품 (이 브라우저에만)
 *
 * 독자가 서버 작품을 읽기 시작하면 제목·표지 같은 '목록에 보일 정보'만 적어 둬요.
 * 읽던 자리 자체는 엔진의 자동 저장(auto:w-<id>)에 있고, 여기서는 그게 아직 있는지만 봐요.
 *  - 자동 저장이 없거나(처음부터 지움) 엔딩에 도착했으면 '이어 읽기' 목록에서 빠져요
 *  - 작가 글(제목)은 화면에 textContent로만 넣어요
 * storage는 createStorage()라 인앱 브라우저에서 막혀도 메모리로 대신해요.
 */
import { loadAuto } from '../engine/saves.js';

const KEY = 'recent';
const MAX = 12;

/**
 * @param {{ get: Function, set: Function }} storage
 * @param {{ id: string, title?: string, category?: string, fandom?: string|null, cover_path?: string|null, cover_source?: string|null, author?: { nickname?: string } | null, author_nickname?: string }} work
 */
export function recordRecent(storage, work, now = Date.now()) {
  if (!work?.id) return;
  const entry = {
    id: String(work.id),
    title: String(work.title ?? '').slice(0, 80),
    category: work.category ?? 'original',
    fandom: work.fandom ?? null,
    cover_path: work.cover_path ?? null,
    cover_source: work.cover_source ?? null,
    author: String(work.author?.nickname ?? work.author_nickname ?? '').slice(0, 40),
    at: now,
  };
  const list = readList(storage).filter((r) => r.id !== entry.id);
  storage.set(KEY, [entry, ...list].slice(0, MAX));
}

/** 아직 끝나지 않은(엔딩 전) 작품만, 최근 순 */
export function unfinishedRecent(storage) {
  return readList(storage).filter((r) => {
    const saved = loadAuto(storage, `w-${r.id}`);
    return saved && !saved.game.endingId;
  });
}

export function forgetRecent(storage, id) {
  storage.set(KEY, readList(storage).filter((r) => r.id !== id));
}

function readList(storage) {
  const list = storage.get(KEY, []);
  return Array.isArray(list) ? list.filter((r) => r && typeof r.id === 'string' && typeof r.title === 'string') : [];
}
