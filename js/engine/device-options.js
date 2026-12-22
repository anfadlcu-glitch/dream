// @ts-check
/**
 * 손전등 · 라디오 주파수 · 과호흡 조절값 (난이도·세기·색)
 *
 *   [손전등]              찾는 시간: 1.2초 / 금기 시간: 2초   (크기:·빛:·어둠:은 effect-options.js)
 *   [주파수: 98.5]        버티기: 2초 / 잡음: 50% / 배경색: 남색 / 글자색: 하양 / 바늘색: 노랑   (오차:는 원래 있던 줄)
 *   [과호흡: 강함, 세기 150%, 빠르기 120%, 누르기 2.5초, 어둠 남색] 글
 *
 * 색은 '#rrggbb'만, 숫자는 정해진 범위만 통과해요. 값이 없으면 예전과 똑같이 나와요.
 */
import { readFxColor, fxColor, fxColorName } from './effect-options.js?v=fxs2';
import { inkOn } from './block-paint.js?v=ppr1';

/** [최소, 최대, 기본]. 빠르기는 화면이 1초에 세 번 넘게 밝아졌다 어두워지지 않는 데까지만 */
export const DEVICE_RANGES = Object.freeze({
  clueMs: [300, 5000, 600], tabooMs: [300, 5000, 800], holdMs: [500, 5000, 1000], noise: [0, 1, 1],
  power: [0.3, 2, 1], speed: [0.5, 1.5, 1],
});
export const BREATH_HOLD_BASE = 1500;
const NUMBERS = { flashlight: ['clueMs', 'tabooMs'], tune: ['holdMs', 'noise'], breath: ['power', 'speed', 'holdMs'] };
const COLORS = { flashlight: [], tune: ['bgColor', 'textColor', 'needleColor'], breath: ['darkColor'] };

/** @param {keyof typeof DEVICE_RANGES} key */
export function deviceNumber(key, v) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  const [min, max] = DEVICE_RANGES[key];
  const n = Math.max(min, Math.min(max, v));
  return key.endsWith('Ms') ? Math.round(n / 100) * 100 : Math.round(n * 100) / 100;
}
export const readSeconds = (key, text) => { const m = /^(\d{1,2}(?:\.\d+)?)\s*초?$/.exec(String(text).trim()); return m ? deviceNumber(key, Number(m[1]) * 1000) : null; };
export const readPercent = (key, text) => { const m = /^(\d{1,3})\s*%$/.exec(String(text).trim()); return m ? deviceNumber(key, Number(m[1]) / 100) : null; };
export const writeSeconds = (ms) => `${(ms / 1000).toFixed(1)}초`;
export const writePercent = (n) => `${Math.round(n * 100)}%`;

/** 저장 정리: 정해진 항목·범위만 (무전기·캐비닛에는 없어요) */
export function normalizeDevice(b) {
  const skip = b.variant === 'walkie' || Boolean(b.cabinet);
  for (const key of NUMBERS[b.type] ?? []) {
    if (b[key] === undefined) continue;
    const n = skip ? null : deviceNumber(/** @type {any} */ (key), b[key]);
    if (n === null) delete b[key]; else b[key] = n;
  }
  for (const key of COLORS[b.type] ?? []) if (b[key] !== undefined && (skip || !fxColor(b[key]))) delete b[key];
  return b;
}

const SETTINGS = {
  flashlight: { 찾는시간: ['clueMs', readSeconds], 금기시간: ['tabooMs', readSeconds] },
  tune: { 버티기: ['holdMs', readSeconds], 잡음: ['noise', readPercent],
    배경색: ['bgColor', (_k, v) => readFxColor(v)], 글자색: ['textColor', (_k, v) => readFxColor(v)], 바늘색: ['needleColor', (_k, v) => readFxColor(v)] },
};
/** 손전등·주파수 아래 "이름: 값" 줄. 모르는 이름이면 null, 값이 이상하면 경고 글, 잘 읽으면 '' */
export function readDeviceSetting(block, name, value) {
  const table = SETTINGS[block.type];
  if (!table || !Object.hasOwn(table, name)) return null;
  const [key, read] = table[name];
  const v = read(key, value);
  if (v === null) return key.endsWith('Color') ? `"${value}"는 모르는 색이에요. 노랑·달빛·남색 같은 이름이나 #ffcc00처럼 써 주세요.`
    : key === 'noise' ? '잡음은 "50%"처럼 0~100%로 써 주세요.' : `${name}은(는) "1.5초"처럼 써 주세요.`;
  block[key] = v;
  return '';
}

/** [과호흡: …] 괄호 안 → 값들. bad는 모르는 말 */
export function readBreathHead(inside) {
  /** @type {{ strength: 'normal'|'strong', power?: number, speed?: number, holdMs?: number, darkColor?: string, bad: string[] }} */
  const out = { strength: 'normal', bad: [] };
  for (const part of String(inside ?? '').split(/[,，|]/).map((x) => x.trim()).filter(Boolean)) {
    const m = /^(세기|빠르기|누르기|어둠)\s*[:：]?\s*(.+)$/.exec(part);
    const v = !m ? null : m[1] === '세기' ? readPercent('power', m[2]) : m[1] === '빠르기' ? readPercent('speed', m[2])
      : m[1] === '누르기' ? readSeconds('holdMs', m[2]) : readFxColor(m[2]);
    if (m && v !== null) out[{ 세기: 'power', 빠르기: 'speed', 누르기: 'holdMs', 어둠: 'darkColor' }[m[1]]] = v;
    else if (/강|세/.test(part)) out.strength = 'strong';
    else if (!/보통|약/.test(part)) out.bad.push(part);
  }
  return out;
}
export function writeBreathHead(b) {
  const parts = [
    b.strength === 'strong' ? '강함' : '',
    b.power != null ? `세기 ${writePercent(b.power)}` : '', b.speed != null ? `빠르기 ${writePercent(b.speed)}` : '',
    b.holdMs != null ? `누르기 ${writeSeconds(b.holdMs)}` : '', b.darkColor ? `어둠 ${fxColorName(b.darkColor)}` : '',
  ].filter(Boolean);
  return parts.length ? `[과호흡: ${parts.join(', ')}]` : '[과호흡]';
}

/** 라디오 색 → CSS 변수 (배경만 고르면 글자는 읽히는 쪽으로) */
export function tuneVars(b) {
  const bg = fxColor(b.bgColor), text = fxColor(b.textColor) ?? (bg ? inkOn(bg) : null), needle = fxColor(b.needleColor);
  const mix = (n) => `color-mix(in srgb, ${text} ${n}%, var(--color-tune-paper))`;
  return {
    ...(bg ? { '--color-tune-paper': bg } : {}),
    ...(text ? { '--color-tune-voice': text, '--color-tune-tick': text, '--color-tune-tick-soft': mix(50), '--color-tune-noise': mix(70) } : {}),
    ...(needle ? { '--color-tune-needle': needle } : {}),
  };
}
