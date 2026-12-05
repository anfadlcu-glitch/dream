// @ts-check
/**
 * 대표색 자동 추출 → 어두운 누아르 톤으로 보정
 *
 * 작품 상세 화면 배경에 그 작품 표지의 대표색을 아주 어둡게 깔아 줘요.
 *   1. 표지를 32×32로 작게 그려서 픽셀을 읽고 (canvas)
 *   2. 비슷한 색끼리 묶어 가장 많은 묶음의 평균색을 고르고 (dominantColor)
 *   3. 흰 글씨가 잘 읽히게 명도를 낮추고 채도를 눌러요 (noirTone)
 *
 * 외부 라이브러리 없이 동작하고, 표지를 못 읽으면(다른 사이트 그림·오류) null → 기본 검정 배경.
 */

/** @typedef {[number, number, number]} RGB */

/** 너무 어둡거나(거의 검정) 너무 밝은(거의 흰색) 픽셀은 대표색 후보에서 뺌 */
const MIN_LIGHT = 0.08;
const MAX_LIGHT = 0.94;

/**
 * 픽셀 배열(RGBA 순서)에서 대표색
 * @param {ArrayLike<number>} pixels
 * @returns {RGB | null}
 */
export function dominantColor(pixels) {
  /** @type {Map<number, { n: number, r: number, g: number, b: number, w: number }>} */
  const buckets = new Map();
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const [r, g, b, a] = [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]];
    if (a < 128) continue;
    const [, s, l] = rgbToHsl([r, g, b]);
    if (l < MIN_LIGHT || l > MAX_LIGHT) continue;
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5); // 채널마다 8단계로 묶음
    const box = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0, w: 0 };
    const weight = 1 + s; // 회색보다 색이 있는 픽셀을 조금 더 쳐 줌
    box.n += 1;
    box.w += weight;
    box.r += r;
    box.g += g;
    box.b += b;
    buckets.set(key, box);
  }
  let best = null;
  for (const box of buckets.values()) if (!best || box.w > best.w) best = box;
  if (!best) return null;
  return [Math.round(best.r / best.n), Math.round(best.g / best.n), Math.round(best.b / best.n)];
}

/**
 * 대표색 → 상세 화면용 어두운 두 색 (위쪽 base, 아래쪽 deep)
 * @param {RGB} rgb
 * @returns {{ base: RGB, deep: RGB }}
 */
export function noirTone(rgb) {
  const [h, s] = rgbToHsl(rgb);
  const sat = Math.min(s, 0.5);
  return {
    base: hslToRgb([h, sat, 0.16]),
    deep: hslToRgb([h, sat * 0.8, 0.07]),
  };
}

/** 밝은 화면용: 같은 색을 아주 옅게 (파스텔) — 위쪽은 조금 진하고 아래로 갈수록 흰색에 가깝게 */
export function paleTone(rgb) {
  const [h, s] = rgbToHsl(rgb);
  const sat = Math.min(s, 0.45);
  return {
    base: hslToRgb([h, sat, 0.88]),
    deep: hslToRgb([h, sat * 0.6, 0.96]),
  };
}

/** CSS에 넣을 'rgb(r g b)' 문자열 */
export const cssRgb = ([r, g, b]) => `rgb(${r} ${g} ${b})`;

/**
 * 브라우저에서 <img>의 대표색 (못 읽으면 null)
 * 다른 사이트 그림은 crossorigin 허용이 없으면 읽을 수 없어요(보안 규칙) → null
 * @param {HTMLImageElement} img 다 불러온 그림
 * @returns {{ base: RGB, deep: RGB, pale: { base: RGB, deep: RGB } } | null}
 */
export function extractTone(img) {
  try {
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    if (!g || !img.naturalWidth) return null;
    g.drawImage(img, 0, 0, size, size);
    const color = dominantColor(g.getImageData(0, 0, size, size).data);
    return color ? { ...noirTone(color), pale: paleTone(color) } : null;
  } catch {
    return null;
  }
}

/**
 * 상세 화면 요소에 배경 색 변수를 넣음 (CSS가 그라데이션으로 그림)
 * style 속성이 아니라 CSS 변수만 바꾸므로 보안 규칙(CSP)에 걸리지 않아요.
 * @param {HTMLElement} node
 * 밝은 화면·어두운 화면 둘 다 넣어 두고, CSS가 지금 화면에 맞는 쪽을 골라요.
 * @param {{ base: RGB, deep: RGB, pale?: { base: RGB, deep: RGB } } | null} tone
 */
export function applyTone(node, tone) {
  if (!tone) return;
  node.style.setProperty('--tone-dark', cssRgb(tone.base));
  node.style.setProperty('--tone-dark-deep', cssRgb(tone.deep));
  const pale = tone.pale ?? tone;
  node.style.setProperty('--tone-light', cssRgb(pale.base));
  node.style.setProperty('--tone-light-deep', cssRgb(pale.deep));
  node.classList.add('toned');
}

// ── 색 계산 ──

/** @param {RGB} rgb @returns {RGB} [색상 0~360, 채도 0~1, 명도 0~1] */
export function rgbToHsl([r, g, b]) {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === R) h = (G - B) / d + (G < B ? 6 : 0);
  else if (max === G) h = (B - R) / d + 2;
  else h = (R - G) / d + 4;
  return [h * 60, s, l];
}

/** @param {RGB} hsl @returns {RGB} */
export function hslToRgb([h, s, l]) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}
