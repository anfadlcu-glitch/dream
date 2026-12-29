// @ts-check
/**
 * [전선 끼우기: 배전함 | 어려움] 보며 고치기.
 * 모르는 줄(성공기억: …)은 원고에 있던 그대로 남겨요.
 */
import { el } from '../../reader/dom.js';
import { WIRE_DEFAULTS, WIRE_LEVELS, WIRE_LIMITS, WIRE_LOOKS, readSeats, wireNumber, writeSeats } from '../../engine/wires.js?v=stg12';
import { editable, gotoPanel, gotoTag, sceneName } from './choice-visual.js?v=ppr1';
import { wirePad } from './wire-pad.js?v=stg12';

const HEAD = /^(\s*)\[전선\s*끼우기(?:\s*[:：]\s*([^\]]*))?\]\s*(.*)$/;
const NUMBERS = /** @type {const} */ ({ 빠진전선: 'missing', 기회: 'tries', 시간: 'seconds' });
const one = (/** @type {unknown} */ s, max = 400) => String(s ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, max);

/** @param {string} raw */
export function readWireSource(raw) {
  const nl = raw.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  const rows = raw.split(/\r\n|\n|\r/), h = HEAD.exec(rows[0] ?? '');
  if (!h) return null;
  const args = (h[2] ?? '').split('|').map((s) => s.trim());
  const look = Object.entries(WIRE_LOOKS).find(([, t]) => args.includes(t))?.[0] ?? 'box';
  const level = /** @type {keyof typeof WIRE_LEVELS} */ (Object.entries(WIRE_LEVELS).find(([, t]) => args.includes(t))?.[0] ?? 'easy');
  const m = { nl, indent: h[1], look, level: /** @type {string} */ (level), prompt: h[3].trim(), title: '', ...WIRE_DEFAULTS[level],
    /** @type {number[] | undefined} */ seats: undefined, /** @type {string[] | undefined} */ clues: undefined,
    success: { text: '', goto: '' }, fail: { text: '', goto: '' }, /** @type {string[]} */ rest: [] };
  for (const row of rows.slice(1)) {
    const f = /^\s*([^:：]+?)\s*[:：]\s*(.*)$/.exec(row), key = f?.[1].replace(/\s/g, '') ?? '', value = f?.[2].trim() ?? '';
    const out = /^(성공|실패)(이동)?$/.exec(key), num = Object.hasOwn(NUMBERS, key) ? NUMBERS[/** @type {keyof typeof NUMBERS} */ (key)] : null;
    if (num) m[num] = wireNumber(value.replace(/\s*(개|번|초)$/, ''), WIRE_LIMITS[num], m[num]);
    else if (key === '이름') m.title = value;
    else if (key === '안내') m.prompt = value;
    else if (key === '자리' && readSeats(value)) m.seats = readSeats(value) ?? undefined;
    else if (key === '쪽지') (m.clues ??= []).push(value);
    else if (out) {
      const to = out[1] === '성공' ? m.success : m.fail;
      if (out[2] || value.startsWith('#')) to.goto = value.replace(/^#\s*/, '');
      else to.text = value;
    } else if (row.trim()) m.rest.push(row);
  }
  return m;
}

/** @param {NonNullable<ReturnType<typeof readWireSource>>} m */
export function writeWireSource(m) {
  const base = WIRE_DEFAULTS[/** @type {keyof typeof WIRE_DEFAULTS} */ (m.level)];
  const line = (/** @type {string} */ name, /** @type {string | false | undefined} */ value) => (value ? [`  ${name}: ${value}`] : []);
  const clues = m.level === 'hard' && m.seats ? (m.clues ?? []).map((c) => one(c, WIRE_LIMITS.clue)).filter(Boolean) : [];
  const out = (/** @type {string} */ name, /** @type {{ text: string, goto: string }} */ v) => [...line(name, one(v.text).replace(/^#+\s*/, '')), ...line(`${name}이동`, v.goto && `#${v.goto}`)];
  return [
    `${m.indent}[전선 끼우기: ${WIRE_LOOKS[/** @type {keyof typeof WIRE_LOOKS} */ (m.look)]} | ${WIRE_LEVELS[/** @type {keyof typeof WIRE_LEVELS} */ (m.level)]}] ${one(m.prompt)}`.trimEnd(),
    ...line('이름', one(m.title, WIRE_LIMITS.title)),
    ...line('자리', m.seats && writeSeats(m.seats)),
    ...clues.flatMap((c) => line('쪽지', c)),
    ...(m.missing === base.missing ? [] : line('빠진 전선', `${m.missing}개`)),
    ...(m.tries === base.tries ? [] : line('기회', m.tries ? `${m.tries}번` : '제한 없음')),
    ...(m.seconds === base.seconds ? [] : line('시간', m.seconds ? `${m.seconds}초` : '제한 없음')),
    ...out('성공', m.success), ...out('실패', m.fail), ...m.rest,
  ].join(m.nl);
}

/** @param {string} raw @param {{ scenes?: string[] }} [opt] */
export function wireVisualFields(raw, { scenes = [] } = {}) {
  const m = readWireSource(raw.replace(/제한\s*없음/g, '0'));
  if (!m) return null;
  let dirty = false;
  const touch = () => { dirty = true; };
  const known = [...new Set(scenes.map((t) => String(t ?? '').trim()).filter(Boolean))];
  /** @type {string[]} */ const made = [];
  const outcome = (/** @type {'success' | 'fail'} */ key, /** @type {string} */ label, /** @type {string} */ ph) => {
    const box = el('div', { class: 'chv-reaction' });
    let open = false, name = '';
    const paint = () => box.replaceChildren(el('span', { class: 'chv-reaction-tag', text: label }),
      editable('span', m[key].text, ph, (v) => { m[key].text = v; touch(); }, { cls: 'chv-reaction-text', max: 400 }),
      el('div', { class: 'chv-goto-line' },
        el('button', { type: 'button', class: 'wpd-btn', 'aria-expanded': String(open), text: '가는 곳', onclick: () => { open = !open; paint(); } }), gotoTag(m[key].goto, known, made)),
      ...(open ? [gotoPanel(m[key], { known, made, newName: name, setNewName: (v) => { name = v; }, onPick: () => { open = false; touch(); paint(); } })] : []));
    paint();
    return box;
  };
  const prompt = editable('p', m.prompt, '판 위에 나올 안내 (비워 둬도 돼요)', (v) => { m.prompt = v; touch(); }, { cls: 'wir-prompt', max: 400 });
  return {
    node: el('div', { class: 'chv wires-visual' }, el('div', { class: 'chv-area' }, wirePad(m, touch, { prompt }),
      outcome('success', '성공하면 나오는 글', '비워 둬도 돼요'),
      outcome('fail', '실패하면 나오는 글', '비워 두면 다시 해 볼 수 있어요'))),
    value: () => (dirty ? writeWireSource(m) : raw),
    newScenes: () => made.map(sceneName).filter((n) => [m.success.goto, m.fail.goto].includes(n)),
  };
}
