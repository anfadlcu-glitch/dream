// Timing (formerly '리시브') and cheering blocks. The ball can be any emoji the writer picks.
// Volleyball timing/cheering blocks. Replayed results are static and never restart effects.
import { el } from '../dom.js';
import { fxGlyph } from '../../engine/effect-options.js?v=fxs2';

const GRADING_EPSILON = 1e-9;
const APPROACH_RATE = 1.5;
const APPROACH_JOIN = 0.7;
const START_SCALE = 0.2;
const FLIGHT_END = 1 + 0.35 / APPROACH_RATE;
const BALL_SRC = new URL('../../../assets/illustrations/receive-volleyball.svg', import.meta.url).href;

export function receiveScale(elapsed, speedMs) {
  const progress = Math.max(0, elapsed) / speedMs;
  // Ease in while distant, then preserve the existing ±15/35% timing windows.
  if (progress < APPROACH_JOIN) return START_SCALE + 0.35 * (progress / APPROACH_JOIN) ** 3;
  return 1 + APPROACH_RATE * (progress - 1);
}

export function gradeReceive(scale) {
  const error = Math.abs(scale - 1);
  if (error <= 0.15 + GRADING_EPSILON) return 0;
  if (error <= 0.35 + GRADING_EPSILON) return 1;
  return 2;
}

const RECEIVE_LABELS = ['PERFECT', 'GOOD', 'MISS'];
const CHEER_LABELS = ['함성 완성', '시간 종료'];

function response(block, keys, option, ctx) {
  const text = block[keys[option]]?.text;
  return text ? el('p', { class: 'sr-response', text: ctx.text(text) }) : null;
}

function replay(block, ctx, title, keys, labels) {
  ctx.append(el('section', { class: 'sr-card sr-replay', 'aria-label': title },
    el('p', { class: 'sr-eyebrow', text: title }),
    el('p', { class: 'sr-verdict', text: labels[ctx.chosen] ?? '' }),
    response(block, keys, ctx.chosen, ctx)));
  return labels.length;
}

/** Monotonic active clock. Hidden tabs don't burn reaction time. */
function activeClock(frame) {
  let accumulated = 0;
  let startedAt = document.hidden ? null : performance.now();
  let ticket = 0;
  let stopped = false;
  const elapsed = () => accumulated + (startedAt === null ? 0 : Math.max(0, performance.now() - startedAt));
  function draw() {
    if (stopped || startedAt === null) return;
    frame(elapsed());
    if (!stopped) ticket = requestAnimationFrame(draw);
  }
  function sync() {
    cancelAnimationFrame(ticket);
    if (document.hidden) {
      accumulated = elapsed();
      startedAt = null;
    } else if (!stopped) {
      startedAt = performance.now();
      ticket = requestAnimationFrame(draw);
    }
  }
  document.addEventListener('visibilitychange', sync);
  if (startedAt !== null) ticket = requestAnimationFrame(draw);
  return {
    elapsed,
    stop() {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(ticket);
      document.removeEventListener('visibilitychange', sync);
    },
  };
}

function settle(card, block, ctx, keys, labels, status, cleanup) {
  let done = false;
  let delay = 0;
  const clearImpact = () => ctx.stage?.classList.remove('sr-collision');
  const unregister = ctx.onDispose?.(() => {
    done = true;
    cleanup();
    clearTimeout(delay);
    clearImpact();
  });
  return {
    isDone: () => done,
    finish(option, { pause = 0, miss = false } = {}) {
      if (done) return;
      done = true;
      cleanup();
      status.textContent = labels[option];
      status.classList.add('sr-verdict');
      for (const button of card.querySelectorAll('button')) button.disabled = true;
      if (miss) (ctx.stage ?? card).classList.add(ctx.stage ? 'sr-collision' : 'sr-shake');
      const commit = () => {
        clearImpact();
        if (!card.isConnected) return;
        const copy = response(block, keys, option, ctx);
        if (copy) card.append(copy);
        unregister?.();
        ctx.onChoose(option);
      };
      if (pause) delay = setTimeout(commit, pause);
      else commit();
    },
  };
}

export function drawReceive(block, ctx) {
  const keys = ['perfect', 'good', 'miss'];
  if (ctx.instant) return replay(block, ctx, '타이밍 맞추기', keys, RECEIVE_LABELS);
  const speed = Number(block.speedMs) > 0 ? Number(block.speedMs) : 1800;
  const limit = speed * FLIGHT_END;
  const untimed = ctx.reduceMotion || ctx.noTimer || ctx.timerOff;
  const start = el('button', { class: 'btn sr-start', type: 'button', text: '준비' });
  const inner = el('span', { class: 'sr-inner', 'aria-hidden': 'true' });
  const emoji = fxGlyph(block.ball);
  const ball = emoji
    ? el('span', { class: 'sr-ball sr-emoji', text: emoji, 'aria-hidden': 'true' })
    : el('img', { class: 'sr-ball', src: BALL_SRC, alt: '', draggable: 'false', 'aria-hidden': 'true' });
  const field = el('button', { class: 'sr-target', type: 'button', 'aria-label': '지금 누르기', hidden: true }, ball, inner);
  const status = el('p', { class: 'sr-status', role: 'status', text: untimed ? '시간 제한 없어요. 준비한 뒤 가운데를 누르세요.' : '다가오는 모양이 원 크기와 딱 맞을 때 누르세요.' });
  const card = el('section', { class: 'sr-card sr-receive', 'aria-label': '타이밍 맞추기' },
    el('p', { class: 'sr-eyebrow', text: '타이밍 맞추기' }),
    el('p', { class: 'sr-prompt', text: ctx.text(block.prompt || '타이밍에 맞춰 눌러 보세요.') }),
    start, field, status);
  let clock = null;
  const game = settle(card, block, ctx, keys, RECEIVE_LABELS, status, () => clock?.stop());
  function finish(option) {
    if (game.isDone()) return;
    if (option === 0) ctx.thrillerSound?.('receive-snap');
    field.classList.add('sr-judged');
    game.finish(option, { pause: ctx.reduceMotion ? 0 : option === 2 ? 210 : 330, miss: option === 2 && !ctx.reduceMotion });
  }
  start.addEventListener('click', () => {
    if (game.isDone() || start.hidden) return;
    start.hidden = true;
    field.hidden = false;
    ball.style.setProperty('--sr-scale', String(untimed ? 1 : START_SCALE));
    field.focus({ preventScroll: true });
    ctx.scroll?.();
    if (!untimed) clock = activeClock((elapsed) => {
      if (elapsed >= limit) finish(2);
      else ball.style.setProperty('--sr-scale', String(receiveScale(elapsed, speed)));
    });
  });
  field.addEventListener('click', () => {
    if (game.isDone() || field.hidden || document.hidden) return;
    const elapsed = clock?.elapsed() ?? speed;
    if (elapsed > limit + GRADING_EPSILON) return finish(2);
    finish(gradeReceive(receiveScale(elapsed, speed)));
  });
  ctx.append(card);
  return 3;
}

export function drawCheer(block, ctx) {
  const keys = ['success', 'fail'];
  if (ctx.instant) return replay(block, ctx, '응원', keys, CHEER_LABELS);
  const untimed = ctx.reduceMotion || ctx.noTimer || ctx.timerOff;
  const duration = (Number(block.seconds) || 6) * 1000;
  const target = Math.max(1, Number(block.targetTaps) || 15);
  const button = el('button', { class: 'btn sr-cheer-button', type: 'button', text: '응원하기' });
  const bar = el('div', { class: 'sr-meter', role: 'progressbar', 'aria-label': '함성', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': '0' }, el('span'));
  const value = el('span', { class: 'sr-value', text: '0%' });
  const time = el('span', { class: 'sr-time', role: 'timer', text: untimed ? '시간 제한 없음' : `${Math.ceil(duration / 1000)}초` });
  const status = el('p', { class: 'sr-status', role: 'status', text: untimed ? '한 번 누르면 함께 응원해요.' : `빠르게 ${target}번 누르면 함성이 가득 차요. 쉬면 조금씩 줄어요.` });
  const card = el('section', { class: 'sr-card sr-cheer', 'aria-label': '응원 함성 게이지' },
    el('p', { class: 'sr-eyebrow', text: '응원' }), el('p', { class: 'sr-prompt', text: ctx.text(block.prompt || '함성을 모아요.') }),
    el('div', { class: 'sr-cheer-head' }, value, time), bar, button, status);
  let clock = null;
  let crowd = null;
  let charge = 0;
  let lastPress = 0;
  const hushWhenHidden = () => { if (document.hidden) crowd?.setLevel(0); };
  const game = settle(card, block, ctx, keys, CHEER_LABELS, status, () => {
    clock?.stop();
    crowd?.stop();
    document.removeEventListener('visibilitychange', hushWhenHidden);
  });
  // 420ms grace makes the author's tap count achievable at a regular rhythm.
  function held(at) {
    return Math.max(0, charge - Math.max(0, at - lastPress - 420) * 0.00055);
  }
  function paint(at) {
    const ratio = Math.min(1, held(at) / target);
    const percent = String(Math.round(ratio * 100));
    const left = `${Math.ceil(Math.max(0, duration - at) / 1000)}초`;
    bar.style.setProperty('--sr-fill', `${ratio * 100}%`);
    if (bar.getAttribute('aria-valuenow') !== percent) {
      bar.setAttribute('aria-valuenow', percent);
      value.textContent = `${percent}%`;
    }
    if (!untimed && time.textContent !== left) time.textContent = left;
    crowd?.setLevel(ratio);
  }
  button.addEventListener('click', () => {
    if (game.isDone() || document.hidden) return;
    if (!clock && !untimed) {
      crowd = ctx.startCheerCrowd?.() ?? null;
      document.addEventListener('visibilitychange', hushWhenHidden);
      clock = activeClock((at) => {
        paint(at);
        if (at >= duration) game.finish(1);
      });
    }
    const at = clock?.elapsed() ?? 0;
    if (at >= duration) return game.finish(1);
    charge = untimed ? target : Math.min(target, held(at) + 1);
    lastPress = at;
    paint(at);
    if (charge >= target) game.finish(0, { pause: ctx.reduceMotion ? 0 : 190 });
  });
  ctx.append(card);
  return 2;
}
