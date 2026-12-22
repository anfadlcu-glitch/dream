// @ts-check
/**
 * [효과: …] · [화면: …] 보며 고치기.
 * 위에는 독자 화면을 흉내 낸 칸에서 진짜 효과가 나오고, 아래 슬라이더를 움직이면 바로 바뀌어요.
 * 칸 안의 문장은 눌러서 바로 써요. 아무것도 안 바꾸면 원고를 그대로 둬요.
 */
import { el } from '../../reader/dom.js';
import { drawEffect } from '../../reader/blocks/effect.js?v=fxs2';
import { warmGl } from '../../reader/gl/runtime.js?v=fxs2';
import { GL_MS } from '../../reader/gl/fx.js?v=fxs2';
import { fxGlyph } from '../../engine/effect-options.js?v=fxs2';
import { readFxTag, writeFxTag } from './fx-tag.js?v=fxs2';
import { controlPanel } from './control-panel.js?v=fxs2';
import { editable } from './choice-visual.js?v=chv4';

const percent = (n) => `${Math.round(n * 100)}%`;
const seconds = (ms) => `${(ms / 1000).toFixed(1)}초`;
const KEYS = ['color', 'ms', 'amount', 'scale', 'strength', 'glyph'];

/** 이 효과에 맞는 조절 항목 (색 / 양과 크기 / 움직임) */
export function fxGroups(tag) {
  const has = (key) => tag.allowed.includes(key);
  const base = tag.kind === '화면' ? GL_MS[tag.id] ?? tag.fx.ms : tag.fx.ms;
  const moving = tag.max > 1;
  const strength = { key: 'strength', type: 'range', label: moving ? '세기' : '진하기', min: 0.2, max: tag.max, step: 0.05, base: 1, show: percent };
  return [
    { title: '색', controls: [
      ...(has('color') ? [{ key: 'color', type: 'color', label: '색 고르기' }] : []),
      ...(has('strength') && !moving ? [strength] : []),
    ] },
    { title: '양과 크기', controls: [
      ...(has('amount') ? [{ key: 'amount', type: 'range', label: '양', min: 0.3, max: 3, step: 0.1, base: 1, show: percent }] : []),
      ...(has('scale') ? [{ key: 'scale', type: 'range', label: '크기', min: 0.5, max: 2, step: 0.1, base: 1, show: percent }] : []),
      ...(has('glyph') ? [{ key: 'glyph', type: 'text', label: '모양', hint: '이모지 하나 (비우면 기본)', check: fxGlyph }] : []),
    ] },
    { title: '움직임', controls: [
      ...(has('strength') && moving ? [strength] : []),
      ...(has('ms') ? [{ key: 'ms', type: 'range', label: '시간', min: 400, max: 10000, step: 100, base, show: seconds }] : []),
    ] },
  ];
}

/** @param {string} raw @param {{ type?: string }} [unit] */
export function fxVisualFields(raw, { type = 'narration' } = {}) {
  const tag = readFxTag(raw);
  if (!tag) return null;
  const first = Object.fromEntries(KEYS.filter((k) => tag.allowed.includes(/** @type {any} */ (k))).map((k) => [k, tag.options[k] ?? null]));
  let values = { ...first };
  let after = tag.after;
  let dirty = false;
  let before = false;
  const particle = tag.kind === '효과' && tag.fx.kind === 'particle';
  const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const host = el('div', { class: 'fxv-host' });
  /** @type {any} */ (host).clipRect = () => host.closest('.sheet')?.getBoundingClientRect() ?? null;
  const onText = (v) => { after = v; dirty = true; };
  const words = type === 'narration' || type === 'effect'
    ? editable('p', after, type === 'effect' ? '여기를 누르면 효과와 함께 나올 문장을 쓸 수 있어요' : '문장을 써 주세요', onText, { cls: 'b-narration fxv-text', multi: true })
    : null;
  const page = el('div', { class: 'page fxv-page' }, words ?? el('p', { class: 'fxv-dummy', text: '이 자리에 사진이나 화면이 나와요.' }));
  const stage = el('div', { class: 'fxv-stage' }, page);
  host.append(stage);

  // 효과 틀기: 앞의 것은 지우고 새로. 창이 닫히면 저절로 멈춰요
  let run = 0;
  let clean = [];
  const stop = () => { run += 1; for (const fn of clean.splice(0)) fn(); };
  const play = () => {
    stop();
    if (!host.isConnected) return;
    const mine = run;
    const look = before ? first : values;
    // 운석 구멍처럼 본문에 남는 그림은 지우고 다시 (문장만 남겨요)
    for (const node of [...stage.children]) if (node !== page) node.remove();
    for (const node of [...page.children]) if (node !== words && !node.classList.contains('fxv-dummy')) node.remove();
    stage.className = 'fxv-stage';
    stage.removeAttribute('style');
    const wait = (ms) => new Promise((resolve) => { const t = setTimeout(resolve, ms); clean.push(() => { clearTimeout(t); resolve(undefined); }); });
    const block = { type: 'effect', effect: tag.id, screenColor: look.color ?? undefined, screenMs: look.ms ?? undefined, screenAmount: look.amount ?? undefined,
      screenScale: look.scale ?? undefined, screenGlyph: look.glyph ?? undefined, screenStrength: look.strength ?? undefined };
    Promise.resolve(drawEffect(block, { stage, append: (node) => page.append(node), wait, instant: false, reduceMotion: false, insideScroller: true,
      cinematicScroller: host, fxHost: host, fxLoop: particle, vibrate: () => {}, onDispose: (fn) => { if (mine === run) clean.push(fn); else fn(); return () => { clean = clean.filter((x) => x !== fn); }; } })).catch(() => {});
  };
  let timer = 0;
  const soon = () => { clearTimeout(timer); timer = setTimeout(play, 90); };

  const panel = controlPanel({ kind: 'fx', groups: fxGroups(tag), values: first,
    onInput: (next) => { values = next; before = false; dirty = true; soon(); },
    onCompare: (b) => { before = b; soon(); } });

  panel.top.append(el('button', { class: 'qv-small', type: 'button', text: '▶ 다시 보기', onclick: play }));

  // 창이 화면에 붙은 다음 three.js를 불러와 첫 효과를 틀어요. 창이 닫히면 정리해요
  requestAnimationFrame(() => {
    Promise.resolve(warmGl()).then(play, play);
    const watch = new MutationObserver(() => { if (!host.isConnected) { watch.disconnect(); clearTimeout(timer); stop(); } });
    watch.observe(document.body, { childList: true });
  });

  const rest = words ? null : el('textarea', { class: 'qv-input', rows: '2', 'aria-label': '효과가 붙은 블록 내용', spellcheck: 'false' });
  if (rest) { rest.value = after; rest.addEventListener('input', () => onText(rest.value)); }
  return {
    node: el('div', { class: 'qv fxv' },
      el('div', { class: 'fxv-top' }, host, panel.top),
      still ? el('p', { class: 'qv-hint', text: '이 기기는 「동작 줄이기」가 켜져 있어서 효과가 보이지 않아요. 값은 그대로 바꿀 수 있어요.' }) : null,
      particle ? el('p', { class: 'qv-hint', text: '여기서는 계속 날리지만, 독자에게는 정한 시간만큼만 나와요.' }) : null,
      rest, panel.node),
    value: () => (dirty ? writeFxTag(tag, values, after) : raw),
  };
}
