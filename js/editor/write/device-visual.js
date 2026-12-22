// @ts-check
/**
 * 손전등 · 라디오 주파수 · 과호흡 '보며 고치기'
 *
 * 위에는 독자 화면과 똑같은 장치가 나오고, 글자를 눌러 바로 써요. 아래 막대로 빛·난이도·세기·색을 조절해요.
 * 「▶ 해 보기」를 누르면 독자처럼 직접 해 볼 수 있어요. 고친 줄만 바꾸고 나머지 줄은 원고 그대로 둬요.
 */
import { el } from '../../reader/dom.js';
import { drawTune, drawFlashlight, drawBreath, flashSpots } from '../../reader/blocks/horror.js?v=ppr1';
import { warmGl } from '../../reader/gl/runtime.js?v=fxs2';
import { FX_LIMITS, FX_SIZES, readFxSize, readFxColor, fxColorName } from '../../engine/effect-options.js?v=fxs2';
import { DEVICE_RANGES, BREATH_HOLD_BASE, readDeviceSetting, readBreathHead, writeBreathHead, writeSeconds, writePercent, tuneVars } from '../../engine/device-options.js?v=ppr1';
import { readRgb, paintWarning } from './paint-panel.js?v=ppr1';
import { controlPanel } from './control-panel.js?v=pnt1';
import { editable } from './choice-visual.js?v=chv4';

const TUNE = /^(\s*)\[(주파수|라디오)\s*[:：]\s*([^\]]*)\]\s*$/;
const FLASH = /^(\s*)\[손전등\s*(?:[:：]\s*([^\]]*))?\]\s*$/;
const BREATH = /^(\s*)\[과호흡\s*(?:[:：]\s*([^\]]*))?\]\s*(.*)$/;
const TUNE_BASE = { target: 98.5, min: 88, max: 108, tolerance: 0.3 };
const one = (s, max = 300) => String(s ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, max);
const fixed = (n) => String(Math.round(n * 100) / 100);
const rowOf = (row) => { const m = /^\s*([^:：]{1,8})[:：]\s*(.*)$/.exec(row); return m ? [m[1].trim().replace(/\s+/g, ''), m[2].trim()] : null; };

/** 조절값 → 원고 줄 [줄 이름, 같은 뜻의 이름들, 글로] */
const ROWS = {
  flashlight: {
    lightSize: ['크기', ['크기', '원크기'], (v) => Object.keys(FX_SIZES).find((k) => FX_SIZES[k] === v) ?? String(v)],
    lightColor: ['빛', ['빛', '빛색'], fxColorName], darkColor: ['어둠', ['어둠', '어둠색'], fxColorName],
    clueMs: ['찾는 시간', ['찾는시간'], writeSeconds], tabooMs: ['금기 시간', ['금기시간'], writeSeconds],
  },
  tune: {
    bgColor: ['배경색', ['배경색'], fxColorName], textColor: ['글자색', ['글자색'], fxColorName], needleColor: ['바늘색', ['바늘색'], fxColorName],
    tolerance: ['오차', ['오차'], fixed], holdMs: ['버티기', ['버티기'], writeSeconds], noise: ['잡음', ['잡음'], writePercent],
  },
};
const KEYS = { flashlight: Object.keys(ROWS.flashlight), tune: Object.keys(ROWS.tune), breath: ['darkColor', 'power', 'speed', 'holdMs'] };

/** @typedef {{ type: 'tune'|'flashlight'|'breath', nl: string, lines: string[], block: Record<string, any> }} DeviceModel */

/** @param {string} raw @returns {DeviceModel | null} */
export function readDeviceSource(raw) {
  const nl = raw.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  const lines = raw.split(/\r\n|\n|\r/);
  const head = lines[0] ?? '';
  const breath = BREATH.exec(head);
  if (breath) {
    if (!breath[3].trim() || lines.slice(1).some((l) => l.trim())) return null;
    const { bad, ...look } = readBreathHead(breath[2]);
    return bad.length ? null : { type: 'breath', nl, lines, block: { type: 'breath', text: breath[3].trim(), ...look } };
  }
  const tune = TUNE.exec(head), flash = FLASH.exec(head);
  if (!tune && !flash) return null;
  const type = tune ? 'tune' : 'flashlight';
  /** @type {Record<string, any>} */
  const b = tune ? { type, ...TUNE_BASE, target: Number(tune[3].replace(/[^\d.]/g, '')) || TUNE_BASE.target, line: '' } : { type, text: flash?.[2]?.trim() ?? '', clue: '' };
  for (const row of lines.slice(1)) {
    const kv = rowOf(row);
    if (!kv) continue;
    const [key, value] = kv;
    if (readDeviceSetting(b, key, value) !== null) continue;
    if (tune) {
      const span = /^(\d+(?:\.\d+)?)\s*(?:~|-|–|부터)\s*(\d+(?:\.\d+)?)/.exec(value);
      if (key === '범위' && span && Number(span[2]) > Number(span[1])) { b.min = Number(span[1]); b.max = Number(span[2]); }
      else if (['성공대사', '대사', '목소리'].includes(key)) b.line = value;
      else if (key === '오차' && Number(value.replace(/[^\d.]/g, '')) > 0) b.tolerance = Number(value.replace(/[^\d.]/g, ''));
    } else if (key === '설명') b.text = b.text ? `${b.text}\n${value}` : value;
    else if (key === '단서') b.clue = value;
    else if (key === '금기') b.taboo = value.replace(/\s*\([^)]*\)\s*$/, '');
    else for (const k of ['lightSize', 'lightColor', 'darkColor']) {
      if (!ROWS.flashlight[k][1].includes(key)) continue;
      const v = k === 'lightSize' ? readFxSize(value) : readFxColor(value);
      if (v !== null) b[k] = v;
    }
  }
  return { type, nl, lines, block: b };
}

/** 이름이 같은 줄을 values 줄들로 바꿔요 (없던 줄이면 머리 줄 바로 아래에) */
function setRows(m, names, label, values) {
  const hits = m.lines.flatMap((row, i) => (i > 0 && names.includes(rowOf(row)?.[0] ?? '') ? [i] : []));
  const pad = (m.lines.slice(1).find((l) => l.trim()) ?? m.lines[0]).match(/^\s*/)?.[0] ?? '';
  const made = values.map((v) => `${pad}${label}: ${v}`);
  const at = hits[0] ?? 1;
  m.lines = [...m.lines.slice(0, at), ...made, ...m.lines.slice(at).filter((_, i) => !hits.includes(at + i))];
}

/** 값 하나 바꾸기 (null이면 그 줄을 지워요) */
export function setDevice(m, key, value) {
  const b = m.block;
  if ((b[key] ?? null) === (value ?? null)) return;
  if (value == null) { if (key === 'tolerance') b[key] = TUNE_BASE.tolerance; else delete b[key]; } else b[key] = value;
  if (m.type === 'breath') return;
  const [label, names, write] = ROWS[m.type][key];
  setRows(m, names, label, value == null ? [] : [write(value)]);
}
/** 글 바꾸기: 대사·단서·금기·설명·주파수 */
export function setDeviceText(m, key, value) {
  const b = m.block;
  b[key] = value;
  if (m.type === 'breath') return;
  const pad = m.lines[0].match(/^\s*/)?.[0] ?? '';
  if (key === 'target') { m.lines[0] = `${pad}[${TUNE.exec(m.lines[0])?.[2] ?? '주파수'}: ${fixed(value)}]`; return; }
  if (key === 'text') m.lines[0] = `${pad}[손전등]`;
  const rows = { line: ['성공대사', '대사', '목소리'], clue: ['단서'], taboo: ['금기'], text: ['설명'] }[key];
  setRows(m, rows, rows[0], String(value).split('\n').map((x) => x.trim()).filter(Boolean));
}
/** @param {DeviceModel} m */
export function writeDeviceSource(m) {
  if (m.type !== 'breath') return m.lines.join(m.nl);
  return `${m.lines[0].match(/^\s*/)?.[0] ?? ''}${writeBreathHead(m.block)} ${one(m.block.text, 1000)}`;
}

const range = (key, label, [min, max, base], step, show) => ({ key, type: /** @type {const} */ ('range'), label, min, max, step, base, show });
const color = (key, label) => ({ key, type: /** @type {const} */ ('color'), label, inline: true });
export function deviceGroups(type, { taboo = false } = {}) {
  const R = DEVICE_RANGES;
  if (type === 'flashlight') return [
    { title: '불빛', controls: [range('lightSize', '크기', [...FX_LIMITS.size, FX_SIZES['보통']], 2, (n) => String(Math.round(n))), color('lightColor', '빛 색'), color('darkColor', '어둠 색')] },
    { title: '난이도 (시간이 길수록 오래 비춰야 해요)', controls: [range('clueMs', '찾는 시간', R.clueMs, 100, writeSeconds), ...(taboo ? [range('tabooMs', '금기 시간', R.tabooMs, 100, writeSeconds)] : [])] },
  ];
  if (type === 'tune') return [
    { title: '색', controls: [color('bgColor', '배경색'), color('textColor', '글자색'), color('needleColor', '바늘색')] },
    { title: '난이도 (오차가 작고 오래 버틸수록 어려워요)', controls: [range('tolerance', '오차', [0.1, 2, TUNE_BASE.tolerance], 0.1, (n) => `±${n.toFixed(1)}`), range('holdMs', '버티기', R.holdMs, 100, writeSeconds)] },
    { title: '소리', controls: [range('noise', '잡음 크기', R.noise, 0.05, writePercent)] },
  ];
  return [
    { title: '색', controls: [color('darkColor', '어둠 색')] },
    { title: '세기', controls: [range('power', '세기', R.power, 0.05, writePercent), range('speed', '숨 빠르기', R.speed, 0.05, writePercent)] },
    { title: '난이도', controls: [range('holdMs', '누르기', [R.holdMs[0], R.holdMs[1], BREATH_HOLD_BASE], 100, writeSeconds)] },
  ];
}

const NAMES = { flashlight: '손전등', tune: '라디오 주파수', breath: '과호흡' };

/** @param {string} raw */
export function deviceVisualFields(raw) {
  const model = readDeviceSource(raw);
  if (!model) return null;
  const { type } = model;
  const m = model;
  const values = () => Object.fromEntries(KEYS[type].map((k) => [k, k === 'tolerance' && m.block[k] === TUNE_BASE.tolerance ? null : m.block[k] ?? null]));
  const first = values();
  let before = false;
  let trying = false;
  let dirty = false;
  const touch = () => { dirty = true; };
  const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const host = el('div', { class: `fxv-host dcv-host is-${type}` });
  /** @type {any} */ (host).clipRect = () => host.closest('.sheet')?.getBoundingClientRect() ?? null;
  const warn = el('p', { class: 'pt-warn', role: 'status', hidden: true });
  const tryBtn = el('button', { class: 'qv-small', type: 'button', onclick: () => { trying = !trying; play(); } });

  let run = 0;
  let clean = [];
  const stop = () => { run += 1; for (const fn of clean.splice(0)) fn(); };
  /** 지금 값(또는 고치기 전 값)으로 독자 화면의 장치를 그대로 그려요 */
  const play = () => {
    stop();
    tryBtn.textContent = trying ? '✎ 고치기' : '▶ 해 보기';
    tryBtn.setAttribute('aria-pressed', String(trying));
    if (!host.isConnected) return;
    const mine = run;
    const block = { ...m.block, ...Object.fromEntries(KEYS[type].map((k) => [k, (before ? first : values())[k] ?? undefined])) };
    if (type === 'tune') block.tolerance ??= TUNE_BASE.tolerance;
    const page = el('div', { class: 'log dcv-page' });
    const stage = el('div', { class: 'dcv-stage' }, page);
    host.replaceChildren(stage);
    const editing = type !== 'breath' && !trying;
    const again = (extra = 0) => { const t = setTimeout(() => { if (mine === run) { trying = false; play(); } }, 700 + extra); clean.push(() => clearTimeout(t)); };
    const ctx = { stage, append: (n) => page.append(n), text: (t) => t, reduceMotion: still, instant: false, insideScroller: true, cinematicScroller: host, fxHost: host,
      scroll: () => {}, vibrate: () => {}, onChoose: () => again(), onDispose: (fn) => { if (mine === run) clean.push(fn); else fn(); }, chosen: type === 'tune' && editing ? 0 : undefined };
    if (type === 'tune') drawTune(block, ctx); else if (type === 'flashlight') drawFlashlight(block, ctx); else drawBreath(block, ctx);
    clean.push(() => page.replaceChildren());
    if (editing) freeze(page, block);
    if (type === 'breath') page.querySelector('.br-text')?.replaceWith(editable('p', m.block.text, '숨을 고르기 전에 보여 줄 문장', (v) => { setDeviceText(m, 'text', v); touch(); }, { cls: 'br-text', max: 1000 }));
    if (type === 'tune') readable(page);
  };

  /** 고치는 동안: 불빛은 단서 위에 켜 두고, 라디오는 맞춘 모습으로 둬요 */
  function freeze(page, block) {
    if (type === 'tune') {
      const memo = page.querySelector('.hw-memo');
      memo?.replaceChildren(editable('p', m.block.line, '맞추면 들리는 대사', (v) => { setDeviceText(m, 'line', v); touch(); }, { cls: 'hw-text', max: 300 }));
      return;
    }
    const room = /** @type {HTMLElement | null} */ (page.querySelector('.fl-room'));
    for (const n of page.querySelectorAll('.hr-hint, .hr-actions, .hr-next, .fl-caption')) n.remove();
    if (!room) return;
    room.removeAttribute('tabindex');
    room.classList.add('dcv-frozen');
    const [x, y] = flashSpots(block).clue;
    const box = room.getBoundingClientRect();
    room.style.setProperty('--lx', `${(box.width * x) / 100}px`);
    room.style.setProperty('--ly', `${(box.height * y) / 100}px`);
    room.classList.add('lit');
  }

  /** 고른 색이 읽히는지 실제 화면 색으로 확인 */
  function readable(page) {
    const [panel, needle] = ['.tn-panel', '.tn-needle'].map((s) => page.querySelector(s));
    const painted = !before && Object.keys(tuneVars(m.block)).length > 0;
    const [text, bg, mark] = !painted || !panel || !needle ? [] : [readRgb(getComputedStyle(panel).color), readRgb(getComputedStyle(panel).backgroundColor), readRgb(getComputedStyle(needle).backgroundColor)];
    warn.textContent = text && bg && mark ? paintWarning(text.slice(0, 3), bg.slice(0, 3), mark.slice(0, 3)).replace('포인트 색', '바늘 색') : '';
    warn.hidden = !warn.textContent;
  }

  let timer = 0;
  const soon = () => { clearTimeout(timer); timer = window.setTimeout(play, 90); };
  const panel = controlPanel({ kind: `device:${type}`, groups: deviceGroups(type, { taboo: Boolean(m.block.taboo) }), values: first,
    onInput: (next) => { for (const k of KEYS[type]) setDevice(m, k, next[k] ?? null); before = false; touch(); soon(); },
    onCompare: (b) => { before = b; soon(); } });
  if (type !== 'breath') panel.top.append(tryBtn);

  requestAnimationFrame(() => {
    Promise.resolve(warmGl()).then(play, play);
    const watch = new MutationObserver(() => { if (!host.isConnected) { watch.disconnect(); clearTimeout(timer); stop(); } });
    watch.observe(document.body, { childList: true });
  });

  const card = (label, key, hint, max) => el('div', { class: 'chv-reaction' }, el('span', { class: 'chv-reaction-tag', text: label }),
    editable('span', m.block[key] ?? '', hint, (v) => { setDeviceText(m, key, v); touch(); }, { cls: 'chv-reaction-text', max, multi: key === 'text' }));
  const words = () => {
    if (type === 'flashlight') return [card('방 위에 보이는 글', 'text', '비워 둬도 돼요', 500), card('찾으면 나오는 단서', 'clue', '어둠 속에서 찾을 것', 200),
      m.block.taboo ? card('비추면 안 되는 것', 'taboo', '보면 안 되는 것', 200) : null];
    if (type === 'tune') {
      const note = el('small', { class: 'cp-hint', text: `${fixed(m.block.min)}~${fixed(m.block.max)} 사이` });
      const input = el('input', { type: 'number', class: 'qv-input dcv-number', min: String(m.block.min), max: String(m.block.max), step: '0.1', value: fixed(m.block.target), 'aria-label': '맞출 주파수' });
      input.addEventListener('input', () => {
        const n = Math.round(Number(input.value) * 10) / 10;
        const ok = input.value !== '' && n >= m.block.min && n <= m.block.max;
        input.setAttribute('aria-invalid', String(!ok));
        if (ok) { setDeviceText(m, 'target', n); touch(); soon(); }
      });
      return [el('label', { class: 'cp-row' }, el('span', { class: 'cp-label dcv-label', text: '맞출 주파수' }), input, note)];
    }
    const strong = (on, text) => { const b = el('button', { type: 'button', class: 'qv-pill', role: 'radio', text, onclick: () => { m.block.strength = on ? 'strong' : 'normal'; touch(); mark(); play(); } }); return b; };
    const pills = [strong(false, '보통'), strong(true, '강함')];
    const mark = () => pills.forEach((b, i) => { const on = (m.block.strength === 'strong') === (i === 1); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    mark();
    return [el('div', { class: 'qv-pills', role: 'radiogroup', 'aria-label': '과호흡 양식' }, ...pills), el('p', { class: 'cp-hint', text: '문장을 눌러 바로 고쳐요. *별표*로 감싼 낱말은 독자 화면에서 떨려요.' })];
  };

  return {
    node: el('div', { class: `qv fxv dcv is-${type}`, 'aria-label': `${NAMES[type]} 보며 고치기` },
      el('div', { class: 'fxv-top' }, host, panel.top, warn),
      still ? el('p', { class: 'qv-hint', text: '이 기기는 「동작 줄이기」가 켜져 있어서 움직임이 보이지 않아요. 값은 그대로 바꿀 수 있어요.' }) : null,
      el('div', { class: 'dcv-words' }, ...words().filter(Boolean)), panel.node),
    value: () => {
      if (!dirty) return raw;
      const need = { tune: 'line', flashlight: 'clue', breath: 'text' }[type];
      return type !== 'tune' && !String(m.block[need] ?? '').trim() ? null : writeDeviceSource(m);
    },
  };
}
