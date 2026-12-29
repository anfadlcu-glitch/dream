// @ts-check
/** 전선 판 그림과 끌기 (읽기 화면과 작가의 보며 고치기가 함께 써요). 색은 css/wires.css 의 --wir-* */
import { el } from './dom.js';
import { WIRE_LOOKS, WIRE_NAMES } from '../engine/wires.js?v=stg17';

const NS = 'http://www.w3.org/2000/svg';
const X1 = 52, X2 = 296;
const leftY = (/** @type {number} */ i) => 116 + i * 52;
export const seatY = (/** @type {number} */ j) => 104 + j * 47;
export const seatX = X2;
/** 색을 구별하기 어려워도 알 수 있게 전선마다 표식이 달라요 */
const SHAPES = ['M0-6L6 5H-6Z', 'M-5-5H5V5H-5Z', 'M0-6A6 6 0 1 1 0 6A6 6 0 1 1 0-6Z', 'M0-7L6 0 0 7-6 0Z', 'M-2-6H2V-2H6V2H2V6H-2V2H-6V-2H-2Z'];

/**
 * @typedef {{ i: number, at: number, x: number, y: number, hx: number, hy: number, bend?: [number, number] }} Wire
 * @typedef {{ wires: Wire[], seats: number[], numbers?: boolean, dull?: boolean, lit?: boolean, lost?: boolean, lamps?: [number, number], pick?: number | null, all?: boolean, badge?: string }} BoardState
 */

/** @param {string} tag @param {Record<string, string | number | null | undefined>} [attrs] @param {...(SVGElement | null)} kids */
function s(tag, attrs = {}, ...kids) {
  const node = /** @type {SVGElement} */ (document.createElementNS(NS, tag));
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) node.setAttribute(k, String(v));
  for (const kid of kids) if (kid) node.append(kid);
  return node;
}
const mark = (/** @type {number} */ i, /** @type {number} */ x, size = 0.85) => s('g', { transform: `translate(${x} 0)` },
  s('circle', { r: 9, class: 'wir-white' }), s('path', { d: SHAPES[i], transform: `scale(${size})`, class: 'wir-ink' }));

/** @param {Wire} w */
function route(w) {
  const a = leftY(w.i), x = w.x - 26, y = w.y;
  if (w.at < 0 && w.bend) return `M${X1 + 12} ${a}C${X1 + 70} ${a} ${w.bend[0] - 48} ${w.bend[1] - 34} ${w.bend[0]} ${w.bend[1]}S${x - 60} ${y + 14} ${x} ${y}`;
  const sag = w.at < 0 ? 70 : 26;
  return `M${X1 + 12} ${a}C${X1 + 95} ${a + sag} ${x - 70} ${y + (w.at < 0 ? 20 : sag)} ${x} ${y}`;
}

/**
 * @param {string} look
 * @param {HTMLElement} plate 판 이름표
 * @param {{ still?: boolean, onGrab?: () => void, onPick: (i: number | null) => void, onDrop: (i: number, seat: number) => void }} on
 */
export function wireBoard(look, plate, on) {
  /** @type {BoardState} */
  let state = { wires: [], seats: [] };
  const lamps = el('span', { class: 'wir-lamps', 'aria-hidden': 'true' });
  const badge = el('p', { class: 'wir-badge', hidden: true });
  const svg = /** @type {SVGSVGElement} */ (s('svg', { viewBox: '22 72 316 380', class: 'wir-svg', role: 'group', 'aria-label': '전선과 끼울 자리' }));
  const node = el('div', { class: 'wir-case' },
    ...[1, 2, 3, 4].map((n) => el('i', { class: `wir-screw is-${n}`, 'aria-hidden': 'true' })),
    el('div', { class: 'wir-top' }, plate, lamps, el('i', { class: 'wir-bulb', 'aria-hidden': 'true' })),
    el('div', { class: 'wir-deep' }, svg, badge));
  const free = (/** @type {number} */ j) => Boolean(state.all) || !state.wires.some((w) => w.at === j);
  const movable = (/** @type {Wire} */ w) => !state.lit && !state.lost && (Boolean(state.all) || w.at < 0);
  /** @type {Map<number, { plug: SVGElement, lines: SVGElement[] }>} */
  let parts = new Map();
  /** @type {SVGElement | null} */ let ring = null;
  /** @type {SVGElement | null} */ let sparks = null;

  /** @param {BoardState} next */
  function paint(next) {
    state = next;
    parts = new Map();
    node.className = `wir-case wir-${Object.hasOwn(WIRE_LOOKS, look) ? look : 'box'}${state.lit ? ' is-lit' : ''}${state.lost ? ' is-lost' : ''}`;
    lamps.replaceChildren(...Array.from({ length: state.lamps?.[1] ?? 0 }, (_, n) => el('i', { class: n < (state.lamps?.[0] ?? 0) ? 'is-on' : '' })));
    badge.hidden = !state.badge;
    badge.textContent = state.badge ?? '';
    const live = !state.lit && !state.lost;
    const tint = (/** @type {Wire} */ w) => (state.dull && w.at < 0 ? 'wir-dull' : `wir-c${w.i}`);
    const posts = state.wires.map((w) => s('g', { transform: `translate(${X1} ${leftY(w.i)})` },
      s('rect', { x: -22, y: -17, width: 36, height: 34, rx: 6, class: 'wir-post' }), s('g', { transform: 'translate(-6 0)' }, mark(w.i, 0)),
      s('rect', { x: 6, y: -8, width: 10, height: 16, rx: 2, class: `wir-fill ${tint(w)}` })));
    const seats = state.seats.map((i, j) => {
      const open = live && free(j), taken = state.wires.some((w) => w.at === j);
      const num = s('text', { x: 28, y: 5, 'text-anchor': 'middle', class: 'wir-num' });
      num.textContent = String(j + 1);
      return s('g', { class: 'wir-seat', 'data-seat': j, transform: `translate(${X2} ${seatY(j)})`, ...(open ? { tabindex: 0, role: 'button', 'aria-label': `${j + 1}번 자리${i < 0 ? ' (고장)' : state.numbers ? '' : ` ${WIRE_NAMES[i]}`}` } : {}) },
        s('rect', { x: -34, y: -23, width: 76, height: 46, class: 'wir-hit' }), s('rect', { x: 8, y: -17, width: 33, height: 34, rx: 6, class: 'wir-post' }),
        s('rect', { x: 5, y: -9, width: 11, height: 18, rx: 3, class: `wir-hole ${i < 0 || (state.numbers && !taken) ? 'wir-dull' : `wir-c${i}`}` }),
        ...(i < 0 ? [s('path', { d: 'M23-5L33 5M33-5L23 5', class: 'wir-broken' })]
          : state.numbers ? [s('circle', { cx: 28, r: 9, class: 'wir-white' }), num] : [mark(i, 28, 0.78)]));
    });
    const cables = [...state.wires].sort((a, b) => Number(b.at >= 0) - Number(a.at >= 0)).map((w) => {
      const color = tint(w), hidden = Boolean(state.dull && w.at < 0), d = route(w);
      const lines = [['wir-shade', 'translate(2 5)'], [`wir-line ${color}`, ''], ['wir-dark', 'translate(0 3)'], ['wir-shine', 'translate(0 -2.5)']]
        .map(([cls, move]) => s('path', { d, class: cls, transform: move || null }));
      const plug = s('g', { class: `wir-plug${movable(w) ? ' is-free' : ''}`, 'data-wire': w.i, transform: `translate(${w.x} ${w.y})`,
        ...(movable(w) ? { tabindex: 0, role: 'button', 'aria-pressed': String(state.pick === w.i), 'aria-label': hidden ? `빠진 전선, 왼쪽 ${w.i + 1}번째 줄에서 나옴` : `${WIRE_NAMES[w.i]} 전선` } : {}) },
        movable(w) ? s('rect', { x: -46, y: -23, width: 84, height: 46, class: 'wir-hit' }) : null,
        s('rect', { x: 10, y: -5, width: w.at < 0 ? 15 : 8, height: 10, rx: 2, class: 'wir-tip' }),
        s('rect', { x: -28, y: -13, width: 40, height: 26, rx: 7, class: `wir-fill wir-body ${color}` }),
        s('path', { d: 'M-22-10H6', class: 'wir-gloss' }),
        hidden ? s('path', { d: 'M-16-5V5M-9-5V5M-2-5V5', class: 'wir-grip' }) : mark(w.i, -8),
        state.pick === w.i ? s('rect', { x: -34, y: -19, width: 66, height: 38, rx: 11, class: 'wir-pick' }) : null);
      parts.set(w.i, { plug, lines });
      return s('g', {}, s('g', { class: 'wir-cable' }, ...lines), plug);
    });
    ring = s('circle', { cx: X2 + 10, cy: 0, r: 21, class: 'wir-ring', visibility: 'hidden' });
    sparks = s('g', { class: 'wir-cable' });
    svg.replaceChildren(...posts, ...seats, ...cables, ring, sparks);
  }
  /** @param {Wire} w */
  function move(w) {
    const p = parts.get(w.i);
    p?.plug.setAttribute('transform', `translate(${w.x} ${w.y})`);
    const d = route(w);
    for (const line of p?.lines ?? []) line.setAttribute('d', d);
  }
  /** 놓친 플러그가 제자리로 튕겨 돌아가요 @param {Wire} w */
  function back(w) {
    const { x, y } = w, t0 = performance.now();
    const land = () => { w.x = w.hx; w.y = w.hy; move(w); };
    if (on.still) { land(); return; }
    const step = (/** @type {number} */ now) => {
      if (drag?.w === w || !state.wires.includes(w) || !svg.isConnected || (w.at >= 0 && !state.all)) return;
      const p = Math.min(1, (now - t0) / 360), e = 1 - (1 - p) ** 3;
      w.x = x + (w.hx - x) * e; w.y = y + (w.hy - y) * e;
      move(w);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  /** @param {number} j @param {'ok' | 'bad' | 'hot'} kind */
  function spark(j, kind) {
    if (on.still || !sparks) return;
    sparks.replaceChildren(...Array.from({ length: 12 }, (_, n) => {
      const a = (n / 12) * Math.PI * 2, r = 20 + (n % 3) * 9, x = X2 + 8, y = seatY(j);
      return s('path', { d: `M${x + Math.cos(a) * 9} ${y + Math.sin(a) * 9}L${x + Math.cos(a) * r} ${y + Math.sin(a) * r}`, class: `wir-spark is-${kind}` });
    }));
    sparks.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 420, fill: 'forwards' });
    if (kind === 'bad') node.animate?.([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 260 });
  }

  /** @type {{ w: Wire, id: number, sx: number, sy: number, ox: number, oy: number, lift: number, moved: boolean } | null} */
  let drag = null;
  const spot = (/** @type {PointerEvent} */ e) => {
    const r = svg.getBoundingClientRect();
    return { x: 22 + (e.clientX - r.left) * 316 / (r.width || 1), y: 72 + (e.clientY - r.top) * 380 / (r.height || 1) };
  };
  const near = (/** @type {Wire} */ w) => {
    let best = -1, d = 40;
    state.seats.forEach((_, j) => { const q = Math.hypot(w.x - (X2 - 8), w.y - seatY(j)); if (free(j) && q < d) { d = q; best = j; } });
    return best;
  };
  const aim = (/** @type {number} */ j) => { ring?.setAttribute('visibility', j < 0 ? 'hidden' : 'visible'); if (j >= 0) ring?.setAttribute('cy', String(seatY(j))); };
  const plugAt = (/** @type {Event} */ e) => {
    const g = /** @type {Element | null} */ (e.target)?.closest?.('.wir-plug.is-free');
    return g ? state.wires.find((w) => w.i === Number(g.getAttribute('data-wire'))) : undefined;
  };
  const seatAt = (/** @type {Event} */ e) => {
    const g = /** @type {Element | null} */ (e.target)?.closest?.('.wir-seat[tabindex]');
    return g ? Number(g.getAttribute('data-seat')) : -1;
  };
  svg.addEventListener('pointerdown', (e) => {
    const w = plugAt(e);
    if (!w || drag || e.button > 0) return;
    // 다른 전선을 골라 둔 채로 꽂힌 전선을 누르면(작가 화면) 그 자리와 바꿔요
    if (state.all && state.pick != null && state.pick !== w.i) { e.preventDefault(); on.onDrop(state.pick, w.at); return; }
    e.preventDefault();
    on.onGrab?.();
    const p = spot(e);
    drag = { w, id: e.pointerId, sx: p.x, sy: p.y, ox: w.x, oy: w.y, lift: e.pointerType === 'touch' ? 22 : 0, moved: false };
    parts.get(w.i)?.plug.classList.add('is-held');
  });
  // 휴대폰: 플러그를 잡은 동안 화면 스크롤이 끼어들지 못하게
  svg.addEventListener('touchstart', (e) => { if (plugAt(e)) e.preventDefault(); }, { passive: false });
  const hold = (/** @type {TouchEvent} */ e) => { if (drag) e.preventDefault(); };
  const onMove = (/** @type {PointerEvent} */ e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const p = spot(e), d = drag;
    if (Math.hypot(p.x - d.sx, p.y - d.sy) > 5) d.moved = true;
    if (!d.moved) return;
    d.w.x = Math.max(60, Math.min(316, d.ox + p.x - d.sx));
    d.w.y = Math.max(90, Math.min(438, d.oy + p.y - d.sy - d.lift));
    move(d.w);
    aim(near(d.w));
  };
  const onUp = (/** @type {PointerEvent} */ e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { w, moved } = drag;
    drag = null;
    aim(-1);
    parts.get(w.i)?.plug.classList.remove('is-held');
    if (e.type === 'pointercancel') { back(w); return; }
    if (!moved) { on.onPick(state.pick === w.i ? null : w.i); return; }
    const j = near(w);
    if (j < 0 || j === w.at) back(w); else on.onDrop(w.i, j);
  };
  document.addEventListener('touchmove', hold, { passive: false });
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  svg.addEventListener('click', (e) => {
    e.stopPropagation(); // 판을 눌러도 다음 글로 넘어가지 않게
    const j = seatAt(e);
    if (j >= 0 && state.pick != null) on.onDrop(state.pick, j);
  });
  svg.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const w = plugAt(e), j = seatAt(e);
    if (!w && j < 0) return;
    e.preventDefault();
    e.stopPropagation();
    if (w && state.all && state.pick != null && state.pick !== w.i) { on.onDrop(state.pick, w.at); return; }
    if (w) {
      on.onGrab?.();
      on.onPick(state.pick === w.i ? null : w.i);
      /** @type {SVGElement | null} */ (svg.querySelector(state.pick == null || state.all ? `[data-wire="${w.i}"]` : '.wir-seat[tabindex]'))?.focus();
    } else if (state.pick != null) {
      on.onDrop(state.pick, j);
      /** @type {SVGElement | null} */ (svg.querySelector('.wir-plug.is-free'))?.focus();
    }
  });
  return {
    node, paint, back, spark,
    /** 끌던 것을 놓아요 */
    drop() { const w = drag?.w; drag = null; if (w) { w.x = w.hx; w.y = w.hy; } },
    destroy() {
      drag = null;
      document.removeEventListener('touchmove', hold);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    },
  };
}

/** 모두 꽂힌 전선 @param {number[]} seats @returns {Wire[]} */
export const pluggedWires = (seats) => WIRE_NAMES.map((_, i) => { const at = seats.indexOf(i), y = seatY(at); return { i, at, x: X2, y, hx: X2, hy: y }; });
