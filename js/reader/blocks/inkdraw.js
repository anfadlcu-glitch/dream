// @ts-check
/**
 * [이어그리기: 창문 | 눈밭] 작가가 그린 선이 그린 순서대로 나타나고, 독자가 점선을 이어 그려요.
 * 이어 그릴 선이 없으면 다 나타난 뒤 저절로 이어지고, 그림이 아예 없으면 독자가 자유롭게 그려요.
 */
import { el } from '../dom.js';
import { INK_WIDTH, INK_HEIGHT, INK_LIMITS, INK_SURFACES, cleanStrokes, inkCurve, inkNumber, inkTrace } from '../../engine/ink.js?v=ink1';
import { inkSurface, drawDashes } from '../ink-surface.js?v=ink1';

/** 누른 자리를 그림판 칸으로 */
export function inkSpot(canvas, ev) {
  const r = canvas.getBoundingClientRect();
  return /** @type {import('../../engine/ink.js?v=ink1').Point} */ ([
    Math.max(0, Math.min(INK_WIDTH, (ev.clientX - r.left) * INK_WIDTH / (r.width || 1))),
    Math.max(0, Math.min(INK_HEIGHT, (ev.clientY - r.top) * INK_HEIGHT / (r.height || 1))),
  ]);
}

/**
 * 손가락 한 줄 그리기 (독자·작가 공용)
 * @param {HTMLCanvasElement} canvas
 * @param {{ ready: () => boolean, width: () => number, surface: () => ReturnType<typeof inkSurface>, onPoint?: (p: import('../../engine/ink.js?v=ink1').Point) => void, onEnd: (p: import('../../engine/ink.js?v=ink1').Point[], w: number) => void }} on
 */
export function inkPen(canvas, on) {
  /** @type {{ id: number, w: number, p: import('../../engine/ink.js?v=ink1').Point[] } | null} */
  let now = null;
  const add = (ev) => {
    if (!now) return;
    const q = inkSpot(canvas, ev), last = now.p[now.p.length - 1];
    if (last && Math.hypot(q[0] - last[0], q[1] - last[1]) < 3) return;
    if (now.p.length >= INK_LIMITS.points * 4) return;
    now.p.push(q);
    on.surface()?.draw(last ? inkCurve(now.p.slice(-3)) : [q], now.w, false);
    on.onPoint?.(q);
  };
  canvas.addEventListener('pointerdown', (ev) => {
    if (now || !ev.isPrimary || ev.button !== 0 || !on.ready()) return;
    ev.preventDefault();
    try { canvas.setPointerCapture(ev.pointerId); } catch { /* 없어도 그려져요 */ }
    now = { id: ev.pointerId, w: on.width(), p: [] };
    add(ev);
  });
  canvas.addEventListener('pointermove', (ev) => {
    if (now?.id !== ev.pointerId) return;
    const all = ev.getCoalescedEvents?.() ?? [];
    for (const e of all.length ? all : [ev]) add(e);
  });
  const end = (ev) => {
    if (now?.id !== ev.pointerId) return;
    const { p, w } = now;
    now = null;
    on.surface()?.draw(inkCurve(p.slice(-2)), w, true);
    on.onEnd(p, w);
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, end);
  canvas.addEventListener('click', (ev) => ev.stopPropagation());
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
}

/**
 * 선들을 그린 순서대로 되살려요. 돌려주는 함수는 { stop, finish(남은 선을 한 번에) }
 * @param {() => ReturnType<typeof inkSurface>} surface
 * @param {import('../../engine/ink.js?v=ink1').Stroke[]} strokes
 */
export function inkReplay(surface, strokes, { speed = 100, still = false, wait = 500 }, done) {
  const run = strokes.map((s) => ({ path: inkCurve(s.p), w: s.w }));
  let i = 0, at = 0, rest = wait, raf = 0, last = 0, over = false;
  const finish = () => {
    if (over) return;
    over = true;
    cancelAnimationFrame(raf);
    for (; i < run.length; i++, at = 0) surface()?.draw(run[i].path.slice(Math.max(0, Math.floor(at) - 1)), run[i].w, true);
    done();
  };
  const step = (now) => {
    if (over) return;
    const dt = Math.min(50, Math.max(0, now - (last || now)));
    last = now;
    if (rest > 0) rest -= dt;
    else if (i < run.length) {
      const s = run[i], next = Math.min(s.path.length, at + dt * 0.11 * speed / 100), from = Math.floor(at), to = Math.floor(next);
      if (to > from) surface()?.draw(s.path.slice(Math.max(0, from - 1), to), s.w, next >= s.path.length);
      at = next;
      if (at >= s.path.length) { i++; at = 0; rest = 170; }
    } else { finish(); return; }
    raf = requestAnimationFrame(step);
  };
  if (still || !run.length) finish();
  else raf = requestAnimationFrame(step);
  return { finish, stop() { over = true; cancelAnimationFrame(raf); } };
}

/** 그림판 틀: 바탕 캔버스 위에 점선 캔버스 */
export function inkBoard(kind) {
  const base = el('canvas', { class: 'ink-base', width: INK_WIDTH, height: INK_HEIGHT, role: 'img', 'aria-label': `${INK_SURFACES[kind]} 그림판` });
  const over = el('canvas', { class: 'ink-over', width: INK_WIDTH, height: INK_HEIGHT, 'aria-hidden': 'true' });
  return { base, over, node: el('div', { class: `ink-board ink-${kind}` }, base, over) };
}

export function drawInkdraw(block, ctx) {
  const kind = Object.hasOwn(INK_SURFACES, block.surface) ? block.surface : 'window';
  const strokes = cleanStrokes(block.strokes), shown = strokes.filter((s) => !s.hint), hints = strokes.filter((s) => s.hint);
  const { base, over, node } = inkBoard(kind);
  const prompt = ctx.text(block.prompt ?? '');
  const card = el('section', { class: 'b-ink', 'aria-label': `${INK_SURFACES[kind]}에 이어 그리기` },
    prompt ? el('p', { class: 'ink-prompt', text: prompt }) : null, node);
  ctx.append(card);
  const surface = inkSurface(base, kind, { still: Boolean(ctx.reduceMotion || ctx.instant) });
  surface?.clear();
  const outcome = () => {
    const text = ctx.text(block.success?.text ?? '');
    if (text) card.append(el('p', { class: 'ink-outcome', text }));
  };

  if (ctx.instant) {
    for (const s of ctx.chosen === 0 ? strokes : shown) surface?.draw(inkCurve(s.p), s.w, true);
    if (ctx.chosen === 0) outcome();
    return 1;
  }

  /** @type {'play' | 'draw' | 'done'} */
  let phase = 'play';
  const trace = inkTrace(hints);
  const status = el('p', { class: 'ink-status', role: 'status' });
  const bypass = el('button', { class: 'btn ghost', type: 'button', text: '버튼으로 완성하기', hidden: true });
  card.append(el('div', { class: 'ink-controls' }, status, bypass));

  function complete() {
    if (phase === 'done') return;
    phase = 'done';
    node.classList.remove('is-ready');
    drawDashes(over, [], kind);
    for (const s of hints) surface?.draw(inkCurve(s.p), s.w, true);
    status.textContent = '';
    bypass.hidden = true;
    outcome();
    ctx.onChoose(0);
  }
  const replay = inkReplay(() => surface, shown, { speed: inkNumber(block.speed, INK_LIMITS.speed), still: Boolean(ctx.reduceMotion) }, () => {
    if (shown.length && !hints.length) { queueMicrotask(complete); return; }
    phase = 'draw';
    node.classList.add('is-ready');
    drawDashes(over, hints, kind);
    status.textContent = hints.length ? '점선을 따라 이어 그려 보세요.' : '손가락으로 그려 보세요.';
    bypass.hidden = false;
  });
  inkPen(base, {
    ready: () => phase === 'draw',
    width: () => hints[0]?.w ?? INK_LIMITS.width[2],
    surface: () => surface,
    onPoint: (p) => trace.add(p),
    onEnd: () => { trace.lift(); if (phase === 'draw' && trace.done()) complete(); },
  });
  // 나타나는 동안 그림을 누르면 기다리지 않고 한 번에
  base.addEventListener('click', () => { if (phase === 'play') replay.finish(); });
  bypass.addEventListener('click', (ev) => { ev.stopPropagation(); complete(); });
  ctx.onDispose?.(() => { replay.stop(); surface?.stop(); });
  return 1;
}
