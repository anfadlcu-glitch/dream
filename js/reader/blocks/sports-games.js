// 스포츠 미니게임: 제한 시간은 준비를 누른 뒤 시작하고, 페이지가 숨으면 멈춥니다.
import { el } from '../dom.js';
import { fxGlyph } from '../../engine/effect-options.js?v=fxs2';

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

const BENCH_ART = Object.freeze({
  '수건': ['towel', '매니저, 수건 좀!'],
  '물병': ['bottle', '매니저, 물 좀!'],
  '얼음팩': ['ice', '매니저, 얼음팩 좀!'],
});

export function drawBench(block, ctx) {
  if (ctx.instant) return replay('작전 타임', block, ctx);
  const items = Array.isArray(block.items) && block.items.length ? block.items : ['수건', '물병', '얼음팩'];
  const names = items.map((item) => ctx.text(item));
  const moving = block.mode === 'moving' && !ctx.reduceMotion && !ctx.noTimer && !ctx.timerOff;
  const limited = !ctx.noTimer && !ctx.timerOff && !ctx.reduceMotion;
  const duration = (Number(block.time) || 15) * 1000;
  const timer = el('span', { class: 'sg-timer sg-bench-clock', role: 'timer', text: limited ? `${Math.ceil(duration / 1000)}초` : '시간 제한 없음' });
  timer.classList.toggle('sg-bench-clock-ring', limited);
  const call = el('p', { class: 'sg-bench-call', text: moving ? '벤치 위 물건을 모두 챙겨요.' : '선수가 부르면 벤치 위 물건을 눌러 건네요.' });
  const status = el('p', { class: 'sg-status sg-bench-live', role: 'status' });
  const start = el('button', { class: 'btn sg-start', type: 'button', text: '보급 시작' });
  const court = el('div', { class: 'sg-bench-court', 'aria-label': '코트 옆 벤치' });
  const checklist = el('ol', { class: 'sg-bench-checklist', 'aria-label': '보급 현황', hidden: true });
  const card = el('section', { class: 'sg-card sg-bench', 'aria-label': '작전타임 보급' },
    el('div', { class: 'sg-head' },
      el('div', {}, el('p', { class: 'sg-kicker', text: '경기·로맨스' }),
        el('h3', { class: 'sg-bench-title', text: '작전타임 보급' })), timer),
    block.prompt ? el('p', { class: 'sg-prompt', text: ctx.text(block.prompt) }) : null,
    call, court, start, checklist, status);
  const game = controller(card, block, ctx);
  const collected = new Set();
  const markers = [];
  function sync() {
    const next = collected.size;
    targets.forEach((target, i) => {
      const current = !moving && i === next && !collected.has(i);
      target.classList.toggle('sg-bench-current', current);
      markers[i].row.classList.toggle('sg-bench-current', current);
      markers[i].sub.textContent = collected.has(i) ? '건넸어요' : current ? '지금 건넬 물건' : moving ? '아직 벤치에' : '다음';
    });
    if (!moving && next < items.length) call.textContent = `“${(Object.hasOwn(BENCH_ART, items[next]) && BENCH_ART[items[next]][1]) || `매니저, ${names[next]} 좀!`}”`;
  }
  let lane;
  const targets = items.map((item, index) => {
    const name = names[index];
    const art = Object.hasOwn(BENCH_ART, item) ? BENCH_ART[item][0] : 'kit';
    if (index % 3 === 0) {
      lane = el('div', { class: 'sg-bench-items', vars: { '--sg-lane-size': Math.min(3, items.length - index) } });
      court.append(lane);
    }
    const itemArt = el('img', { class: `sg-bench-art sg-bench-art-${art}`, src: new URL(`../../../assets/bench/${art}.svg`, import.meta.url).href, alt: '', draggable: 'false' });
    const button = el('button', { class: 'sg-bench-item', type: 'button', disabled: true, 'aria-label': `${name} 건네기`,
      vars: { '--sg-item-delay': `${-(index % 3) * 0.59}s` } },
      el('span', { class: 'sg-bench-prop' }, itemArt),
      el('span', { class: 'sg-bench-name', text: name }));
    const sub = el('small');
    const row = el('li', {},
      el('span', { class: 'sg-bench-number', 'aria-hidden': 'true', text: String(index + 1).padStart(2, '0') }),
      el('span', { class: 'sg-bench-entry' }, el('strong', { text: name }), sub));
    checklist.append(row);
    markers.push({ row, sub });
    button.addEventListener('click', () => {
      if (!game.active() || collected.has(index)) return;
      if (!moving && index !== collected.size) {
        status.textContent = `지금은 ${names[collected.size]} 차례예요.`;
        return;
      }
      const hadFocus = document.activeElement === button;
      collected.add(index);
      button.disabled = true;
      button.classList.add('sg-bench-handed');
      status.textContent = `${name} 건네기 완료 · ${collected.size}/${items.length}`;
      sync();
      if (collected.size === items.length) {
        call.textContent = '필요한 물건을 다 건넸어요.';
        card.classList.remove('sg-moving');
        game.finish(0, ctx.reduceMotion || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 240);
      } else if (hadFocus) {
        targets.find((target) => !target.disabled)?.focus({ preventScroll: true });
      }
    });
    lane.append(button);
    return button;
  });
  start.addEventListener('click', () => {
    if (!game.activate()) return;
    start.hidden = true;
    checklist.hidden = false;
    card.classList.add('sg-bench-playing');
    for (const target of targets) target.disabled = false;
    if (moving) card.classList.add('sg-moving');
    sync();
    status.textContent = limited ? '보급을 시작했어요.' : '시간 제한 없이 건넬 수 있어요.';
    targets[0]?.focus({ preventScroll: true });
    ctx.scroll?.();
    if (limited) game.clock(runClock(duration, card, (left) => {
      secondsValue(timer, left);
      timer.style.setProperty('--sg-clock', `${left / duration * 100}%`);
      timer.classList.toggle('sg-bench-urgent', left <= 5000);
    }, () => {
      status.textContent = call.textContent = '작전타임이 끝났어요.';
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
