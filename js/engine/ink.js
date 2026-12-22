// @ts-check
/**
 * [이어그리기: 창문 | 눈밭]: 작가가 손으로 그린 선을 글자로 저장하고 되살려요.
 *
 *   [이어그리기: 창문] 빈 곳에 이어 그려 보세요
 *     그림: 17-0a1b0c1d…  17-…     ← 그린 순서대로 독자에게 보여 줄 선 (굵기-자리들)
 *     이어: 17-0a1b0c1d…           ← 독자가 이어 그릴 선 (점선으로 보여요)
 *     속도: 150%
 *     성공: 다 그렸을 때 나올 글
 *
 * 사진이 아니라 선이 지나간 자리만 저장해요. 자리 하나 = 36진수 네 글자 (가로 2 + 세로 2, 1/3칸 단위).
 */
export const INK_WIDTH = 358;
export const INK_HEIGHT = 400;
export const INK_SURFACES = Object.freeze({ window: '창문', snow: '눈밭' });
/** 선 굵기·속도(%)는 [가장 작게, 가장 크게, 기본] */
export const INK_LIMITS = Object.freeze({ width: [8, 34, 17], speed: [50, 250, 100], strokes: 80, points: 400, total: 4000 });

const STEP = 3;
const CODE = /^(\d{1,2})-((?:[0-9a-z]{4})+)$/;

/** @typedef {[number, number]} Point */
/** @typedef {{ w: number, p: Point[], hint?: true }} Stroke */

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const two = (n, max) => Math.round(clamp(n, 0, max) * STEP).toString(36).padStart(2, '0');

/** @param {any} v @param {readonly number[]} limit */
export function inkNumber(v, [min, max, base]) {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? clamp(Math.round(n), min, max) : base;
}

/** @param {Stroke} s */
export const writeStroke = (s) => `${s.w}-${s.p.map(([x, y]) => two(x, INK_WIDTH) + two(y, INK_HEIGHT)).join('')}`;

/** 글자 → 선들. 못 읽는 조각은 bad에 @param {string} text @returns {{ strokes: Stroke[], bad: string[] }} */
export function readStrokes(text) {
  /** @type {Stroke[]} */
  const strokes = [];
  const bad = [];
  for (const word of String(text ?? '').split(/\s+/).filter(Boolean)) {
    const m = CODE.exec(word);
    if (!m) { bad.push(word.slice(0, 12)); continue; }
    /** @type {Point[]} */
    const p = [];
    for (let i = 0; i < m[2].length; i += 4) p.push([parseInt(m[2].slice(i, i + 2), 36) / STEP, parseInt(m[2].slice(i + 2, i + 4), 36) / STEP]);
    strokes.push({ w: Number(m[1]), p });
  }
  return { strokes: cleanStrokes(strokes), bad };
}

/** 어디서 온 선이든 숫자와 범위, 개수를 맞춰요 @param {any} list @returns {Stroke[]} */
export function cleanStrokes(list) {
  /** @type {Stroke[]} */
  const out = [];
  let left = INK_LIMITS.total;
  for (const s of Array.isArray(list) ? list : []) {
    if (out.length >= INK_LIMITS.strokes || left <= 0) break;
    /** @type {Point[]} */
    const p = (Array.isArray(s?.p) ? s.p : []).slice(0, Math.min(left, INK_LIMITS.points))
      .filter((q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]))
      .map((q) => [clamp(q[0], 0, INK_WIDTH), clamp(q[1], 0, INK_HEIGHT)]);
    if (!p.length) continue;
    left -= p.length;
    out.push({ w: inkNumber(s.w, INK_LIMITS.width), p, ...(s.hint === true ? { hint: /** @type {true} */ (true) } : {}) });
  }
  return out;
}

/** 모양은 그대로 두고 곧은 곳의 점만 덜어 내요 (저장 글을 짧게) @param {Point[]} p @returns {Point[]} */
export function thinPoints(p) {
  if (p.length < 3) return p.slice();
  const keep = new Set([0, p.length - 1]);
  const spans = [[0, p.length - 1]];
  while (spans.length) {
    const [a, b] = /** @type {number[]} */ (spans.pop());
    const [ax, ay] = p[a], dx = p[b][0] - ax, dy = p[b][1] - ay, len = Math.hypot(dx, dy) || 1;
    let far = 0.6, at = 0;
    for (let i = a + 1; i < b; i++) {
      const d = len > 1 ? Math.abs((p[i][0] - ax) * dy - (p[i][1] - ay) * dx) / len : Math.hypot(p[i][0] - ax, p[i][1] - ay);
      if (d > far) { far = d; at = i; }
    }
    if (at) { keep.add(at); spans.push([a, at], [at, b]); }
  }
  /** @type {Point[]} */
  const out = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const last = out[out.length - 1];
    // 점 사이가 너무 멀면 이어지는 곡선이 모서리를 깎아서, 12칸마다 하나는 남겨요
    if (keep.has(i) || Math.hypot(p[i][0] - last[0], p[i][1] - last[1]) >= 12) out.push(p[i]);
  }
  return out.slice(0, INK_LIMITS.points);
}

/** 점들을 가운데 점끼리 이은 부드러운 곡선으로, 2칸마다 자리 하나 @param {Point[]} p @returns {Point[]} */
export function inkCurve(p) {
  if (!p.length) return [];
  /** @type {Point[]} */
  const out = [p[0]];
  let a = p[0];
  for (let i = 1; i < p.length; i++) {
    const c = p[i], n = p[i + 1];
    /** @type {Point} */
    const b = n ? [(c[0] + n[0]) / 2, (c[1] + n[1]) / 2] : c;
    const steps = Math.max(1, Math.ceil((Math.hypot(c[0] - a[0], c[1] - a[1]) + Math.hypot(b[0] - c[0], b[1] - c[1])) / 2));
    for (let k = 1; k <= steps; k++) {
      const t = k / steps, u = 1 - t;
      out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
    }
    a = b;
  }
  return out;
}

/**
 * 독자가 점선을 얼마나 따라 그렸는지. 짧게 문지르는 것으로는 채워지지 않게 선 전체에 확인할 자리를 깔아요.
 * 이어 그릴 선이 없으면(자유롭게 그리기) 그린 길이로 봐요.
 * @param {Stroke[]} hints
 */
export function inkTrace(hints) {
  const spots = hints.flatMap((s) => { const c = inkCurve(s.p); return c.filter((_, i) => i % 5 === 0 || i === c.length - 1); });
  const hit = new Set();
  let length = 0;
  /** @type {Point | null} */
  let last = null;
  return {
    lift() { last = null; },
    /** @param {Point} q */
    add(q) {
      const from = last ?? q, d = Math.hypot(q[0] - from[0], q[1] - from[1]), steps = Math.max(1, Math.ceil(d / 8));
      length += d;
      for (let k = 0; k <= steps; k++) {
        const x = from[0] + (q[0] - from[0]) * k / steps, y = from[1] + (q[1] - from[1]) * k / steps;
        spots.forEach((s, i) => { if (Math.hypot(s[0] - x, s[1] - y) <= 26) hit.add(i); });
      }
      last = q;
    },
    done: () => (spots.length ? hit.size >= spots.length * 0.8 : length >= 60),
  };
}
