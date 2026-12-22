// @ts-check
/**
 * 실시간 조절판: 슬라이더·색을 기능별로 묶고, 내 프리셋 저장과 전/후 비교를 붙여요.
 * 보며 고치기 화면들이 같이 써요. 값이 null이면 '기본값'이에요.
 */
import { el } from '../../reader/dom.js';
import { createStorage } from '../../engine/storage.js';
import { FX_COLORS, FX_COLOR_PICKS, fxColor } from '../../engine/effect-options.js?v=fxs2';

export const PRESET_MAX = 12;
const NAME_MAX = 16;
const plain = (v) => v === null || typeof v === 'number' || (typeof v === 'string' && v.length <= 40);

/** 내 프리셋 (이 기기의 이 브라우저에만 저장. 막혀 있으면 창을 닫을 때까지만) */
export function presetStore(kind, storage = createStorage()) {
  const key = `presets:${kind}`;
  const list = () => {
    const saved = storage.get(key, []);
    return (Array.isArray(saved) ? saved : []).filter((p) => p && typeof p.name === 'string' && p.values && typeof p.values === 'object')
      .slice(0, PRESET_MAX)
      .map((p) => ({ name: p.name.slice(0, NAME_MAX), values: Object.fromEntries(Object.entries(p.values).filter(([, v]) => plain(v))) }));
  };
  return {
    list,
    /** 같은 이름이면 덮어써요. 꽉 찼으면 false */
    save(name, values) {
      const clean = String(name ?? '').trim().slice(0, NAME_MAX);
      if (!clean) return false;
      const rest = list().filter((p) => p.name !== clean);
      if (rest.length >= PRESET_MAX) return false;
      storage.set(key, [...rest, { name: clean, values: { ...values } }]);
      return true;
    },
    remove(name) { storage.set(key, list().filter((p) => p.name !== name)); },
    isPersistent: () => storage.isPersistent(),
  };
}

/** 프리셋에서 지금 블록이 쓸 수 있는 값만 (범위 밖은 끝값으로, 이상한 색은 버림) */
export function fitPreset(values, controls) {
  const out = {};
  for (const c of controls) {
    if (!Object.hasOwn(values, c.key)) continue;
    const v = values[c.key];
    if (c.type === 'range') out[c.key] = typeof v === 'number' && Number.isFinite(v) ? Math.max(c.min, Math.min(c.max, v)) : null;
    else if (c.type === 'color') out[c.key] = fxColor(v);
    else out[c.key] = typeof v === 'string' ? c.check?.(v) ?? null : null;
  }
  return out;
}

/**
 * @typedef {{ key: string, type: 'range'|'color'|'text', label: string, min?: number, max?: number, step?: number, base?: number,
 *   show?: (n: number) => string, hint?: string, inline?: boolean, check?: (v: string) => string | null }} Control
 * @param {{ kind: string, groups: Array<{ title: string, controls: Control[] }>, values: Record<string, any>,
 *   onInput: (values: Record<string, any>) => void, onCompare: (before: boolean) => void }} spec
 */
export function controlPanel({ kind, groups, values: start, onInput, onCompare }) {
  const original = { ...start };
  let values = { ...start };
  let before = false;
  const controls = groups.flatMap((g) => g.controls);
  const store = presetStore(kind);
  const refresh = [];
  const redraw = () => { for (const fn of refresh) fn(); };
  const change = (next) => {
    values = { ...values, ...next };
    if (before) setBefore(false, true);
    redraw();
    onInput({ ...values });
  };

  const range = (c) => {
    const input = el('input', { type: 'range', class: 'cp-range', min: String(c.min), max: String(c.max), step: String(c.step), 'aria-label': c.label });
    const out = el('output', { class: 'cp-value' });
    input.addEventListener('input', () => { const n = Number(input.value); change({ [c.key]: Math.abs(n - c.base) < c.step / 2 ? null : n }); });
    refresh.push(() => {
      const n = values[c.key] ?? c.base;
      if (Number(input.value) !== n) input.value = String(n);
      out.textContent = c.show(n);
      input.setAttribute('aria-valuetext', c.show(n));
      input.style.setProperty('--cp-fill', `${((Math.min(c.max, Math.max(c.min, n)) - c.min) / (c.max - c.min)) * 100}%`);
      out.classList.toggle('is-base', values[c.key] == null);
    });
    return el('label', { class: 'cp-row' }, el('span', { class: 'cp-label', text: c.label }), input, out);
  };
  const color = (c) => {
    const custom = el('input', { type: 'color', class: 'w-look-custom', value: FX_COLORS['촛불'], 'aria-label': `${c.label} 직접 고르기` });
    custom.addEventListener('input', () => change({ [c.key]: custom.value.toLowerCase() }));
    const chip = (label, hex) => el('button', { type: 'button', class: `w-look-chip${hex ? '' : ' w-look-default'}`, 'data-hex': hex,
      ...(hex ? { title: label, 'aria-label': label, vars: { '--chip': hex } } : { text: label }), onclick: () => change({ [c.key]: hex || null }) });
    const chips = el('div', { class: 'w-look-colors', role: 'group', 'aria-label': c.label }, chip('기본', ''), ...FX_COLOR_PICKS.map((n) => chip(n, FX_COLORS[n])), custom);
    refresh.push(() => {
      const now = values[c.key] ?? null;
      for (const b of chips.querySelectorAll('button')) b.setAttribute('aria-pressed', String((b.dataset.hex || null) === now));
      custom.classList.toggle('on', Boolean(now) && !FX_COLOR_PICKS.some((n) => FX_COLORS[n] === now));
      if (now) custom.value = now;
    });
    // inline: 색이 여러 개인 블록은 이름을 붙이고 한 줄로 밀어 봐요 (직접 고르기가 앞)
    if (c.inline) chips.firstElementChild?.after(custom);
    return el('div', { class: `cp-row cp-row-color${c.inline ? ' cp-row-inline' : ''}` }, c.inline ? el('span', { class: 'cp-label', text: c.label }) : null, chips);
  };
  const text = (c) => {
    const input = el('input', { type: 'text', class: 'w-look-glyph', maxlength: '8', placeholder: '🍁', 'aria-label': c.label });
    input.addEventListener('input', () => {
      const v = input.value.trim();
      const ok = v ? c.check(v) : null;
      input.classList.toggle('is-bad', Boolean(v) && !ok);
      if (!v || ok) change({ [c.key]: ok });
    });
    refresh.push(() => { if (document.activeElement !== input) input.value = values[c.key] ?? ''; });
    return el('label', { class: 'cp-row' }, el('span', { class: 'cp-label', text: c.label }), input, el('small', { class: 'cp-hint', text: c.hint ?? '' }));
  };
  const make = { range, color, text };

  // 전/후 비교: '전'은 창을 열었을 때의 모습. 보기만 바꾸고 값은 그대로예요
  const tabs = ['전', '후'].map((label, i) => el('button', { type: 'button', class: 'qv-pill', role: 'radio', text: label,
    'aria-label': i ? '고친 뒤 보기' : '고치기 전 보기', onclick: () => setBefore(i === 0) }));
  function setBefore(next, quiet = false) {
    before = next;
    tabs.forEach((t, i) => { const on = before === (i === 0); t.classList.toggle('on', on); t.setAttribute('aria-checked', String(on)); });
    if (!quiet) onCompare(before);
  }

  const presets = el('div', { class: 'cp-presets' });
  const note = el('p', { class: 'cp-hint', role: 'status' });
  let naming = false;
  const drawPresets = () => {
    const saved = store.list();
    const name = el('input', { type: 'text', class: 'qv-input cp-name', maxlength: String(NAME_MAX), placeholder: '이름 (예: 첫눈)', 'aria-label': '프리셋 이름' });
    const save = () => {
      if (!name.value.trim()) { name.focus(); return; }
      if (!store.save(name.value, values)) { note.textContent = `프리셋은 ${PRESET_MAX}개까지예요. 하나를 지워 주세요.`; return; }
      naming = false;
      note.textContent = store.isPersistent() ? '저장했어요. 이 기기의 이 브라우저에서만 보여요.' : '이 브라우저는 저장이 막혀 있어서, 창을 닫으면 사라져요.';
      drawPresets();
    };
    name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
    presets.replaceChildren(
      ...saved.map((p) => el('span', { class: 'cp-preset' },
        el('button', { type: 'button', class: 'cp-preset-use', text: p.name, onclick: () => change(fitPreset(p.values, controls)) }),
        el('button', { type: 'button', class: 'cp-preset-del', 'aria-label': `프리셋 ${p.name} 지우기`, text: '✕', onclick: () => { store.remove(p.name); note.textContent = `「${p.name}」을 지웠어요.`; drawPresets(); } }))),
      ...(naming ? [name, el('button', { type: 'button', class: 'qv-small', text: '저장', onclick: save })]
        : [el('button', { type: 'button', class: 'qv-small', text: '+ 지금 설정 저장', onclick: () => { naming = true; drawPresets(); presets.querySelector('input')?.focus(); } })]));
  };

  // 비교 줄은 따로 돌려줘요: 슬라이더를 내려도 그림과 함께 위에 붙어 있게
  const top = el('div', { class: 'cp-top' },
      el('div', { class: 'qv-pills', role: 'radiogroup', 'aria-label': '전후 비교' }, ...tabs),
      el('button', { type: 'button', class: 'qv-small', text: '처음으로', title: '창을 열었을 때 설정으로', onclick: () => change(original) }),
      el('button', { type: 'button', class: 'qv-small', text: '모두 기본값', onclick: () => change(Object.fromEntries(controls.map((c) => [c.key, null]))) }));
  const node = el('div', { class: 'cp' },
    ...groups.filter((g) => g.controls.length).map((g) => el('section', { class: 'cp-group' }, el('h3', { text: g.title }), ...g.controls.map((c) => make[c.type](c)))),
    el('section', { class: 'cp-group' }, el('h3', { text: '내 프리셋' }), presets, note));
  setBefore(false, true);
  redraw();
  drawPresets();
  return { node, top };
}
