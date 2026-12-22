// @ts-check
/** 이어그리기 그림판 (작가용): 바탕 고르기, 손가락으로 그리기, 되돌리기·모두 지우기, 굵기·속도, 독자처럼 보기 */
import { el } from '../../reader/dom.js';
import { INK_LIMITS, INK_SURFACES, cleanStrokes, inkCurve, inkNumber, thinPoints } from '../../engine/ink.js?v=ink1';
import { inkSurface, drawDashes } from '../../reader/ink-surface.js?v=ink1';
import { inkBoard, inkPen, inkReplay } from '../../reader/blocks/inkdraw.js?v=ink1';

/**
 * @typedef {{ surface: string, strokes: import('../../engine/ink.js?v=ink1').Stroke[], speed: number }} InkModel
 * @param {InkModel} m 그 자리에서 고쳐요
 * @param {() => void} onChange
 */
export function inkPad(m, onChange) {
  const still = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  m.strokes = cleanStrokes(m.strokes);
  m.speed = inkNumber(m.speed, INK_LIMITS.speed);
  let hint = false, width = m.strokes[0]?.w ?? INK_LIMITS.width[2];
  /** @type {ReturnType<typeof inkSurface>} */
  let surface = null;
  /** @type {ReturnType<typeof inkReplay> | null} */
  let replay = null;
  const board = el('div', { class: 'ink-pad-board' });
  const empty = el('p', { class: 'ink-empty', 'aria-hidden': 'true', text: '여기에 손가락으로 그려 보세요' });
  const note = el('p', { class: 'chv-hint', role: 'status' });
  let over = null;

  const btn = (text, onclick, cls = 'ink-btn') => el('button', { type: 'button', class: cls, text, onclick });
  const looks = Object.entries(INK_SURFACES).map(([kind, text]) => btn(text, () => { if (m.surface !== kind) { m.surface = kind; mount(); sync(); onChange(); } }, 'chv-pill'));
  const pens = [btn('보여줄 그림', () => { hint = false; sync(); }, 'ink-pen'), btn('독자가 이어 그릴 곳', () => { hint = true; sync(); }, 'ink-pen is-hint')];
  const undo = btn('되돌리기', () => { m.strokes.pop(); changed(); });
  const wipe = btn('모두 지우기', () => { m.strokes = []; changed(); });
  const watch = btn('▶ 독자처럼 보기', () => (replay ? quit() : play()));
  const slide = (label, [min, max], get, set, show) => {
    const input = el('input', { type: 'range', class: 'cp-range', min: String(min), max: String(max), step: label === '선 굵기' ? '1' : '10', 'aria-label': label });
    const out = el('output', { class: 'cp-value' });
    const paint = () => {
      input.value = String(get());
      out.textContent = show(get());
      input.style.setProperty('--cp-fill', `${((get() - min) / (max - min)) * 100}%`);
    };
    input.addEventListener('input', () => { set(Number(input.value)); paint(); });
    paint();
    return el('label', { class: 'cp-row' }, el('span', { class: 'cp-label', text: label }), input, out);
  };

  function changed() { quit(); paint(); sync(); onChange(); }
  function paint() {
    surface?.clear();
    for (const s of m.strokes) surface?.draw(inkCurve(s.p), s.w, false);
    drawDashes(over, m.strokes.filter((s) => s.hint), m.surface);
  }
  function quit() {
    if (!replay) return;
    replay.stop();
    replay = null;
    paint();
    sync();
  }
  function play() {
    surface?.clear();
    drawDashes(over, [], m.surface);
    replay = inkReplay(() => surface, m.strokes.filter((s) => !s.hint), { speed: m.speed, still, wait: 300 },
      () => drawDashes(over, m.strokes.filter((s) => s.hint), m.surface));
    sync();
  }
  function sync() {
    looks.forEach((b, i) => { const on = Object.keys(INK_SURFACES)[i] === m.surface; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
    pens.forEach((b, i) => { const on = hint === Boolean(i); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
    const none = !m.strokes.length;
    for (const b of [undo, wipe, watch]) b.disabled = none;
    empty.hidden = !none;
    watch.textContent = replay ? '■ 멈추기' : '▶ 독자처럼 보기';
    note.textContent = replay ? '독자에게는 이렇게 나타나요.'
      : none ? '아무것도 안 그리면 독자가 빈 화면에 자유롭게 그려요.'
      : hint ? '지금 그리는 선은 독자에게 점선으로 보여요.' : '그린 순서대로 독자 화면에 나타나요.';
  }
  function mount() {
    replay?.stop();
    replay = null;
    surface?.stop();
    const next = inkBoard(m.surface);
    over = next.over;
    next.node.classList.add('is-ready');
    board.replaceChildren(next.node, empty);
    inkPen(next.base, {
      ready: () => { if (replay) quit(); if (m.strokes.length < INK_LIMITS.strokes) { empty.hidden = true; return true; } note.textContent = `선은 ${INK_LIMITS.strokes}개까지 그릴 수 있어요.`; return false; },
      width: () => width,
      surface: () => surface,
      onEnd: (p, w) => {
        if (p.length) m.strokes = cleanStrokes([...m.strokes, { w, p: thinPoints(p), ...(hint ? { hint: true } : {}) }]);
        if (hint) drawDashes(over, m.strokes.filter((s) => s.hint), m.surface);
        sync();
        onChange();
      },
    });
    const start = () => { surface = inkSurface(next.base, m.surface, { still }); paint(); };
    // 색은 화면에 붙은 뒤에 읽을 수 있어요
    if (next.base.isConnected) start(); else requestAnimationFrame(() => { if (over === next.over) start(); });
  }
  mount();
  sync();
  return el('div', { class: 'ink-pad' },
    el('div', { class: 'ink-looks', role: 'group', 'aria-label': '양식' }, el('span', { class: 'cp-label', text: '양식' }), ...looks),
    board, note,
    el('div', { class: 'ink-row ink-row-2', role: 'group', 'aria-label': '무엇을 그릴까요' }, ...pens),
    el('div', { class: 'ink-row' }, undo, wipe, watch),
    slide('선 굵기', INK_LIMITS.width, () => width, (n) => { width = n; }, String),
    slide('나타나는 속도', INK_LIMITS.speed, () => m.speed, (n) => { m.speed = n; onChange(); }, (n) => `${n}%`));
}
