// @ts-check
/**
 * 배경 관리의 '두뇌' (화면 없이 테스트돼요): 작품에 넣은 배경을 순서대로 모으고, 넣고 · 고치고 · 옮기고 · 빼기.
 * 카드로 고치는 작품은 블록을, 글로 쓴 원고는 [배경: 사진] 줄을 바꿔요. 화면은 views/backdrops.js
 */
import { STAGE_PLACES } from '../engine/stage.js?v=8';
import { boardUnits } from './write/block-board.js?v=stg20';
import { blockSummary } from './studio.js?v=stg20';

/** 배경을 바꾸는 블록인지 (글상자 자리만 옮기는 것은 빼고) */
export const hasBackdrop = (block) => block?.type === 'stage' && Boolean(block.image || block.place || block.reset);
/** 화면에 따로 보이지 않아서 '여기부터'의 기준이 될 수 없는 블록 */
const HIDDEN = new Set(['stage', 'mood', 'goto', 'ending', 'memory', 'pause', 'rename', 'callend', 'timer', 'silence', 'matchclock', 'tapscore', 'ambient', 'sound']);
const KEYS = ['image', 'place', 'reset', 'dim', 'blur'];

/** 배경에 관한 값만 골라 새 객체로 */
export function backdropOf(value) {
  return Object.fromEntries(KEYS.filter((key) => value?.[key] !== undefined && value[key] !== false && value[key] !== '').map((key) => [key, value[key]]));
}

/** 원고에 쓰는 한 줄 */
export function backdropSource(value) {
  const name = value.image ?? (value.place ? STAGE_PLACES[/** @type {keyof typeof STAGE_PLACES} */ (value.place)] : '처음');
  return `[배경: 사진] ${name}${value.dim === undefined ? '' : ` | 어둡게 ${value.dim}`}${value.blur === undefined ? '' : ` | 흐리게 ${value.blur}`}`;
}

/** @param {any} block @param {any} story */
function wordsOf(block, story) {
  const { label, excerpt } = blockSummary(block, story);
  return excerpt || label;
}

/**
 * @param {any} parsed 읽은 결과 ({ story, 줄 위치 })
 * @param {string | null} source 글로 쓴 원고면 그 글, 카드로 고치는 작품이면 null
 * @returns {{ cues: any[], spots: any[] }} cues: 배경이 바뀌는 곳(순서대로) / spots: 배경을 시작할 수 있는 문단·블록
 */
export function listBackdrops(parsed, source = null) {
  const { story } = parsed;
  /** @type {any[]} */ const cues = [];
  /** @type {any[]} */ const spots = [];
  const units = source === null
    ? Object.entries(story.scenes ?? {}).flatMap(([sceneId, scene]) => /** @type {any} */ (scene).blocks.map((/** @type {any} */ block, /** @type {number} */ index) => ({ sceneId, index, block })))
    : boardUnits(parsed, source).filter((u) => u.block && u.anchor)
      .map((u) => ({ sceneId: u.sceneId, index: u.anchor.index, block: u.block, start: u.start, end: u.end, raw: u.raw }));
  /** @type {any[]} */ let waiting = [];
  let sceneId = '';
  for (const unit of units) {
    if (unit.sceneId !== sceneId) { waiting = []; sceneId = unit.sceneId; }
    const title = story.scenes[sceneId]?.title || `장면 ${Object.keys(story.scenes).indexOf(sceneId) + 1}`;
    if (hasBackdrop(unit.block)) {
      const cue = { ...unit, title, value: backdropOf(unit.block), text: '' };
      cues.push(cue);
      waiting.push(cue);
    } else if (!HIDDEN.has(unit.block.type) && !unit.block.withPrevious) {
      const text = wordsOf(unit.block, story);
      for (const cue of waiting) cue.text = text;
      spots.push({ ...unit, order: spots.length, title, text, cue: waiting.at(-1) ?? null });
      waiting = [];
    }
  }
  return { cues, spots };
}
// ───────── 카드로 고치는 작품 ─────────
/** @param {any} block @param {any} value */
function fill(block, value) {
  for (const key of KEYS) delete block[key];
  Object.assign(block, backdropOf(value));
}
export function setBlockBackdrop(cue, value) {
  fill(cue.block, value);
}
export function removeBlockBackdrop(story, cue) {
  fill(cue.block, {});
  const { blocks } = story.scenes[cue.sceneId];
  // 글상자 자리도 같이 바꾸던 블록이면 그 설정은 남겨요
  if (cue.block.y === undefined && !cue.block.home) blocks.splice(blocks.indexOf(cue.block), 1);
}
/** 문단 바로 앞에 넣기. 이미 거기서 배경이 바뀌면 그 배경을 바꿔요 */
export function addBlockBackdrop(story, spot, value) {
  if (spot.cue) return fill(spot.cue.block, value);
  const { blocks } = story.scenes[spot.sceneId];
  blocks.splice(blocks.indexOf(spot.block), 0, { type: 'stage', ...backdropOf(value) });
}
export function moveBlockBackdrop(story, cue, spot) {
  if (spot.cue?.block === cue.block) return;
  const value = backdropOf(cue.block);
  removeBlockBackdrop(story, cue);
  addBlockBackdrop(story, spot, value);
}

// ───────── 글로 쓴 원고 (바뀐 글을 돌려줘요) ─────────
const LINE = /\[배경\s*[:：]\s*사진\s*\].*$/;
export function setSourceBackdrop(text, cue, value) {
  return text.slice(0, cue.start) + cue.raw.replace(LINE, () => backdropSource(value)) + text.slice(cue.end);
}
export function removeSourceBackdrop(text, cue) {
  const before = text.slice(0, cue.start);
  const after = text.slice(cue.end).replace(/^(?:\r\n|\r|\n)/, '');
  // 배경 줄이 두 문단을 갈라 주고 있었다면 빈 줄을 남겨 한 문단으로 붙지 않게
  const nl = text.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  const glued = !/(?:^|[\r\n])#[^\r\n]*(?:\r\n|\r|\n)$/.test(before) && /[^\s][^\S\r\n]*(?:\r\n|\r|\n)$/.test(before) && /^[^\S\r\n]*[^\s]/.test(after);
  if (glued) return before + nl + after;
  // 앞뒤 빈 줄이 겹치면 하나만
  return /(?:\r\n|\r|\n)[^\S\r\n]*(?:\r\n|\r|\n)$/.test(before) || !before ? before + after.replace(/^(?:[^\S\r\n]*(?:\r\n|\r|\n))+/, '') : before + after;
}
export function addSourceBackdrop(text, spot, value) {
  if (spot.cue) return setSourceBackdrop(text, spot.cue, value);
  const nl = text.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  return text.slice(0, spot.start) + backdropSource(value) + nl + text.slice(spot.start);
}
export function moveSourceBackdrop(text, cue, spot) {
  if (spot.cue?.start === cue.start) return text;
  const value = cue.value;
  // 뒤쪽부터 고쳐야 앞쪽 위치가 어긋나지 않아요
  return spot.start > cue.start ? removeSourceBackdrop(addSourceBackdrop(text, spot, value), cue)
    : addSourceBackdrop(removeSourceBackdrop(text, cue), spot, value);
}
