// @ts-check
/**
 * 연출 옵션: 작가가 태그 안에 '|'로 붙이는 색·시간·크기·모양
 *   [화면: 문틈 빛 | 노랑 | 3초]      [암전: 2초 | 짙은 빨강]
 *   [타이밍 맞추기: 1.8초 | 🏀]       손전등 아래 줄: 크기: 크게 / 빛: 달빛 / 어둠: 남색
 * 키를 적어도 되고(색: 노랑), 값만 적어도 알아서 알아봐요.
 * 파서·작품 정리(story.js)·에디터·독자 화면이 모두 이 파일 하나를 써요.
 */

/** 이름으로 고를 수 있는 색. 앞쪽 12개는 에디터의 색 버튼에도 나와요 */
export const FX_COLORS = Object.freeze({
  빨강: '#e5484d', 주황: '#f28c38', 노랑: '#f5d061', 초록: '#46a758', 하늘: '#7cc4f7', 파랑: '#3e7bfa',
  보라: '#8e6cf0', 분홍: '#f28cb1', 하양: '#ffffff', 검정: '#000000', 햇빛: '#ffe2a8', 달빛: '#dfe7ff',
  연두: '#9bd35a', 남색: '#1f2a6b', 회색: '#8a8a94', 금색: '#e0b54a', 은색: '#c9ced6', 갈색: '#8a5a3c',
  핏빛: '#7a0010', 촛불: '#ffb35c', 네온: '#39f3ff', 노을: '#ff8a5c', 새벽: '#4a5a8c', 짙은빨강: '#5c0010',
  짙은파랑: '#0b1a3a', 짙은보라: '#2a0f3d', 크림: '#fff3d6', 민트: '#7ee0c3',
});
export const FX_COLOR_PICKS = Object.keys(FX_COLORS).slice(0, 12);
const COLOR_ALIASES = { 빨간: '빨강', 빨간색: '빨강', 붉은: '빨강', 노란: '노랑', 노란색: '노랑', 파란: '파랑', 파란색: '파랑',
  초록색: '초록', 녹색: '초록', 흰: '하양', 흰색: '하양', 하얀: '하양', 하얀색: '하양', 검은: '검정', 검은색: '검정', 까만: '검정',
  까만색: '검정', 분홍색: '분홍', 핑크: '분홍', 보라색: '보라', 주황색: '주황', 하늘색: '하늘', 금빛: '금색', 은빛: '은색' };

export const FX_LIMITS = Object.freeze({ ms: [200, 10000], size: [24, 140], glyph: 8 });
/** 입자 양 (기본의 몇 배) */
export const FX_AMOUNTS = Object.freeze({ 조금: 0.5, 보통: 1, 많이: 1.7, '아주 많이': 2.4 });
const AMOUNT_ALIASES = { 적게: '조금', 살짝: '조금', 잔뜩: '아주 많이', 엄청: '아주 많이', 펑펑: '아주 많이' };
export function readFxAmount(text) {
  const raw = squash(String(text ?? '').replace(/^\s*(?:양|개수)\s*[:：]\s*/, ''));
  if (percent(raw) !== null) return fxAmount(percent(raw));
  const word = Object.keys(FX_AMOUNTS).find((k) => squash(k) === raw) ?? AMOUNT_ALIASES[raw];
  return word ? FX_AMOUNTS[word] : null;
}
export function fxAmount(value) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0.3, Math.min(3, Math.round(value * 10) / 10)) : null;
}
/** 세기·진하기: 1 = 기본 (0.2~2배) */
export function fxStrength(value) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0.2, Math.min(2, Math.round(value * 20) / 20)) : null;
}
export function readFxStrength(text) {
  const n = percent(squash(text));
  return n === null ? null : fxStrength(n);
}
const amountName = (n) => Object.keys(FX_AMOUNTS).find((k) => FX_AMOUNTS[k] === n) ?? null;

/** 손전등 불빛 원 크기 (반지름 px) */
export const FX_SIZES = Object.freeze({ 작게: 30, 보통: 44, 크게: 66, '아주 크게': 92 });

/** 날리는 입자 크기 배율 ([효과: 꽃잎 | 크게], 작품 전체 흩날림) */
export const FX_SCALES = Object.freeze({ 작게: 0.6, 보통: 1, 크게: 1.5, '아주 크게': 2 });
const scaleName = (n) => Object.keys(FX_SCALES).find((k) => FX_SCALES[k] === n) ?? null;

const squash = (value) => String(value ?? '').normalize('NFKC').replace(/\s+/g, '');
/** '130%' → 1.3 (퍼센트가 아니면 null) */
function percent(raw) {
  const m = String(raw).match(/^(\d{1,3})%$/);
  return m ? Number(m[1]) / 100 : null;
}
const percentText = (n) => `${Math.round(n * 100)}%`;

/** 색 이름·#hex → '#rrggbb' (못 알아보면 null) */
export function readFxColor(text) {
  const raw = squash(text).replace(/^(?:색깔?|빛)[:：]?/, '');
  const hex = raw.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) return normalizeHex(hex[1]);
  const name = raw.replace(/색$/, '') in FX_COLORS ? raw.replace(/색$/, '') : raw in FX_COLORS ? raw : COLOR_ALIASES[raw];
  return name ? FX_COLORS[name] : null;
}
function normalizeHex(h) {
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  return `#${full.toLowerCase()}`;
}
/** 저장된 값 검사: '#rrggbb'만 통과 */
export const fxColor = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/.test(value) ? value : null;
/** '#rrggbb' → 이름이 있으면 이름, 없으면 그대로 (원고에 다시 쓸 때) */
export const fxColorName = (hex) => Object.keys(FX_COLORS).find((name) => FX_COLORS[name] === hex) ?? hex;

/** '2초' '1.5' '800ms' → 밀리초 (범위 밖·못 읽음은 null) */
export function readFxMs(text) {
  const raw = squash(text).replace(/^(?:시간|길이|유지)[:：]?/, '');
  const m = raw.match(/^(\d+(?:\.\d{1,3})?)(초|s|ms)?$/i);
  if (!m) return null;
  const ms = /ms/i.test(m[2] ?? '') || (!m[2] && Number(m[1]) >= 100) ? Number(m[1]) : Number(m[1]) * 1000;
  return fxMs(ms);
}
export function fxMs(value) {
  const [min, max] = FX_LIMITS.ms;
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? Math.round(value) : null;
}

/** '크게' '아주 크게' '80' '80px' → 반지름 px */
export function readFxSize(text) {
  const raw = String(text ?? '').normalize('NFKC').trim().replace(/^(?:크기|원|원크기)\s*[:：]?\s*/, '');
  const word = Object.keys(FX_SIZES).find((k) => squash(k) === squash(raw));
  if (word) return FX_SIZES[word];
  const m = raw.match(/^(\d{2,3})\s*(?:px)?$/i);
  return m ? fxSize(Number(m[1])) : null;
}
export function fxSize(value) {
  const [min, max] = FX_LIMITS.size;
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(min, Math.min(max, Math.round(value))) : null;
}

/** '크게' '아주 크게' → 입자 크기 배율 */
export function readFxScale(text) {
  const raw = squash(String(text ?? '').replace(/^\s*크기\s*[:：]\s*/, ''));
  if (percent(raw) !== null) return fxScale(percent(raw));
  const word = Object.keys(FX_SCALES).find((k) => squash(k) === raw);
  return word ? FX_SCALES[word] : null;
}
export function fxScale(value) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0.5, Math.min(2, Math.round(value * 10) / 10)) : null;
}

/** 공·입자 모양: 이모지나 짧은 글자 (한글·영어 낱말은 안 받음) */
export function readFxGlyph(text) {
  const raw = String(text ?? '').normalize('NFC').trim().replace(/^(?:공|모양|이모지|아이콘)\s*[:：]\s*/, '');
  if (!raw || raw.length > FX_LIMITS.glyph || /[\p{L}\p{N}<>&"'`\\]/u.test(raw.replace(/\p{Extended_Pictographic}|‍|️/gu, ''))) return null;
  return /\p{Extended_Pictographic}|[★☆♥♡●○◆◇■□▲△♪♫✦✧❄✿❀☁☂☀]/u.test(raw) ? raw : null;
}
export const fxGlyph = (value) => typeof value === 'string' ? readFxGlyph(value) : null;

const KEYS = {
  color: /^(?:색|색깔|빛|빛색|빛깔)$/, ms: /^(?:시간|길이|유지|유지시간)$/, size: /^(?:크기|원|원크기)$/,
  glyph: /^(?:공|모양|이모지|아이콘)$/, dark: /^(?:어둠|어둠색|배경|배경색)$/, amount: /^(?:양|개수)$/, scale: /^(?:크기)$/,
  strength: /^(?:세기|강도|진하기|밝기)$/,
};

/**
 * '|'로 나눈 조각들 → 옵션. allowed: 받을 옵션 이름 목록
 * @param {string[]} parts
 * @param {Array<'color'|'ms'|'size'|'glyph'|'dark'|'amount'|'scale'|'strength'>} allowed
 * @returns {{ options: { color?: string, ms?: number, size?: number, glyph?: string, dark?: string, amount?: number, scale?: number, strength?: number }, bad: string[] }}
 */
export function readFxOptions(parts, allowed) {
  /** @type {any} */
  const options = {};
  const bad = [];
  const read = { color: readFxColor, dark: readFxColor, ms: readFxMs, size: readFxSize, glyph: readFxGlyph, amount: readFxAmount, scale: readFxScale, strength: readFxStrength };
  for (const part of parts.map((p) => String(p ?? '').trim()).filter(Boolean)) {
    const keyed = part.match(/^([^:：]+?)\s*[:：]\s*(.+)$/);
    // '크기'는 손전등(px)과 입자(배율)가 같이 써요: 이 효과가 받는 쪽을 먼저
    const keys = Object.keys(KEYS).filter((k) => keyed && KEYS[k].test(squash(keyed[1])));
    const key = keys.find((k) => allowed.includes(/** @type {any} */ (k))) ?? keys[0];
    if (key) {
      const value = allowed.includes(/** @type {any} */ (key)) ? read[key](keyed[2]) : null;
      if (value === null) bad.push(part); else options[key] = value;
      continue;
    }
    // 키 없이 값만: 시간 → 색 → 크기 → 모양 순서로 알아봄 (어둠 색은 키가 있어야 함)
    const guess = ['ms', 'color', 'size', 'glyph', 'amount', 'scale'].filter((k) => allowed.includes(/** @type {any} */ (k)))
      .map((k) => [k, read[k](part)]).find(([k, v]) => v !== null && options[k] === undefined);
    if (guess) options[guess[0]] = guess[1]; else bad.push(part);
  }
  return { options, bad };
}

/** 원고에 다시 쓸 옵션 꼬리: ' | 노랑 | 2초' (이름이 없는 양·크기는 '양: 130%') */
export function fxOptionsTail({ color = null, ms = null, glyph = null, amount = null, scale = null, strength = null } = {}) {
  const parts = [];
  if (glyph) parts.push(glyph);
  if (amount && amount !== 1) parts.push(amountName(amount) ?? `양: ${percentText(amount)}`);
  if (scale && scale !== 1) parts.push(scaleName(scale) ?? `크기: ${percentText(scale)}`);
  if (strength && strength !== 1) parts.push(`세기: ${percentText(strength)}`);
  if (fxColor(color)) parts.push(fxColorName(color));
  if (fxMs(ms) !== null) parts.push(`${ms / 1000}초`);
  return parts.map((p) => ` | ${p}`).join('');
}

/** '#rrggbb' + 투명도 → CSS 색 (독자 화면에서 변수로 넣음) */
export function fxRgba(hex, alpha) {
  const h = fxColor(hex);
  if (!h) return null;
  const n = parseInt(h.slice(1), 16);
  return `rgb(${n >> 16} ${(n >> 8) & 255} ${n & 255} / ${Math.max(0, Math.min(1, alpha))})`;
}
