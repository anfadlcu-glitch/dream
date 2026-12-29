// @ts-check
/**
 * 한 화면 모드 (meta.stage): 스크롤 대신 폰 화면 하나에서 눌러 넘기며 읽어요.
 *   y        글상자 세로 자리 (0 맨 위 · 50 가운데 · 100 맨 아래)
 *   lines    글상자 높이(줄). 0이면 글 길이에 맞춰 늘었다 줄어요
 *   opacity  글상자 불투명도(%) / radius 모서리(px) / align 글 정렬 / ink 글씨 밝기
 *   color    { h, s, l } 글상자 색. 없으면 테마 색
 *   dim      배경 어둡게(%) / blur 배경 흐리게(px): 글에 눈이 가게 배경만 눌러 줘요
 *   pace     글이 나오는 빠르기 (0 한 번에 · 1 느리게 … 10 빠르게)
 *   stack    이어지는 지문을 한 상자에 얼마나 쌓을지
 *   image    처음 배경 사진 (story.assets의 이름) / place 기본 배경 그림 (장소 배경과 같은 이름)
 * 본문 중간에는 { type: 'stage', image? | place? | reset?, dim?, blur?, y? | home? } 블록으로 배경·자리를 바꿔요.
 *   dim·blur는 그 배경에만 따로 쓰는 값이에요. 없으면 작품 전체 값
 * 지금 배경·자리는 세이브(game.stage)에 남아서 장면을 넘기거나 불러와도 이어져요.
 */
import { IMAGE_ID } from './image-assets.js?v=stg17';
import { isSpoken } from './speech.js?v=2';

/** 자리 낱말 → 세로 자리 */
export const STAGE_SPOTS = Object.freeze({ 위: 0, 가운데: 50, 중간: 50, 아래: 100 });
export const STAGE_ALIGNS = Object.freeze({ left: '왼쪽', center: '가운데' });
export const STAGE_INKS = Object.freeze({ auto: '상자 색에 맞춰', light: '밝은 글씨', dark: '어두운 글씨' });
/** 슬라이더 범위: [최소, 최대, 기본] */
export const STAGE_RANGES = Object.freeze({ y: [0, 100, 100], lines: [0, 14, 5], opacity: [0, 100, 94], radius: [0, 30, 16], pace: [0, 10, 0], dim: [0, 90, 0], blur: [0, 12, 0] });
const inside = (value, [min, max, base]) => (typeof value === 'number' && Number.isFinite(value) ? Math.round(Math.min(max, Math.max(min, value))) : base);
/** 한 상자에 쌓는 글자 수 */
export const STAGE_STACKS = Object.freeze({ one: { label: '문단 하나씩', chars: 0 }, short: { label: '조금씩 쌓기', chars: 170 }, long: { label: '많이 쌓기', chars: 300 } });
/** 사이트에 들어 있는 배경 사진 (assets/backdrops, 출처는 그 폴더의 CREDITS.md). 본문에서는 [배경: 사진] 숲길 처럼 이름으로 불러요 */
export const STAGE_PHOTOS = Object.freeze({ 'photo-room': '밤의 책상', 'photo-airport': '공항', 'photo-street': '저녁 골목', 'photo-forest': '숲길', 'photo-castle': '성 앞',
  'photo-nightcastle': '밤하늘 성', 'photo-hall': '성 복도', 'photo-office': '낡은 사무실', 'photo-woodroom': '나무벽 방', 'photo-study': '집무실', 'photo-harbor': '밤 항구' });
export const photoUrl = (place) => (Object.hasOwn(STAGE_PHOTOS, place) ? `assets/backdrops/${place.slice(6)}.webp` : '');
export const photoNamed = (name) => [...Object.keys(STAGE_PHOTOS), ...Object.keys(STAGE_PLACES)].find((key) => STAGE_PLACES[key].replace(/\s/g, '') === name.replace(/\s/g, ''));
export const STAGE_PLACES = Object.freeze({ gym: '체육관', classroom: '교실', bus: '버스', rain: '빗속', cafe: '카페', night: '밤하늘', corridor: '복도', castle: '밤의 성', ...STAGE_PHOTOS });
/** 화면을 꽉 채우는 배경. 이걸 기본으로 고른 작품에서는 [배경: 밤하늘] 같은 연한 장소 그림이 덮지 않아요 */
const isFull = (place) => place === 'castle' || Object.hasOwn(STAGE_PHOTOS, place ?? '');

const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const has = (table, key) => typeof key === 'string' && Object.hasOwn(table, key);

/** 배경은 사진 하나 또는 그림 하나만 */
function cleanBackdrop(value) {
  if (typeof value.image === 'string' && IMAGE_ID.test(value.image)) return { image: value.image };
  return has(STAGE_PLACES, value.place) ? { place: value.place } : {};
}

/** 배경 하나에만 따로 쓰는 어둡기·흐리기 (안 정했으면 빈 객체) */
function cleanTune(value) {
  return Object.fromEntries(['dim', 'blur'].filter((key) => typeof value[key] === 'number' && Number.isFinite(value[key]))
    .map((key) => [key, inside(value[key], STAGE_RANGES[key])]));
}

function cleanColor(value) {
  if (!isObject(value) || ![value.h, value.s, value.l].every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
  return { h: inside(value.h, [0, 360, 0]), s: inside(value.s, [0, 100, 0]), l: inside(value.l, [0, 100, 0]) };
}

export function cleanStage(value) {
  if (!isObject(value)) return null;
  const color = cleanColor(value.color);
  return {
    ...Object.fromEntries(Object.entries(STAGE_RANGES).map(([key, range]) => [key, inside(value[key], range)])),
    align: has(STAGE_ALIGNS, value.align) ? value.align : 'left',
    ink: has(STAGE_INKS, value.ink) ? value.ink : 'auto',
    stack: has(STAGE_STACKS, value.stack) ? value.stack : 'one',
    ...(color ? { color } : {}),
    ...cleanBackdrop(value),
  };
}

/** 글상자 모양을 CSS 변수로. ink: 직접 고른 색이면 밝기에 맞는 글씨, 테마 색이면 테마 글씨 */
export function boxLook(stage) {
  const { color, ink, opacity, radius, lines, dim, blur } = stage;
  const l = color ? color.l / 100 : 0;
  const a = color ? (color.s / 100) * Math.min(l, 1 - l) : 0;
  const channel = (n) => {
    const k = (n + (color?.h ?? 0) / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(0) + 0.7152 * channel(8) + 0.0722 * channel(4);
  return {
    ink: ink !== 'auto' ? ink : !color ? 'theme' : luminance > 0.18 ? 'dark' : 'light',
    halo: opacity < 70, // 상자가 비치면 글씨 둘레에 그림자를 둘러 배경에 묻히지 않게
    vars: {
      '--stage-box': color ? `hsl(${color.h} ${color.s}% ${color.l}%)` : 'var(--color-surface)',
      '--stage-opacity': `${opacity}%`,
      '--stage-radius': `${radius}px`,
      '--stage-lines': String(lines),
      '--stage-light': String((100 - dim) / 100),
      '--stage-blur': `${blur}px`,
    },
  };
}

export function cleanStageCue(block) {
  const backdrop = cleanBackdrop(block);
  return {
    ...(block.home === true ? { home: true } : typeof block.y === 'number' && Number.isFinite(block.y) ? { y: inside(block.y, STAGE_RANGES.y) } : {}),
    ...backdrop,
    ...(block.reset === true && !Object.keys(backdrop).length ? { reset: true } : {}),
    ...(block.reset === true || Object.keys(backdrop).length ? cleanTune(block) : {}),
  };
}

/** 블록을 지난 뒤의 배경·자리 (바뀐 게 없으면 undefined) */
export function nextStage(current, block) {
  const cue = cleanStageCue(block);
  const old = isObject(current) ? current : {};
  const from = cue.image || cue.place || cue.reset ? cue : old;
  const next = { ...cleanBackdrop(from), ...cleanTune(from) };
  const y = cue.home ? undefined : cue.y ?? old.y;
  if (typeof y === 'number' && Number.isFinite(y)) next.y = inside(y, STAGE_RANGES.y);
  return Object.keys(next).length ? next : undefined;
}

/** 지금 보여 줄 배경과 글상자 자리. place = 장소 배경([배경: 복도])의 연한 그림. 사진이나 꽉 찬 그림(밤의 성)이 있으면 그게 먼저예요 */
export function stageView(meta, current, place) {
  const base = cleanStage(meta) ?? cleanStage({});
  const now = isObject(current) ? current : {};
  const own = cleanBackdrop(now);
  const backdrop = Object.keys(own).length ? own : !base.image && !isFull(base.place) && has(STAGE_PLACES, place) ? { place } : cleanBackdrop(base);
  return { y: inside(now.y, [0, 100, base.y]), ...backdrop, ...cleanTune(now) };
}

const CARD_LAYOUTS = ['notepad', 'official'];
/** 글상자 안에 놓을 글인지 (나머지 블록은 화면 가운데 카드로) */
export function isStageText(block) {
  if (block?.type === 'dialogue') return true;
  return block?.type === 'narration' && !CARD_LAYOUTS.includes(block.format?.layout) && !block.box;
}
/** 앞 지문과 한 상자에 쌓아도 되는 글인지. 대사와 연출이 걸린 문장은 혼자 보여요 */
export function canStack(block, text = block?.text) {
  return isStageText(block) && block.type === 'narration' && !isSpoken(text) && !block.over && !block.who && !block.fx && !block.screenFx && !block.spoiler;
}

/** 스스로 불투명한 카드·화면을 그리는 블록. 나머지는 안내 글이 배경 사진에 묻히지 않게 뒤판을 깔아요 */
const OWN_CARD = new Set(['messenger', 'dm', 'sns', 'market', 'delivery', 'story', 'board', 'guild', 'live', 'twitter_x', 'discord_voice', 'call', 'document_sheet',
  'notify', 'notice', 'system', 'item', 'desktop', 'phone', 'receipt', 'email', 'profile', 'paperboard', 'passport', 'ticket', 'scoreboard', 'ending', 'compare',
  'vaultPuzzle', 'managerNote', 'mvpnote', 'bench', 'highfive', 'receive', 'cheer', 'catchball', 'courtCall', 'music', 'poster', 'story_vn', 'link', 'input', 'narration']);
export function stageKind(block) {
  if (isStageText(block)) return 'text';
  return OWN_CARD.has(block?.type) ? 'card' : 'panel';
}

/**
 * 긴 문단을 상자에 들어가는 만큼 자름. 문장 끝에서 먼저, 한 문장이 넘치면 띄어쓰기에서.
 * 띄어쓰기 하나를 줄바꿈으로 바꿀 뿐이라 글자 수(글 꾸미기 위치)는 그대로예요.
 * @param {string} text
 * @param {(part: string) => boolean} fits
 */
export function paginate(text, fits) {
  return text.split('\n').map((line) => {
    if (fits(line)) return line;
    const chars = [...line].length === line.length ? line.split('') : null;
    if (!chars) return line; // 이모지 등: 자리 계산이 어긋나지 않게 그대로
    const spaces = [...line.matchAll(/\s/g)].map((m) => m.index);
    const ends = spaces.filter((i) => /[.!?…~]["'”’)\]]*$/.test(line.slice(0, i)));
    let from = 0;
    while (!fits(line.slice(from))) {
      const last = (list) => list.filter((i) => i > from && fits(line.slice(from, i))).at(-1);
      const cut = last(ends) ?? last(spaces);
      if (cut === undefined) break;
      chars[cut] = '\n';
      from = cut + 1;
    }
    return chars.join('');
  }).join('\n');
}
