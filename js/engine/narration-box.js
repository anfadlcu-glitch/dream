// Authored box data is deliberately small; no CSS, markup, or remote assets.
export const BOX_PRESETS = {
  custom: { label: '직접 꾸미기', line: 'solid', texture: 'plain', color: '#877366', width: 2 },
  notebook: { label: '뜯은 노트', line: 'dashed', texture: 'plain', color: '#a38870', width: 2 },
  sticky: { label: '무광 포스트잇', line: 'solid', texture: 'plain', color: '#9c873c', width: 1 },
  label: { label: '기록 라벨', line: 'dotted', texture: 'plain', color: '#786b64', width: 2 },
  film: { label: '필름 프레임', line: 'solid', texture: 'plain', color: '#594e50', width: 4 },
  soft: { label: '여백 박스', line: 'none', texture: 'plain', color: '#877366', width: 1 },
};
export const BOX_LINES = { none: '없음', solid: '실선', dashed: '점선', dotted: '동그란 점', wave: '꼬불한 선' };
export const BOX_TEXTURES = { plain: '그냥 선', yarn: '털실', wood: '나무', leaves: '풀잎' };
export const BOX_TAG = /^([ \t]*)\[글박스\s*[:：]\s*([^\]\r\n]*)\][ \t]*/u;
export const BOX_MIN_WIDTH = 1;
export const BOX_MAX_WIDTH = 8;

/** @param {unknown} raw */
export function cleanNarrationBox(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
  const b = /** @type {Record<string, any>} */ (raw);
  const has = (values, key) => typeof key === 'string' && Object.hasOwn(values, key);
  const preset = has(BOX_PRESETS, b.preset) ? b.preset : 'custom';
  const base = BOX_PRESETS[preset];
  const width = typeof b.width === 'number' && Number.isFinite(b.width)
    ? Math.max(BOX_MIN_WIDTH, Math.min(BOX_MAX_WIDTH, Math.round(b.width))) : base.width;
  return {
    preset,
    line: has(BOX_LINES, b.line) ? b.line : base.line,
    texture: has(BOX_TEXTURES, b.texture) ? b.texture : base.texture,
    color: typeof b.color === 'string' && /^#[0-9a-f]{6}$/i.test(b.color) ? b.color.toLowerCase() : base.color,
    width,
  };
}
export function readBoxSpec(spec) {
  const [preset, line, texture, color, width, ...extra] = spec.split('|').map((value) => value.trim());
  if (extra.length || !Object.hasOwn(BOX_PRESETS, preset)) return;
  const n = Number(width);
  if (line !== undefined && !Object.hasOwn(BOX_LINES, line) ||
      texture !== undefined && !Object.hasOwn(BOX_TEXTURES, texture) ||
      color !== undefined && !/^#[0-9a-f]{6}$/i.test(color) ||
      width !== undefined && (!Number.isInteger(n) || n < BOX_MIN_WIDTH || n > BOX_MAX_WIDTH)) return;
  return cleanNarrationBox({ preset, line, texture, color, width: n });
}
// Line effects can be added before or after a frame by the writer tools.
// Do not scan past conditions or scene transitions, which are separate blocks.
const DECORATION = /^\[(?:(?:글\s*꾸미기|소리|화면|효과|효과글자)\s*[:：][^\]\r\n]*|(?:타자기?|암전|글리치)(?:\s*[:：][^\]\r\n]*)?|피|창문|흔들림|크게|작게|독자호명|스포|독백|혼잣말)\][ \t]*/u;
export function extractBoxPrefix(text) {
  let at = 0;
  while (at < text.length) {
    const tail = text.slice(at);
    const box = tail.match(BOX_TAG);
    if (box) return { spec: box[2], text: text.slice(0, at) + tail.slice(box[0].length) };
    const decoration = tail.match(DECORATION);
    if (!decoration) return;
    at += decoration[0].length;
  }
}

export function writeBoxSource(raw, box, keepBoundary = false) {
  const indent = raw.match(/^[ \t]*/)?.[0] ?? '';
  const firstLine = raw.slice(indent.length).split(/\r\n|\r|\n/, 1)[0];
  const prefixes = firstLine.match(/^(?:\[[^\]\r\n]+\][ \t]*)+/u)?.[0] ?? '';
  const clean = prefixes.replace(/\[글박스\s*[:：][^\]\r\n]*\][ \t]*/gu, '');
  const tail = clean + raw.slice(indent.length + prefixes.length);
  const b = cleanNarrationBox(box);
  const tag = b ? `[글박스: ${b.preset} | ${b.line} | ${b.texture} | ${b.color} | ${b.width}] `
    : keepBoundary ? '[글박스: 없음] ' : '';
  return indent + tag + tail;
}
