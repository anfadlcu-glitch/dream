import { installmentMode } from './series.js';

/**
 * 세이브 3칸 + 엔딩 도감
 *
 * 저장소(storage.js)를 받아서 쓰기 때문에 화면 없이도 테스트할 수 있어요.
 * 작품마다 따로 저장되도록 키에 작품 id를 붙입니다.  예) save:rainy-message:0
 */
export const SLOT_COUNT = 3;
const SAVE_FORMAT = 1;
export const UNAVAILABLE_READING_POSITION = '읽던 위치를 찾을 수 없어요. 처음부터 읽거나 다른 저장 기록을 열어 주세요.';

/** Saved positions use block indexes. Refuse impossible ones without modifying stored data. */
export function canLoadPosition(story, game) {
  const scenes = story?.scenes;
  if (typeof game?.sceneId !== 'string' || !scenes || !Object.hasOwn(scenes, game.sceneId)) return false;
  const blocks = scenes[game.sceneId]?.blocks;
  if (!Array.isArray(blocks) || !Number.isSafeInteger(game.index) || game.index < 0 || game.index > blocks.length) return false;
  return !Array.isArray(game.trail) || game.trail.every((entry) =>
    Number.isSafeInteger(entry?.index) && entry.index >= 0 && entry.index < game.index);
}

// 원고 전체가 아니라 이미 읽은 부분과 바로 다음 블록만 비교해요.
// 뒤쪽 원고만 보완한 경우에는 이어 읽기를 유지합니다.
const prefixes = new WeakMap();

function positionMark(story, game) {
  const blocks = story.scenes[game.sceneId].blocks;
  const last = blocks.at(-1);
  // The writer's auto-added end marker becomes a goto when another episode is
  // published. Both are the same reading position, not changed prose.
  const boundary = installmentMode(story) !== 'standalone' && (last?.type === 'ending' || last?.type === 'goto');
  const count = Math.min(blocks.length - Number(boundary), game.index + 1);
  // 리더는 준비된 장면을 수정하지 않으므로 읽어 나갈 때 새 블록만 계산합니다.
  let marks = prefixes.get(blocks);
  if (!marks) {
    marks = [[2166136261, 0]];
    prefixes.set(blocks, marks);
  }
  while (marks.length <= count) {
    const [previous, previousLength] = marks.at(-1);
    const source = JSON.stringify(blocks[marks.length - 1], (_, value) => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
      return Object.fromEntries(Object.keys(value).sort().map((key) => [key, value[key]]));
    }) + '\n';
    let hash = previous;
    for (let i = 0; i < source.length; i++) hash = Math.imul(hash ^ source.charCodeAt(i), 16777619) >>> 0;
    marks.push([hash, previousLength + source.length]);
  }
  return `v1:${count}:${marks[count].join(':')}`;
}

/** 구 버전 저장은 예전처럼 열고, 새 저장에서만 같은 길이의 원고 재배치를 검출해요. */
export function canLoadSavedPosition(story, data) {
  return canLoadPosition(story, data?.game)
    && (data.positionMark == null || positionMark(story, data.game) === data.positionMark);
}

function savedPosition(story, game) {
  return story && canLoadPosition(story, game) ? { positionMark: positionMark(story, game) } : {};
}

const slotKey = (storyId, slot) => `save:${storyId}:${slot}`;
const endingKey = (storyId) => `endings:${storyId}`;

export function saveToSlot(storage, storyId, slot, { game, names, label, story }, now = Date.now()) {
  if (!isValidSlot(slot)) return false;
  storage.set(slotKey(storyId, slot), { format: SAVE_FORMAT, savedAt: now, label: label ?? '', game, names, ...savedPosition(story, game) });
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

export function autoSave(storage, storyId, { game, names, story }, now = Date.now()) {
  if (!game || typeof game.sceneId !== 'string') return false;
  return storage.set(autoKey(storyId), { format: SAVE_FORMAT, savedAt: now, game, names, ...savedPosition(story, game) });
}

/**
 * 자동 저장 꺼내기. 작품이 주어지면 현재 원고에서 읽을 수 있는 위치인지 확인해요.
 * @param {{ scenes: Record<string, any> }} [story] 있으면 장면이 아직 있는지 확인
 */
export function loadAuto(storage, storyId, story = null) {
  const data = storage.get(autoKey(storyId));
  if (!data || typeof data !== 'object' || !data.game || typeof data.game.sceneId !== 'string') return null;
  if (story && !canLoadSavedPosition(story, data)) return null;
  if (!Array.isArray(data.game.trail)) data.game.trail = [];
  if (!Array.isArray(data.game.items)) data.game.items = [];
  if (!data.game.vars || typeof data.game.vars !== 'object') return null;
  return data;
}

export function clearAuto(storage, storyId) {
  storage.remove(autoKey(storyId));
}
