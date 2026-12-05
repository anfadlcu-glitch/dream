/**
 * 세이브 3칸 + 엔딩 도감
 *
 * 저장소(storage.js)를 받아서 쓰기 때문에 화면 없이도 테스트할 수 있어요.
 * 작품마다 따로 저장되도록 키에 작품 id를 붙입니다.  예) save:rainy-message:0
 */
export const SLOT_COUNT = 3;
const SAVE_FORMAT = 1;

const slotKey = (storyId, slot) => `save:${storyId}:${slot}`;
const endingKey = (storyId) => `endings:${storyId}`;

export function saveToSlot(storage, storyId, slot, { game, names, label }, now = Date.now()) {
  if (!isValidSlot(slot)) return false;
  storage.set(slotKey(storyId, slot), { format: SAVE_FORMAT, savedAt: now, label: label ?? '', game, names });
  return true;
}

export function loadSlot(storage, storyId, slot) {
  if (!isValidSlot(slot)) return null;
  const data = storage.get(slotKey(storyId, slot));
  // 모양이 이상한 세이브(손상, 예전 형식)는 없는 것으로 취급
  if (!data || typeof data !== 'object' || !data.game || typeof data.game.sceneId !== 'string') return null;
  if (!Array.isArray(data.game.trail)) data.game.trail = [];
  if (!Array.isArray(data.game.items)) data.game.items = []; // 예전 세이브에는 수첩이 없음
  return data;
}

export function listSlots(storage, storyId) {
  return Array.from({ length: SLOT_COUNT }, (_, i) => loadSlot(storage, storyId, i));
}

export function deleteSlot(storage, storyId, slot) {
  storage.remove(slotKey(storyId, slot));
}

/** 엔딩을 도감에 기록. 처음 본 엔딩이면 true */
export function recordEnding(storage, storyId, endingId) {
  if (!endingId) return false;
  const seen = seenEndings(storage, storyId);
  if (seen.includes(endingId)) return false;
  storage.set(endingKey(storyId), [...seen, endingId]);
  return true;
}

export function seenEndings(storage, storyId) {
  const list = storage.get(endingKey(storyId), []);
  return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [];
}

function isValidSlot(slot) {
  return Number.isInteger(slot) && slot >= 0 && slot < SLOT_COUNT;
}

// ── 자동 저장 (이어 읽기) ──
// 세이브 3칸과 따로, 작품마다 한 칸. 읽는 동안 진행이 바뀔 때마다 덮어써요.
// 새로고침·창 닫기 뒤에도 「이어 읽기」로 같은 자리(기억·수첩·잠금장치 틀린 횟수까지)에서 다시 시작.
// 「처음부터」를 누르면 지워요. 작품마다 키가 달라서 다른 작품과 섞이지 않아요.
const autoKey = (storyId) => `auto:${storyId}`;

export function autoSave(storage, storyId, { game, names }, now = Date.now()) {
  if (!game || typeof game.sceneId !== 'string') return false;
  return storage.set(autoKey(storyId), { format: SAVE_FORMAT, savedAt: now, game, names });
}

/**
 * 자동 저장 꺼내기. 작가가 작품을 고쳐서 그 장면이 없어졌으면 없는 것으로 봐요
 * @param {{ scenes: Record<string, any> }} [story] 있으면 장면이 아직 있는지 확인
 */
export function loadAuto(storage, storyId, story = null) {
  const data = storage.get(autoKey(storyId));
  if (!data || typeof data !== 'object' || !data.game || typeof data.game.sceneId !== 'string') return null;
  if (story && !story.scenes?.[data.game.sceneId]) return null;
  if (!Array.isArray(data.game.trail)) data.game.trail = [];
  if (!Array.isArray(data.game.items)) data.game.items = [];
  if (!data.game.vars || typeof data.game.vars !== 'object') return null;
  return data;
}

export function clearAuto(storage, storyId) {
  storage.remove(autoKey(storyId));
}
