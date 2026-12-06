// 두 사람이 시선을 맞추고, 버스 창에 그림을 이어 그리는 짧은 읽기 장면.
import { el } from '../dom.js';

const WINDOW_WIDTH = 416;
const WINDOW_HEIGHT = 224;
const SVG_NS = 'http://www.w3.org/2000/svg';
const LEFT_HEART = 'M208 75 C175 31 129 43 129 87 C129 124 166 147 208 177';
const RIGHT_HEART = 'M208 75 C241 31 287 43 287 87 C287 124 250 147 208 177';
let nextId = 0;

function svgPath(data, name) {
  const node = document.createElementNS(SVG_NS, 'path');
  node.setAttribute('d', data);
  node.setAttribute('class', name);
  return node;
}

function finishText(card, ctx, part, name) {
  const text = ctx.text(part?.text ?? '');
  if (!text) return;
  card.append(el('p', { class: 'sp-touch-outcome', text, 'aria-label': name || undefined }));
}

function quietCapture(node, pointerId) {
  try { node.setPointerCapture?.(pointerId); } catch { /* Pointer capture is optional. */ }
}

export function drawEyecontact(block, ctx) {
  const seconds = Math.max(1, Math.min(12, Number(block.seconds) || 3));
  const duration = seconds * 1000;
  const prompt = ctx.text(block.prompt || '잠깐, 눈을 피하지 말아 봐.');
  const descId = `sp-eye-desc-${++nextId}`;
  const card = el('section', {
    class: `sp-touch sp-eye${ctx.reduceMotion ? ' sp-still' : ''}`,
    'aria-label': '눈 맞추기',
  }, el('p', { class: 'sp-touch-title', text: '눈 맞추기' }), el('p', { class: 'sp-touch-prompt', text: prompt }));
  if (ctx.instant) {
    if (ctx.chosen === 0 || ctx.chosen === 1) {
      card.dataset.outcome = ctx.chosen === 0 ? 'connected' : 'away';
      finishText(card, ctx, ctx.chosen === 0 ? block.success : block.fail);
    }
    ctx.append(card);
    return 2;
  }

  const pulse = el('span', { class: 'sp-eye-pulse', 'aria-hidden': 'true' });
  const hold = el('button', {
    type: 'button', class: 'sp-eye-hold', 'aria-describedby': descId,
    text: '꾹 눌러 바라보기',
  }, pulse);
  const holdDesc = el('p', { id: descId, class: 'sp-touch-hint', text: `${seconds}초 동안 누르고 있어 봐.` });
  const progress = el('progress', {
    value: 0, max: 100, class: 'sp-eye-meter', 'aria-label': '눈 맞추기 진행률',
  });
  const handsfree = el('button', { type: 'button', class: 'btn ghost', text: '누르지 않고 시작' });
  const leave = el('button', { type: 'button', class: 'btn ghost', text: '시선 피하기' });
  const alternatives = el('div', { class: 'sp-touch-controls' }, handsfree, leave);
  const feedback = el('p', { class: 'sp-touch-status', role: 'status' });
  card.append(hold, holdDesc, progress, alternatives, feedback);
  ctx.append(card);

  let run = null;
  let timer = null;
  let frame = null;
  let settled = false;

  function detachSignal() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    timer = frame = null;
  }

  function reset() {
    const pointer = run?.pointer;
    run = null;
    detachSignal();
    if (pointer !== undefined && hold.hasPointerCapture?.(pointer)) hold.releasePointerCapture(pointer);
    card.classList.remove('sp-holding');
    progress.value = 0;
    hold.style.removeProperty('--sp-eye-progress');
    feedback.textContent = '';
    handsfree.textContent = '누르지 않고 시작';
  }

  function choose(index) {
    if (settled || !card.isConnected) return;
    settled = true;
    reset();
    card.dataset.outcome = index ? 'away' : 'connected';
    progress.value = index ? 0 : 100;
    hold.textContent = index ? '시선이 빗나갔어' : '눈이 마주쳤어';
    // Keep the original target capture-safe until the held touch finally lifts.
    hold.setAttribute('aria-disabled', 'true');
    hold.tabIndex = -1;
    holdDesc.hidden = true;
    alternatives.hidden = true;
    finishText(card, ctx, index ? block.fail : block.success);
    if (!ctx.reduceMotion && !index) ctx.vibrate?.([18]);
    ctx.onChoose(index);
  }

  function paint() {
    if (!run || !card.isConnected) { if (run) reset(); return; }
    const part = Math.min(1, (performance.now() - run.from) / duration);
    progress.value = Math.floor(part * 100);
    if (!ctx.reduceMotion) hold.style.setProperty('--sp-eye-progress', `${(part * 100).toFixed(1)}%`);
    if (part < 1) frame = requestAnimationFrame(paint);
  }

  function begin(mode, value) {
    if (settled || run) return;
    run = { from: performance.now(), mode, ...(mode === 'pointer' ? { pointer: value } : { key: value }) };
    card.classList.add('sp-holding');
    feedback.textContent = '눈을 맞추고 있어.';
    if (mode === 'free') handsfree.textContent = '시선 피하기';
    timer = setTimeout(() => { if (run) choose(0); }, duration);
    frame = requestAnimationFrame(paint);
  }

  function earlyRelease() {
    if (!run) return;
    choose(performance.now() - run.from >= duration ? 0 : 1);
  }

  hold.addEventListener('pointerdown', (ev) => {
    if (settled || run || !ev.isPrimary || ev.button !== 0) return;
    ev.preventDefault();
    quietCapture(hold, ev.pointerId);
    begin('pointer', ev.pointerId);
  });
  hold.addEventListener('pointerup', (ev) => {
    if (run?.mode === 'pointer' && run.pointer === ev.pointerId) earlyRelease();
  });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    hold.addEventListener(type, (ev) => { if (run?.mode === 'pointer' && run.pointer === ev.pointerId) reset(); });
  }
  hold.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && run?.mode === 'keys') { ev.preventDefault(); reset(); return; }
    if (ev.key !== ' ' && ev.key !== 'Enter') return;
    ev.preventDefault();
    if (!ev.repeat) begin('keys', ev.code || ev.key);
  });
  hold.addEventListener('keyup', (ev) => {
    if (run?.mode !== 'keys' || run.key !== (ev.code || ev.key)) return;
    ev.preventDefault();
    earlyRelease();
  });
  hold.addEventListener('blur', () => { if (run?.mode === 'keys') reset(); });
  hold.addEventListener('contextmenu', (ev) => ev.preventDefault());
  hold.addEventListener('click', (ev) => {
    ev.stopPropagation();
    // A click synthesized by assistive technology has no held pointer/key.
    if (ev.detail === 0 && !settled && !run) begin('free');
  });
  handsfree.addEventListener('click', () => {
    if (run?.mode === 'free') earlyRelease();
    else { if (run) reset(); begin('free'); }
  });
  leave.addEventListener('click', () => choose(1));
  return 2;
}

export function makeWindowTrace() {
  return { distance: 0, cells: new Set(), minX: Infinity, maxX: 0, minY: Infinity, maxY: 0 };
}

/** 길이와 폭을 둘 다 봐서 창의 같은 점을 반복해 문지르는 것으로는 성공하지 않아요. */
export function countWindowTrace(trace, from, into) {
  if (from.x < WINDOW_WIDTH / 2 || into.x < WINDOW_WIDTH / 2) return false;
  if (into.x > WINDOW_WIDTH || into.y < 0 || into.y > WINDOW_HEIGHT) return false;
  const length = Math.hypot(into.x - from.x, into.y - from.y);
  if (length < 1.5) return false;
  trace.distance += Math.min(52, length);
  trace.minX = Math.min(trace.minX, from.x, into.x);
  trace.maxX = Math.max(trace.maxX, from.x, into.x);
  trace.minY = Math.min(trace.minY, from.y, into.y);
  trace.maxY = Math.max(trace.maxY, from.y, into.y);
  for (let part = 0; part <= 1; part += 0.2) {
    trace.cells.add(`${Math.floor((from.x + (into.x - from.x) * part) / 25)}:${Math.floor((from.y + (into.y - from.y) * part) / 25)}`);
  }
  return trace.distance >= 122 && trace.cells.size >= 6 && trace.maxX - trace.minX >= 32 && trace.maxY - trace.minY >= 42;
}

function skyFog(canvas) {
  const c = canvas.getContext?.('2d');
  if (!c) return null;
  const twice = 2;
  c.scale(twice, twice);
  const shade = c.createLinearGradient(0, 10, WINDOW_WIDTH, WINDOW_HEIGHT);
  shade.addColorStop(0, 'rgba(184,211,219,.74)');
  shade.addColorStop(.51, 'rgba(209,223,224,.9)');
  shade.addColorStop(1, 'rgba(163,190,200,.76)');
  c.fillStyle = shade;
  c.fillRect(0, 0, WINDOW_WIDTH, WINDOW_HEIGHT);
  // Deterministic droplets, not a constant animation.
  for (let i = 0; i < 65; i++) {
    const x = (i * 103 + 23) % WINDOW_WIDTH;
    const y = (i * 79 + 19) % WINDOW_HEIGHT;
    c.beginPath();
    c.ellipse(x, y, .4 + (i % 3) / 3, 1 + (i % 7) / 3, .14, 0, Math.PI * 2);
    c.fillStyle = i % 3 ? 'rgba(246,250,252,.45)' : 'rgba(55,79,92,.23)';
    c.fill();
  }
  return c;
}

export function drawWindowdraw(block, ctx) {
  const card = el('section', { class: `sp-touch sp-window${ctx.reduceMotion ? ' sp-still' : ''}`, 'aria-label': '버스 창에 그리기' },
    el('p', { class: 'sp-touch-title', text: '버스 창' }),
    el('p', { class: 'sp-touch-prompt', text: ctx.text(block.prompt || '김 서린 창에 반쪽만 그려져 있어.') }));
  const canvas = el('canvas', { class: 'sp-window-veil', width: WINDOW_WIDTH * 2, height: WINDOW_HEIGHT * 2, 'aria-hidden': 'true' });
  const guides = document.createElementNS(SVG_NS, 'svg');
  guides.setAttribute('viewBox', `0 0 ${WINDOW_WIDTH} ${WINDOW_HEIGHT}`);
  guides.setAttribute('class', 'sp-window-guide');
  guides.setAttribute('aria-hidden', 'true');
  guides.append(svgPath(LEFT_HEART, 'sp-heart-left'), svgPath(RIGHT_HEART, 'sp-heart-right'));
  const glass = el('div', { class: 'sp-window-glass', 'aria-hidden': 'true' }, canvas, guides);
  card.append(glass);

  const c = skyFog(canvas);
  const trace = makeWindowTrace();
  let pointer = null;
  let done = false;

  function reveal() {
    if (done) return;
    done = true;
    card.classList.add('sp-window-complete');
    if (c) {
      c.save();
      c.globalCompositeOperation = 'destination-out';
      c.lineWidth = 26;
      c.strokeStyle = 'rgba(0,0,0,.94)';
      c.lineCap = 'round';
      c.lineJoin = 'round';
      if (typeof Path2D === 'function') c.stroke(new Path2D(RIGHT_HEART));
      c.restore();
    }
    finishText(card, ctx, block.success);
  }

  if (ctx.instant) {
    if (ctx.chosen === 0) reveal();
    ctx.append(card);
    return 1;
  }

  const descriptor = ctx.text(block.hint ?? '').trim().replace(/[.。!?]+$/, '');
  const hint = el('p', { class: 'sp-touch-hint', text: descriptor ? `${descriptor}. 오른쪽에 이어 그려 봐.` : '오른쪽에 이어 그려 봐.' });
  const bypass = el('button', { class: 'btn ghost', type: 'button', text: '버튼으로 완성하기' });
  card.append(hint, el('div', { class: 'sp-touch-controls' }, bypass));

  function end() {
    if (done || !card.isConnected) return;
    reveal();
    hint.hidden = true;
    bypass.disabled = true;
    bypass.hidden = true;
    ctx.onChoose(0);
  }
  function at(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(WINDOW_WIDTH, (ev.clientX - rect.left) * WINDOW_WIDTH / (rect.width || 1))),
      y: Math.max(0, Math.min(WINDOW_HEIGHT, (ev.clientY - rect.top) * WINDOW_HEIGHT / (rect.height || 1))),
    };
  }

  function revealStroke(from, to) {
    if (!c) return;
    c.save();
    c.beginPath();
    c.rect(WINDOW_WIDTH / 2, 0, WINDOW_WIDTH / 2, WINDOW_HEIGHT);
    c.clip();
    c.globalCompositeOperation = 'destination-out';
    c.strokeStyle = 'rgba(0,0,0,.92)';
    c.lineWidth = 24;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(from.x, from.y);
    c.lineTo(to.x, to.y);
    c.stroke();
    c.restore();
  }

  function mark(ev) {
    if (!pointer) return;
    for (const input of ev.getCoalescedEvents?.() ?? []) {
      if (input.clientX === ev.clientX && input.clientY === ev.clientY) continue;
      tracePoint(at(input));
    }
    tracePoint(at(ev));
  }
  function tracePoint(to) {
    const from = pointer.last;
    pointer.last = to;
    if (from.x < WINDOW_WIDTH / 2 || to.x < WINDOW_WIDTH / 2) return;
    revealStroke(from, to);
    if (countWindowTrace(trace, from, to)) pointer.reached = true;
  }

  canvas.addEventListener('pointerdown', (ev) => {
    if (done || pointer || !ev.isPrimary || ev.button !== 0) return;
    quietCapture(canvas, ev.pointerId);
    pointer = { id: ev.pointerId, last: at(ev), reached: false };
  });
  canvas.addEventListener('pointermove', (ev) => { if (!done && pointer?.id === ev.pointerId) mark(ev); });
  canvas.addEventListener('pointerup', (ev) => {
    if (done || pointer?.id !== ev.pointerId) return;
    mark(ev);
    const reaches = pointer.reached;
    pointer = null;
    if (reaches) end();
  });
  for (const type of ['lostpointercapture', 'pointercancel']) {
    canvas.addEventListener(type, (ev) => { if (pointer?.id === ev.pointerId) pointer = null; });
  }
  canvas.addEventListener('click', (ev) => ev.stopPropagation());
  canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
  bypass.addEventListener('click', end);
  ctx.append(card);
  return 1;
}
