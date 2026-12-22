// @ts-check
/**
 * 게시판·메신저 색과 크기 (꾸밈)
 *
 * 원고:
 *   [익명게시판: …] · [디코: …] · [방송: …] · [DM: …] · [X: …] 아래
 *     꾸밈: 배경색 #1b2340 | 글자색 하양 | 포인트색 노랑 | 글자 크기 110% | 모서리 50%
 *   [카톡: 은우, 배경색 하늘, 내 말풍선 노랑, 상대 말풍선 하양, 글자 크기 110%, 모서리 50%]
 *
 * 작가는 정해진 항목의 값만 골라요. 색은 '#rrggbb'만, 숫자는 정해진 범위만 통과해요 (CSS를 직접 넣는 길은 없음).
 */
import { FX_COLORS, readFxColor, fxColor, fxColorName } from './effect-options.js?v=fxs2';

const TONE = ['bg', 'text', 'accent', 'size', 'round'];
const CHAT = ['bg', 'mine', 'other', 'size', 'round'];
/** 블록 종류 → 고칠 수 있는 항목 */
export const PAINT_KINDS = Object.freeze({ board: TONE, guild: TONE, live: TONE, twitter_x: TONE, dm: CHAT, messenger: CHAT });
export const PAINT_LABELS = Object.freeze({ bg: '배경색', text: '글자색', accent: '포인트색', mine: '내 말풍선', other: '상대 말풍선', size: '글자 크기', round: '모서리' });
/** 기본의 몇 배까지 */
export const PAINT_LIMITS = Object.freeze({ size: [0.8, 1.5], round: [0, 2] });
const KEYS = /** @type {(keyof typeof PAINT_LABELS)[]} */ (Object.keys(PAINT_LABELS));
const isRatio = (key) => key === 'size' || key === 'round';

const paintRatio = (key, v) => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  const [min, max] = PAINT_LIMITS[key];
  return Math.round(Math.max(min, Math.min(max, v)) * 100) / 100;
};

/** '배경색 하늘' · '글자 크기: 110%' → [항목, 값] (모르는 말이면 null) */
export function readPaintPart(part) {
  const t = String(part ?? '').trim();
  for (const key of KEYS) {
    const m = t.match(new RegExp(`^${PAINT_LABELS[key].replace(' ', '\\s*').replace(/색$/, '\\s*색')}(?:\\s*[:：]\\s*|\\s+)(.+)$`));
    if (!m) continue;
    if (!isRatio(key)) { const c = readFxColor(m[1]); return c ? [key, c] : null; }
    const n = m[1].match(/^(\d{1,3})\s*%$/);
    return n ? [key, paintRatio(key, Number(n[1]) / 100)] : null;
  }
  return null;
}

/** 저장된 값 검사: 이 블록이 받는 항목만. 남는 게 없으면 undefined */
export function cleanPaint(type, paint) {
  if (!paint || typeof paint !== 'object' || !Object.hasOwn(PAINT_KINDS, type)) return undefined;
  const out = {};
  for (const key of PAINT_KINDS[type]) {
    if (!Object.hasOwn(paint, key)) continue;
    const v = isRatio(key) ? paintRatio(key, paint[key]) : fxColor(paint[key]);
    if (v !== null && !(isRatio(key) && v === 1)) out[key] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

const LINE = /^\s*꾸밈\s*[:：]\s*(.*)$/;
/** '꾸밈: …' 줄 → { paint, bad } (꾸밈 줄이 아니면 null. 이름이 '꾸밈'인 사람의 말도 null) */
export function readPaintLine(type, line) {
  const m = String(line).match(LINE);
  if (!m) return null;
  const paint = {};
  const bad = [];
  let known = false;
  for (const part of m[1].split('|').map((x) => x.trim()).filter(Boolean)) {
    const hit = readPaintPart(part);
    if (hit && PAINT_KINDS[type].includes(hit[0])) { paint[hit[0]] = hit[1]; known = true; } else bad.push(part);
  }
  return known ? { paint, bad } : null;
}

/** 꾸밈 → 원고에 쓸 낱말들 */
export function paintWords(paint) {
  return KEYS.filter((k) => paint?.[k] != null).map((k) => `${PAINT_LABELS[k]} ${isRatio(k) ? `${Math.round(paint[k] * 100)}%` : fxColorName(paint[k])}`);
}
export const paintLine = (paint) => { const w = paintWords(paint); return w.length ? `꾸밈: ${w.join(' | ')}` : ''; };

/** 편집기: 원고 줄에서 꾸밈 줄만 빼내요 (머리 줄은 그대로) */
export function takePaint(type, lines) {
  let paint = {};
  const rest = lines.filter((line, i) => {
    const hit = i > 0 ? readPaintLine(type, line) : null;
    if (hit) paint = { ...paint, ...hit.paint };
    return !hit || hit.bad.length > 0;
  });
  return { paint: cleanPaint(type, paint) ?? {}, lines: rest };
}

// ───── 읽기 쉬운 색 ─────
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const light = (rgb) => {
  const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** 두 색의 대비 1~21 ('#rrggbb' 또는 [r, g, b]) */
export function contrast(a, b) {
  const [x, y] = [a, b].map((c) => light(typeof c === 'string' ? channels(c) : c)).sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
/** 이 바탕 위에서 더 잘 보이는 글자색 */
export const inkOn = (hex) => contrast(hex, FX_COLORS['검정']) >= contrast(hex, FX_COLORS['하양']) ? FX_COLORS['검정'] : FX_COLORS['하양'];

/**
 * 꾸밈 → 블록에 붙일 클래스와 CSS 변수. 변수 → 실제 자리는 css/block-paint.css가 정해요.
 * 배경만 고르면 글자는 읽히는 쪽(검정/하양)으로 저절로 맞춰요.
 */
export function paintProps(type, raw) {
  const p = cleanPaint(type, raw) ?? {};
  const text = p.text ?? (p.bg ? inkOn(p.bg) : null);
  const vars = {};
  const classes = [];
  const put = (name, value) => { if (value != null) { vars[`--pt-${name}`] = String(value); classes.push(`pt-${name}`); } };
  put('bg', p.bg); put('text', text); put('accent', p.accent); put('mine', p.mine); put('other', p.other); put('size', p.size); put('round', p.round);
  for (const k of ['accent', 'mine', 'other']) if (p[k]) vars[`--pt-on-${k}`] = inkOn(p[k]);
  if (p.bg || text) classes.push('pt-tone');
  return { classes: classes.length ? [`pt-${type}`, ...classes] : [], vars };
}
