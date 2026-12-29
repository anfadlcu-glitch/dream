// @ts-check
/**
 * [전선 끼우기: 배전함 | 어려움] 빠진 전선을 끌어 맞는 자리에 끼워요.
 * 실패했을 때: 작가가 실패 반응이나 이동을 정했으면 그쪽으로, 아니면 다시 하기 / 넘어가기.
 */
import { el } from '../dom.js';
import { WIRE_LOOKS, autoClues, normalizeWires, randomSeats, shuffled } from '../../engine/wires.js?v=stg19';
import { wireBoard, pluggedWires, seatX, seatY } from '../wire-board.js?v=stg19';

const SPOTS = /** @type {[number, number][]} */ ([[92, 428], [176, 428], [262, 428], [134, 382], [222, 382]]);
const TIDY = /** @type {[number, number][]} */ ([[200, 418], [130, 428], [216, 376], [104, 382], [262, 428]]);

/** 쪽지 종이 @param {(string | Node)[]} items */
export const wireNote = (items) => el('ul', { class: 'wir-note', 'aria-label': '쪽지' }, ...items.map((c) => el('li', {}, c)));

/** @param {any} raw @param {any} ctx */
export function drawWires(raw, ctx) {
  const block = normalizeWires({ ...raw });
  const hard = block.level === 'hard', dull = block.level !== 'easy';
  const prompt = ctx.text(block.prompt ?? ''), title = ctx.text(block.title || WIRE_LOOKS[/** @type {keyof typeof WIRE_LOOKS} */ (block.look)]);
  const hasFail = Boolean(raw.fail?.text || raw.fail?.goto || raw.fail?.effects?.length);
  const plate = el('p', { class: 'wir-plate', text: title });
  const say = el('p', { class: 'wir-say', role: 'status' });
  const stat = el('div', { class: 'wir-stat' });
  const paper = el('div');
  const acts = el('div', { class: 'wir-acts' });
  /** @type {number[]} */ let seats = block.seats ?? randomSeats();
  /** @type {import('../wire-board.js?v=stg19').Wire[]} */ let wires = [];
  /** @type {number | null} */ let pick = null;
  let tries = 0, left = 0, timer = 0, wait = 0, settle = 0;
  /** @type {'play' | 'lost' | 'done'} */ let phase = 'play';
  const board = wireBoard(block.look, plate, {
    still: Boolean(ctx.reduceMotion || ctx.instant),
    onGrab: clock,
    onPick: (i) => { if (phase !== 'play') return; pick = i; say.textContent = i === null ? '' : '이제 끼울 자리를 누르세요.'; paint(); },
    onDrop: put,
  });
  const card = el('section', { class: 'b-wires', 'aria-label': `전선 끼우기: ${title}` },
    prompt ? el('p', { class: 'wir-prompt', text: prompt }) : null, paper, stat, board.node, say, acts);
  ctx.append(card);
  ctx.onDispose?.(() => { clearInterval(timer); clearTimeout(wait); clearTimeout(settle); board.destroy(); });

  const loose = () => wires.filter((w) => w.at < 0).length;
  /** @param {string} [badge] */
  function paint(badge) {
    board.paint({ wires, seats, numbers: hard, dull, pick, lit: phase === 'done', lost: phase === 'lost', lamps: [block.missing - loose(), block.missing], badge });
  }
  const showStat = () => stat.replaceChildren(...[block.tries ? `기회 ${tries}번` : '', block.seconds ? `${left}초` : ''].filter(Boolean).map((text) => el('span', { text })));
  const outcome = (/** @type {'success' | 'fail'} */ key) => {
    const text = ctx.text(raw[key]?.text ?? '');
    if (text) card.append(el('p', { class: 'wir-outcome', text }));
  };

  // 이미 지나온 블록: 끝난 모습만
  if (ctx.instant) {
    const won = ctx.chosen === 0;
    wires = pluggedWires(seats);
    phase = won ? 'done' : 'lost';
    paint(won ? '연결 성공' : '연결 실패');
    if (ctx.chosen !== undefined) outcome(won ? 'success' : 'fail');
    return 1;
  }

  function clock() {
    if (!block.seconds || timer || phase !== 'play') return;
    timer = window.setInterval(() => { left--; showStat(); if (left <= 0) lose('시간이 다 됐어요. 퓨즈가 나갔어요.'); }, 1000);
  }
  const stopClock = () => { clearInterval(timer); timer = 0; };
  function start() {
    stopClock();
    phase = 'play';
    pick = null;
    tries = block.tries;
    left = block.seconds;
    seats = block.seats ?? randomSeats();
    const out = shuffled([0, 1, 2, 3, 4]).slice(0, block.missing), spots = dull ? shuffled(SPOTS) : TIDY, bends = shuffled([0, 1, 2, 3, 4]);
    wires = pluggedWires(seats).map((w) => {
      const k = out.indexOf(w.i);
      if (k < 0) return w;
      const [x, y] = spots[k];
      return { i: w.i, at: -1, x, y, hx: x, hy: y, ...(dull ? { bend: /** @type {[number, number]} */ ([130 + (bends[k] * 37) % 130, 170 + bends[k] * 42]) } : {}) };
    });
    paper.replaceChildren(...(hard ? [wireNote((block.clues ?? autoClues(seats)).map((/** @type {string} */ c) => ctx.text(c)))] : []));
    acts.replaceChildren();
    say.textContent = hard ? '선을 따라가 표식을 찾고, 쪽지를 보고 끼우세요.' : dull ? '선을 왼쪽 끝까지 따라가 표식을 알아내세요.' : '빠진 전선을 같은 표식에 끼우세요.';
    showStat();
    paint();
  }
  /** @param {number} i @param {number} j */
  function put(i, j) {
    const w = wires[i];
    if (phase !== 'play' || !w || w.at >= 0) return;
    pick = null;
    if (seats[j] !== i) {
      ctx.vibrate?.([40, 40, 40]);
      if (block.tries) { tries--; showStat(); if (tries < 1) { lose('기회를 다 썼어요. 퓨즈가 나갔어요.'); return; } }
      say.textContent = seats[j] < 0 ? '여긴 고장 난 자리예요.' : '여기가 아니에요. 다시 살펴보세요.';
      paint();
      board.spark(j, 'bad');
      board.back(w);
      return;
    }
    Object.assign(w, { at: j, x: seatX, y: seatY(j) });
    ctx.vibrate?.(20);
    if (loose()) { say.textContent = `찰칵! ${loose()}개 남았어요.`; paint(); board.spark(j, 'ok'); return; }
    stopClock();
    phase = 'done';
    say.textContent = '';
    paint('연결 성공');
    board.spark(j, 'hot');
    wait = window.setTimeout(() => { outcome('success'); ctx.onChoose(0); }, ctx.reduceMotion ? 300 : 1100);
  }
  /** @param {string} text */
  function lose(text) {
    stopClock();
    board.drop();
    phase = 'lost';
    pick = null;
    for (const w of wires) if (w.at < 0) { w.x = w.hx; w.y = w.hy; }
    ctx.vibrate?.([80, 40, 120]);
    say.textContent = text;
    paint('연결 실패');
    if (hasFail) { wait = window.setTimeout(() => { outcome('fail'); ctx.onChoose(1); }, 1300); return; }
    const button = (/** @type {string} */ label, /** @type {() => void} */ run, cls = 'btn') => el('button', { type: 'button', class: cls, text: label, onclick: (/** @type {Event} */ e) => { e.stopPropagation(); run(); } });
    acts.replaceChildren(button('다시 해 보기', start), button('그냥 넘어가기', () => {
      if (phase !== 'lost') return;
      phase = 'done';
      acts.replaceChildren();
      say.textContent = '';
      wires = pluggedWires(seats);
      paint('연결 성공');
      outcome('success');
      ctx.onChoose(0);
    }, 'btn ghost'));
    acts.scrollIntoView?.({ block: 'nearest', behavior: ctx.reduceMotion ? 'auto' : 'smooth' });
  }
  start();
  // 플러그가 화면 맨 아래 손잡이에 걸치지 않게, 판이 다 보이는 자리로 한 번 올려요
  settle = window.setTimeout(() => {
    const r = card.getBoundingClientRect();
    if (phase !== 'play' || !r.height || r.bottom <= window.innerHeight || r.top > window.innerHeight) return;
    card.scrollIntoView({ block: r.height < window.innerHeight - 70 ? 'end' : 'start', behavior: ctx.reduceMotion ? 'auto' : 'smooth' });
  }, 500);
  return 1;
}
