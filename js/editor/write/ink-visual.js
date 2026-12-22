// @ts-check
/**
 * [이어그리기: 창문 | 눈밭] 보며 고치기: 그림판에 바로 그리고, 안내와 마지막 글도 눌러서 써요.
 * 모르는 줄(성공기억:, 성공이동: …)은 원고에 있던 그대로 남겨요.
 */
import { el } from '../../reader/dom.js';
import { INK_LIMITS, INK_SURFACES, inkNumber, readStrokes, writeStroke } from '../../engine/ink.js?v=ink1';
import { inkPad } from './ink-pad.js?v=ink1';
import { editable } from './choice-visual.js?v=chv4';

const HEAD = /^(\s*)\[이어\s*그리기(?:\s*[:：]\s*([^\]]*))?\]\s*(.*)$/;
const one = (s) => String(s ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, 400);

/** @param {string} raw */
export function readInkSource(raw) {
  const nl = raw.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  const rows = raw.split(/\r\n|\n|\r/);
  const h = HEAD.exec(rows[0] ?? '');
  if (!h) return null;
  const m = { nl, indent: h[1], surface: h[2]?.replace(/\s/g, '') === '눈밭' ? 'snow' : 'window', prompt: h[3].trim(), success: '',
    /** @type {import('../../engine/ink.js?v=ink1').Stroke[]} */ strokes: [], speed: INK_LIMITS.speed[2], /** @type {string[]} */ rest: [] };
  for (const row of rows.slice(1)) {
    const f = /^\s*([^:：]+?)\s*[:：]\s*(.*)$/.exec(row), value = f?.[2].trim() ?? '';
    if (f?.[1] === '그림') m.strokes.push(...readStrokes(value).strokes);
    else if (f?.[1] === '이어') m.strokes.push(...readStrokes(value).strokes.map((s) => ({ ...s, hint: /** @type {true} */ (true) })));
    else if (f?.[1] === '속도') m.speed = inkNumber(value.replace(/\s*%$/, ''), INK_LIMITS.speed);
    else if (f?.[1] === '안내') m.prompt = value;
    else if (f?.[1] === '성공' && !value.startsWith('#')) m.success = value;
    else if (row.trim()) m.rest.push(row);
  }
  return m;
}

/** @param {NonNullable<ReturnType<typeof readInkSource>>} m */
export function writeInkSource(m) {
  const line = (name, list) => (list.length ? [`  ${name}: ${list.map(writeStroke).join(' ')}`] : []);
  return [
    `${m.indent}[이어그리기: ${INK_SURFACES[m.surface]}] ${one(m.prompt)}`.trimEnd(),
    ...line('그림', m.strokes.filter((s) => !s.hint)),
    ...line('이어', m.strokes.filter((s) => s.hint)),
    ...(m.speed === INK_LIMITS.speed[2] ? [] : [`  속도: ${m.speed}%`]),
    ...(one(m.success) ? [`  성공: ${one(m.success).replace(/^#+\s*/, '')}`] : []),
    ...m.rest,
  ].join(m.nl);
}

/** @param {string} raw */
export function inkVisualFields(raw) {
  const m = readInkSource(raw);
  if (!m) return null;
  let dirty = false;
  const touch = () => { dirty = true; };
  return {
    node: el('div', { class: 'chv ink-visual' }, el('div', { class: 'chv-area' },
      editable('p', m.prompt, '그림 위에 나올 안내 (비워 둬도 돼요)', (v) => { m.prompt = v; touch(); }, { cls: 'ink-prompt', max: 400 }),
      inkPad(m, touch),
      el('div', { class: 'chv-reaction' },
        el('span', { class: 'chv-reaction-tag', text: '다 그리면 나오는 글' }),
        editable('span', m.success, '비워 둬도 돼요', (v) => { m.success = v; touch(); }, { cls: 'chv-reaction-text', max: 400 })))),
    value: () => (dirty ? writeInkSource(m) : raw),
  };
}
