// @ts-check
/**
 * 게시판·메신저 색과 크기 (꾸밈)
 *
 * 원고:
 *   [익명게시판: …] · [디코: …] · [방송: …] · [DM: …] · [X: …] 아래
 *     꾸밈: 배경색 #1b2340 | 글자색 하양 | 포인트색 노랑 | 글자 크기 110% | 모서리 50%
 *   [카톡: 은우, 배경색 하늘, 내 말풍선 노랑, 상대 말풍선 하양, 글자 크기 110%, 모서리 50%]
 *   [시스템] · [경고] · [공지: 퀘스트] · [공지: 재난] · [전환: 타이틀] 아래
 *     꾸밈: 배경색 남색 | 포인트색 하늘 | 투명도 30% | 둥근 모서리 16 | 빛 번짐 150% | 번쩍임 50% | 시간 3.6초
 *   [3D 종이: …] · [여권 도장] 아래
 *     꾸밈: 배경색 남색 | 표지색 와인 | 종이색 크림 | 도장색 파랑 | 비자색 보라 | 크기 80% | 기울기 -12도 | 그림자 150% | 팔랑임 50%
 *
 * 작가는 정해진 항목의 값만 골라요. 색은 '#rrggbb'만, 숫자는 정해진 범위만 통과해요 (CSS를 직접 넣는 길은 없음).
 */
import { FX_COLORS, readFxColor, fxColor, fxColorName } from './effect-options.js?v=fxs2';

const TONE = ['bg', 'text', 'accent', 'size', 'round'];
const BASE = ['bg', 'text', 'accent', 'size'];
const PANEL = [...BASE, 'corner', 'alpha', 'glow'];
const CHAT = ['bg', 'mine', 'other', 'size', 'round'];
/** 블록 종류 → 고칠 수 있는 항목 */
export const PAINT_KINDS = Object.freeze({ board: TONE, guild: TONE, live: TONE, twitter_x: TONE, dm: CHAT, messenger: CHAT,
  system: PANEL, quest: PANEL, disaster: [...BASE, 'flash', 'ms'], cut: [...BASE, 'ms'],
  paperboard: ['bg', 'zoom', 'tilt', 'depth', 'sway'], passport: ['bg', 'cover', 'paper', 'stamp', 'visa', 'zoom', 'tilt'] });
export const PAINT_LABELS = Object.freeze({ bg: '배경색', text: '글자색', accent: '포인트색', mine: '내 말풍선', other: '상대 말풍선', size: '글자 크기', round: '모서리',
  alpha: '투명도', corner: '둥근 모서리', glow: '빛 번짐', flash: '번쩍임', ms: '시간',
  cover: '표지색', paper: '종이색', stamp: '도장색', visa: '비자색', zoom: '크기', tilt: '기울기', depth: '그림자', sway: '팔랑임' });
/** 고를 수 있는 범위. size·round·glow·flash는 기본의 몇 배, alpha는 비치는 정도, corner는 px, ms는 1/1000초, tilt는 도 */
export const PAINT_LIMITS = Object.freeze({ size: [0.8, 1.5], round: [0, 2], alpha: [0, 0.7], corner: [0, 32], glow: [0, 3], flash: [0, 2], ms: [1200, 9600],
  zoom: [0.6, 1], tilt: [-30, 30], depth: [0, 3], sway: [0, 2] });
/** 경보가 한 번 번쩍이는 시간 · 타이틀이 원래 떠 있는 시간 */
export const PAINT_BEAT_MS = 1200;
export const PAINT_CUT_MS = 2900;
const KEYS = /** @type {(keyof typeof PAINT_LABELS)[]} */ (Object.keys(PAINT_LABELS));
/** 이 값이면 기본이라 저장하지 않아요 */
const BASIC = { size: 1, round: 1, zoom: 1, tilt: 0, depth: 1, sway: 1 };
const isNumber = (key) => Object.hasOwn(PAINT_LIMITS, key);
/** 숫자 항목마다 원고에 쓰는 단위: [읽기, 숫자로, 글로] */
const UNIT = {
  '%': [/^(\d{1,3})\s*%$/, (n) => n / 100, (v) => `${Math.round(v * 100)}%`],
  px: [/^(\d{1,2})(?:\s*px)?$/i, (n) => n, (v) => String(v)],
  초: [/^(\d{1,2}(?:\.\d)?)\s*초$/, (n) => n * 1000, (v) => `${(v / 1000).toFixed(1)}초`],
  도: [/^([-−]?\d{1,2})\s*[도°]$/, (n) => n, (v) => `${v}도`],
};
const unitOf = (key) => UNIT[key === 'corner' ? 'px' : key === 'ms' ? '초' : key === 'tilt' ? '도' : '%'];

/** 이 블록에 쓰는 꾸밈 종류 (못 꾸미는 블록은 '') */
export function paintKind(block) {
  if (block?.type === 'notice') return block.style === 'quest' || block.style === 'disaster' ? block.style : '';
  if (block?.type === 'cut') return block.style === 'title' ? 'cut' : '';
  return Object.hasOwn(PAINT_KINDS, block?.type) ? block.type : '';
}

const paintRatio = (key, v) => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  const [min, max] = PAINT_LIMITS[key];
  const n = Math.max(min, Math.min(max, v));
  return key === 'corner' || key === 'tilt' ? Math.round(n) || 0 : key === 'ms' ? Math.round(n / 100) * 100 : Math.round(n * 100) / 100;
};

/** '배경색 하늘' · '글자 크기: 110%' → [항목, 값] (모르는 말이면 null) */
export function readPaintPart(part) {
  const t = String(part ?? '').trim();
  for (const key of KEYS) {
    const m = t.match(new RegExp(`^${PAINT_LABELS[key].replace(' ', '\\s*').replace(/색$/, '\\s*색')}(?:\\s*[:：]\\s*|\\s+)(.+)$`));
    if (!m) continue;
    if (!isNumber(key)) { const c = readFxColor(m[1]); return c ? [key, c] : null; }
    const [shape, toNumber] = unitOf(key);
    const n = m[1].trim().match(shape);
    return n ? [key, paintRatio(key, toNumber(Number(n[1].replace('−', '-'))))] : null;
  }
  return null;
}

/** 저장된 값 검사: 이 블록이 받는 항목만. 남는 게 없으면 undefined */
export function cleanPaint(type, paint) {
  if (!paint || typeof paint !== 'object' || !Object.hasOwn(PAINT_KINDS, type)) return undefined;
  const out = {};
  for (const key of PAINT_KINDS[type]) {
    if (!Object.hasOwn(paint, key)) continue;
    const v = isNumber(key) ? paintRatio(key, paint[key]) : fxColor(paint[key]);
    if (v !== null && v !== BASIC[key]) out[key] = v;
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
  return KEYS.filter((k) => paint?.[k] != null).map((k) => `${PAINT_LABELS[k]} ${isNumber(k) ? unitOf(k)[2](paint[k]) : fxColorName(paint[k])}`);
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
  put('corner', p.corner == null ? null : `${p.corner}px`); put('glow', p.glow); put('flash', p.flash);
  put('solid', p.alpha == null ? null : `${Math.round((1 - p.alpha) * 100)}%`);
  for (const k of ['cover', 'paper', 'stamp', 'visa', 'zoom', 'depth', 'sway']) put(k, p[k]);
  put('tilt', p.tilt == null ? null : `${p.tilt}deg`);
  if (p.ms != null) put('time', type === 'cut' ? (p.ms / PAINT_CUT_MS).toFixed(3) : Math.max(1, Math.round(p.ms / PAINT_BEAT_MS)));
  if (text) vars['--pt-on-text'] = inkOn(text);
  for (const k of ['accent', 'mine', 'other', 'cover', 'paper', 'visa']) if (p[k]) vars[`--pt-on-${k}`] = inkOn(p[k]);
  if (p.bg || text) classes.push('pt-tone');
  return { classes: classes.length ? [`pt-${type}`, ...classes] : [], vars };
}

/** 저장 정리: 시스템창 · 퀘스트 · 재난문자 · 타이틀 (못 꾸미는 블록이면 지워요) */
export function normalizePaint(block) {
  if (block.paint === undefined) return block;
  const paint = cleanPaint(paintKind(block), block.paint);
  if (paint) block.paint = paint; else delete block.paint;
  return block;
}

/** 편집기: 머리 줄 바로 아래(버튼 줄 앞)의 꾸밈만 빼내요. 버튼을 누르면 나오는 글은 건드리지 않아요 */
export function takeHeadPaint(type, lines) {
  const at = lines.findIndex((l, i) => i > 0 && l.trim().startsWith('?'));
  const cut = at < 0 ? lines.length : at;
  const top = takePaint(type, lines.slice(0, cut));
  return { paint: top.paint, lines: [...top.lines, ...lines.slice(cut)] };
}
