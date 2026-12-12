/**
 * 제한 시간 [타이머] 화면: 큰 숫자 + 줄어드는 막대
 * - 실시간(real): 처음 시작한 시각을 game에 저장 → 새로고침·탭 전환·화면 꺼짐에도 실제로 흐른 시간대로 (창을 닫아도 흐름)
 * - 보는 동안만(pause): 화면을 보고 있을 때만 흐름. 흐른 시간을 1초마다 저장 → 새로고침하면 그 자리부터
 * - 직접 시작(manual): [▶ 시작] 단추를 눌러야 흐름 (그 전에는 고를 수 없음)
 * - 경고 시간 이하: 붉게, 마지막 5초: 1초마다 짧은 진동 (깜빡임은 1초에 한 번보다 빠르지 않게)
 * - 독자가 '시간 제한 끄기'를 켰으면 시간이 흐르지 않고 '꺼짐'으로 보임 (원하는 만큼 생각할 수 있게)
 */
import { el } from './dom.js';
import { timerLeft } from '../engine/player.js?v=meteor1';

const clock = (ms) => {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * @param {any} block
 * @param {any} ctx  pausing ctx (timer(), setTimer(), timerOff)
 * @param {{ place: (node: HTMLElement) => void, enable: (on: boolean) => void, onTimeout: () => void }} hooks
 * @returns {{ stop: () => void, running: () => boolean, remaining?: () => number }}
 */
export function mountTimer(block, ctx, { place, enable, onTimeout }) {
  const tm = block.timer;
  const digits = el('strong', { class: 'tm-digits', text: clock(tm.ms) });
  const fill = el('span', { class: 'tm-fill' });
  const label = el('small', { class: 'tm-label', text: ctx.text(tm.name || '남은 시간') });
  const box = el('div', { class: `tm tm-${tm.mode}`, role: 'timer', 'aria-live': 'off', 'aria-label': `제한 시간 ${clock(tm.ms)}` },
    el('div', { class: 'tm-row' }, label, digits),
    el('div', { class: 'tm-bar', 'aria-hidden': 'true' }, fill),
  );
  place(box);

  let tick = 0;
  let stopped = false;
  let lastBuzz = -1;
  const stop = () => {
    stopped = true;
    clearInterval(tick);
  };

  if (ctx.timerOff) {
    box.classList.add('off');
    digits.textContent = '꺼짐';
    box.append(el('small', { class: 'tm-note', text: '읽기 설정에서 시간 제한을 꺼 두었어요. 천천히 골라도 돼요.' }));
    enable(true);
    return { stop, running: () => false };
  }

  const paint = (left) => {
    ctx.matchClock?.(left);
    digits.textContent = clock(left);
    fill.style.setProperty('--p', String(Math.max(0, Math.min(1, left / tm.ms))));
    box.classList.toggle('warn', left <= tm.warn);
    box.classList.toggle('critical', left <= 5000);
    const sec = Math.ceil(left / 1000);
    if (left > 0 && left <= 5000 && sec !== lastBuzz) {
      lastBuzz = sec;
      if (!ctx.reduceMotion) ctx.vibrate?.(30);
    }
  };

  let state = ctx.timer();
  let last = Date.now();
  let unsaved = 0;
  const watching = () => document.visibilityState !== 'hidden' && !document.querySelector('.sheet-backdrop');

  const remaining = () => timerLeft(block, state);
  const run = () => {
    enable(true);
    box.classList.add('running');
    paint(remaining());
    tick = setInterval(() => {
      if (stopped) return;
      if (!box.isConnected) return stop();
      const now = Date.now();
      if (tm.mode === 'pause') {
        const dt = now - last;
        if (watching()) {
          state = { used: (Number(state.used) || 0) + dt };
          unsaved += dt;
          if (unsaved >= 1000) { // 1초마다 저장 (새로고침해도 그 자리부터)
            unsaved = 0;
            ctx.setTimer(state);
          }
          box.classList.remove('paused');
        } else box.classList.add('paused');
      }
      last = now;
      const left = timerLeft(block, state, now);
      paint(left);
      if (left <= 0) {
        stop();
        ctx.setTimer(state);
        box.classList.add('over');
        digits.textContent = '00:00';
        onTimeout();
      }
    }, ctx.matchClock ? 100 : 200);
  };

  const begin = () => {
    state = tm.mode === 'pause' ? { used: 0 } : { at: Date.now() };
    last = Date.now();
    ctx.setTimer(state);
    run();
  };

  if (state) {
    // 새로고침·이어 읽기: 이미 흐른 시간부터 (실시간이면 닫혀 있던 동안도 흐름)
    const left = timerLeft(block, state);
    paint(left);
    if (left <= 0) {
      enable(false);
      box.classList.add('over');
      setTimeout(() => { if (!stopped && box.isConnected) onTimeout(); }, ctx.reduceMotion ? 100 : 700);
      return { stop, running: () => false };
    }
    run();
  } else if (tm.start === 'manual') {
    enable(false);
    const go = el('button', { class: 'btn primary tm-start', type: 'button', text: `▶ 시작 (${clock(tm.ms)})` });
    go.addEventListener('click', () => {
      go.remove();
      begin();
    });
    box.append(go);
  } else begin();

  return { stop, remaining, running: () => !stopped && tick !== 0 };
}
