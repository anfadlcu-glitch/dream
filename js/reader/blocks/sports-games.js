// 스포츠 미니게임: 제한 시간은 준비를 누른 뒤 시작하고, 페이지가 숨으면 멈춥니다.
import { el } from '../dom.js';
import { fxGlyph } from '../../engine/effect-options.js';

const SVG = 'http://www.w3.org/2000/svg';

function ballArt() {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 80 80');
  svg.setAttribute('aria-hidden', 'true');
  for (const [tag, values] of [
    ['circle', { cx: 40, cy: 40, r: 35 }],
    ['path', { d: 'M39 40C28 31 25 19 30 7M39 40C53 36 67 40 73 50M39 40C35 54 24 64 14 63M44 37C36 28 34 16 39 5M40 45C53 42 65 46 71 55M35 39C29 51 19 57 8 56' }],
  ]) {
    const part = document.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(values)) part.setAttribute(name, String(value));
    svg.append(part);
  }
  return svg;
}

function branchText(block, option, ctx) {
  const text = (option === 0 ? block.success : block.fail)?.text;
  return text ? el('p', { class: 'sg-result', text: ctx.text(text) }) : null;
}

function replay(lead, block, ctx) {
  ctx.append(el('section', { class: 'sg-card sg-replay', 'aria-label': lead },
    el('p', { class: 'sg-kicker', text: lead }),
    el('p', { class: 'sg-result-mark', text: ctx.chosen === 0 ? '성공' : '시간 초과' }),
    branchText(block, ctx.chosen, ctx)));
  return 2;
}

function controller(card, block, ctx) {
  let active = false;
  let done = false;
  let disposed = false;
  let delay = 0;
  let cancelClock = null;
  const release = ctx.onDispose?.(() => {
    disposed = true;
    cancelClock?.();
    clearTimeout(delay);
  });
  return {
    activate() { if (done || disposed || active) return false; active = true; return true; },
    active: () => active && !disposed && !cancelClock?.expired?.(),
    clock(stop) { cancelClock = stop; },
    finish(option, ms = 0) {
      if (!active || done || disposed) return;
      active = false;
      done = true;
      cancelClock?.();
      for (const button of card.querySelectorAll('button')) button.disabled = true;
      const commit = () => {
        if (disposed || !card.isConnected) return;
        const text = branchText(block, option, ctx);
        if (text) card.append(text);
        release?.();
        ctx.onChoose(option);
      };
      if (ms) delay = setTimeout(commit, ms);
      else commit();
    },
  };
}

function runClock(ms, card, tick, timeout) {
  let remaining = ms;
  let start = null;
  let id = 0;
  let stopped = false;
  function paint() {
    if (stopped || !card.isConnected || start === null) return;
    const left = remaining - (performance.now() - start);
    tick(Math.max(0, left));
    if (left <= 0) timeout();
    else id = setTimeout(paint, Math.min(75, left));
  }
  function sync() {
    if (stopped) return;
    clearTimeout(id);
    if (document.hidden) {
      if (start !== null) remaining -= performance.now() - start;
      start = null;
      card.classList.add('sg-paused');
    } else {
      if (start === null) start = performance.now();
      card.classList.remove('sg-paused');
      paint();
    }
  }
  document.addEventListener('visibilitychange', sync);
  sync();
  const stop = () => {
    stopped = true;
    clearTimeout(id);
    document.removeEventListener('visibilitychange', sync);
  };
  stop.expired = () => remaining - (start === null ? 0 : performance.now() - start) <= 0;
  return stop;
}

function secondsValue(timer, left) {
  const value = `${Math.ceil(left / 1000)}초`;
  if (timer.textContent !== value) timer.textContent = value;
}

export function drawBench(block, ctx) {
  if (ctx.instant) return replay('작전 타임', block, ctx);
  const items = Array.isArray(block.items) && block.items.length ? block.items : ['수건', '물병', '얼음팩'];
  const moving = block.mode === 'moving' && !ctx.reduceMotion && !ctx.noTimer && !ctx.timerOff;
  const limited = !ctx.noTimer && !ctx.timerOff && !ctx.reduceMotion;
  const duration = (Number(block.time) || 15) * 1000;
  const instructions = moving ? '움직이는 물품을 모두 챙기세요.' : `이 순서로 챙기세요: ${items.map((item) => ctx.text(item)).join(' → ')}`;
  const timer = el('span', { class: 'sg-timer', role: 'timer', text: limited ? `${Math.ceil(duration / 1000)}초` : '시간 제한 없음' });
  const status = el('p', { class: 'sg-status', role: 'status', text: `0 / ${items.length}개` });
  const start = el('button', { class: 'btn sg-start', type: 'button', text: '물품 챙기기 시작' });
  const court = el('div', { class: 'sg-bench-items', hidden: true });
  const card = el('section', { class: 'sg-card sg-bench', 'aria-label': '작전 타임 물품 챙기기' },
    el('div', { class: 'sg-head' }, el('p', { class: 'sg-kicker', text: '작전 타임' }), timer),
    block.prompt ? el('p', { class: 'sg-prompt', text: ctx.text(block.prompt) }) : null,
    el('p', { class: 'sg-prompt', text: instructions }), start, court, status);
  const game = controller(card, block, ctx);
  const collected = new Set();
  const targets = items.map((item, index) => {
    const name = ctx.text(item);
    const button = el('button', { class: 'sg-bench-item', type: 'button', text: name,
      vars: { '--sg-item-delay': `${-(index % 4) * 0.32}s` } });
    button.addEventListener('click', () => {
      if (!game.active() || collected.has(index)) return;
      if (!moving && index !== collected.size) {
        status.textContent = `다음은 ${ctx.text(items[collected.size])}이에요.`;
        return;
      }
      collected.add(index);
      button.disabled = true;
      status.textContent = `${collected.size} / ${items.length}개 · ${name} 준비 완료`;
      if (collected.size === items.length) {
        card.classList.remove('sg-moving');
        game.finish(0);
      } else if (document.activeElement === button || document.activeElement === document.body) {
        targets.find((target) => !target.disabled)?.focus({ preventScroll: true });
      }
    });
    court.append(button);
    return button;
  });
  start.addEventListener('click', () => {
    if (!game.activate()) return;
    start.hidden = true;
    court.hidden = false;
    if (moving) card.classList.add('sg-moving');
    targets[0]?.focus({ preventScroll: true });
    ctx.scroll?.();
    if (limited) game.clock(runClock(duration, card, (left) => secondsValue(timer, left), () => {
      status.textContent = '작전 타임이 끝났어요.';
      card.classList.remove('sg-moving');
      game.finish(1);
    }));
  });
  ctx.append(card);
  return 2;
}

export function drawCatchball(block, ctx) {
  if (ctx.instant) return replay('공 잡기', block, ctx);
  const limited = !ctx.noTimer && !ctx.timerOff && !ctx.reduceMotion;
  const duration = Number(block.durationMs) || 2200;
  const start = el('button', { class: 'btn sg-start', type: 'button', text: '공 받을 준비' });
  const emoji = fxGlyph(block.ball); // 작가가 고른 공 모양 (없으면 배구공 그림)
  const ball = el('button', { class: 'sg-ball', type: 'button', 'aria-label': '공 잡기' },
    emoji ? el('span', { class: 'sg-emoji', text: emoji, 'aria-hidden': 'true' }) : ballArt());
  const field = el('div', { class: 'sg-field', hidden: true }, ball);
  const status = el('p', { class: 'sg-status', role: 'status', text: limited ? '준비를 누르면 시작돼요.' : '시간 제한 없이 공을 잡을 수 있어요.' });
  const card = el('section', { class: 'sg-card sg-catch', 'aria-label': '날아오는 공 잡기', vars: { '--sg-flight': `${duration}ms` } },
    el('p', { class: 'sg-kicker', text: '공 잡기' }),
    el('p', { class: 'sg-prompt', text: ctx.text(block.prompt || '정면으로 오는 공을 누르세요.') }),
    start, field, status);
  const game = controller(card, block, ctx);
  ball.addEventListener('click', () => {
    if (!game.active()) return;
    card.classList.remove('sg-flying');
    status.textContent = '공을 잡았어요.';
    game.finish(0);
  });
  start.addEventListener('click', () => {
    if (!game.activate()) return;
    start.hidden = true;
    field.hidden = false;
    status.textContent = '가운데 공을 눌러 잡으세요.';
    ball.focus({ preventScroll: true });
    ctx.scroll?.();
    if (!limited) return;
    card.classList.add('sg-flying');
    game.clock(runClock(duration, card, () => {}, () => {
      card.classList.remove('sg-flying');
      const impact = ctx.stage ?? card;
      impact.classList.add(ctx.stage ? 'sg-collision' : 'sg-missed');
      const impactClass = ctx.stage ? 'sg-collision' : 'sg-missed';
      const remove = () => impact.classList.remove(impactClass);
      const cleanup = ctx.onDispose?.(remove);
      setTimeout(() => { remove(); cleanup?.(); }, 180);
      status.textContent = '공을 놓쳤어요.';
      game.finish(1, 180);
    }));
  });
  ctx.append(card);
  return 2;
}
