// @ts-check
/**
 * 한 화면 모드 (meta.stage): 스크롤 대신 폰 화면 하나에서 눌러 넘기며 읽어요.
 *   meta.stage = { at: 'bottom', image?: 'img-…', place?: 'night', stack: 'short' }
 *   at     글상자 자리 (top·middle·bottom)
 *   image  처음 배경 사진 (story.assets의 이름) / place 기본 배경 그림 (장소 배경과 같은 이름)
 *   stack  이어지는 지문을 한 상자에 얼마나 쌓을지
 * 본문 중간에는 { type: 'stage', image? | place? | reset?, at? } 블록으로 배경·자리를 바꿔요.
 * 지금 배경·자리는 세이브(game.stage)에 남아서 장면을 넘기거나 불러와도 이어져요.
 */
import { IMAGE_ID } from './image-assets.js?v=stg1';
import { isSpoken } from './speech.js?v=1';

export const STAGE_SPOTS = Object.freeze({ top: '위', middle: '가운데', bottom: '아래' });
/** 한 상자에 쌓는 글자 수 */
export const STAGE_STACKS = Object.freeze({ one: { label: '문단 하나씩', chars: 0 }, short: { label: '조금씩 쌓기', chars: 170 }, long: { label: '많이 쌓기', chars: 300 } });
export const STAGE_PLACES = Object.freeze({ gym: '체육관', classroom: '교실', bus: '버스', rain: '빗속', cafe: '카페', night: '밤하늘', corridor: '복도' });

const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const has = (table, key) => typeof key === 'string' && Object.hasOwn(table, key);

/** 배경은 사진 하나 또는 그림 하나만 */
function cleanBackdrop(value) {
  if (typeof value.image === 'string' && IMAGE_ID.test(value.image)) return { image: value.image };
  return has(STAGE_PLACES, value.place) ? { place: value.place } : {};
}

export function cleanStage(value) {
  if (!isObject(value)) return null;
  return { at: has(STAGE_SPOTS, value.at) ? value.at : 'bottom', stack: has(STAGE_STACKS, value.stack) ? value.stack : 'short', ...cleanBackdrop(value) };
}

export function cleanStageCue(block) {
  const at = block.at === 'base' || has(STAGE_SPOTS, block.at) ? { at: block.at } : {};
  const backdrop = cleanBackdrop(block);
  return { ...at, ...backdrop, ...(block.reset === true && !Object.keys(backdrop).length ? { reset: true } : {}) };
}

/** 블록을 지난 뒤의 배경·자리 (바뀐 게 없으면 undefined) */
export function nextStage(current, block) {
  const cue = cleanStageCue(block);
  const old = isObject(current) ? current : {};
  const backdrop = cue.image || cue.place || cue.reset ? cleanBackdrop(cue) : cleanBackdrop(old);
  const at = cue.at === 'base' ? undefined : cue.at ?? (has(STAGE_SPOTS, old.at) ? old.at : undefined);
  const next = { ...backdrop, ...(at ? { at } : {}) };
  return Object.keys(next).length ? next : undefined;
}

/** 지금 보여 줄 배경과 글상자 자리. place = 장소 배경([배경: 복도])의 연한 그림. 사진이 있으면 사진이 먼저예요 */
export function stageView(meta, current, place) {
  const base = cleanStage(meta) ?? cleanStage({});
  const now = isObject(current) ? current : {};
  const own = cleanBackdrop(now);
  const backdrop = Object.keys(own).length ? own : !base.image && has(STAGE_PLACES, place) ? { place } : cleanBackdrop(base);
  return { at: has(STAGE_SPOTS, now.at) ? now.at : base.at, ...backdrop };
}

const CARD_LAYOUTS = ['notepad', 'official'];
/** 글상자 안에 놓을 글인지 (나머지 블록은 화면 가운데 카드로) */
export function isStageText(block) {
  if (block?.type === 'dialogue') return true;
  return block?.type === 'narration' && !CARD_LAYOUTS.includes(block.format?.layout) && !block.box;
}
/** 앞 지문과 한 상자에 쌓아도 되는 글인지. 대사와 연출이 걸린 문장은 혼자 보여요 */
export function canStack(block, text = block?.text) {
  return isStageText(block) && block.type === 'narration' && !isSpoken(text) && !block.fx && !block.screenFx && !block.spoiler;
}

/** 스스로 불투명한 카드·화면을 그리는 블록. 나머지는 안내 글이 배경 사진에 묻히지 않게 뒤판을 깔아요 */
const OWN_CARD = new Set(['messenger', 'dm', 'sns', 'market', 'delivery', 'story', 'board', 'guild', 'live', 'twitter_x', 'discord_voice', 'call', 'document_sheet',
  'notify', 'notice', 'system', 'item', 'desktop', 'phone', 'receipt', 'email', 'profile', 'paperboard', 'passport', 'ticket', 'scoreboard', 'ending', 'compare',
  'vaultPuzzle', 'managerNote', 'mvpnote', 'bench', 'highfive', 'receive', 'cheer', 'catchball', 'courtCall', 'music', 'poster', 'story_vn', 'link', 'input', 'narration']);
export function stageKind(block) {
  if (isStageText(block)) return 'text';
  return OWN_CARD.has(block?.type) ? 'card' : 'panel';
}
