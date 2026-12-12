// 선택지: 버튼 목록. 조건(if)이 안 맞는 선택지는 아예 보이지 않음
import { el } from '../dom.js';
import { visibleOptions, timeoutOption, silenceIndex, timerIndex } from '../../engine/player.js?v=meteor1';
import { mountTimer } from '../timer.js?v=meteor1';
import { CHOICE_STYLES } from '../../engine/story.js?v=meteor1';
import { openCallCard } from './call.js?v=meteor1';

/** @returns {number} 보이는 선택지 수 (0이면 막다른 길) */
export function drawChoice(block, ctx) {
  const style = CHOICE_STYLES.includes(block.style) ? block.style : 'list';
  const wrap = el('div', { class: `b-choice c-style-${style}`, role: 'group', 'aria-label': '선택지' });
  // 조건(if)이 붙은 선택지 = 특별 선택지: 흰 바탕 + 오른쪽 작은 보라 열쇠
  const label = (option) => [
    option.icon ? el('span', { class: 'c-icon', 'aria-hidden': 'true', text: ctx.text(option.icon) }) : null,
    el('span', { class: 'c-label', text: ctx.text(option.text ?? '') }),
    option.if ? el('span', { class: 'c-key', role: 'img', 'aria-label': '특별 선택지' }) : null,
  ];
  const special = (option) => (option?.if ? ' special' : '');
  if (block.prompt) wrap.append(el('p', { class: 'c-prompt', text: ctx.text(block.prompt) }));
  // 통화 중 선택지: 열린 통화 화면 안에 (질문하거나 대답하는 느낌)
  const card = style === 'call' ? openCallCard(ctx) : null;
  const put = (node) => {
    if (!card) return ctx.append(node);
    card.append(node);
    ctx.scroll();
  };

  const silent = silenceIndex(block);
  // 불러오기로 다시 그릴 때: 고른 선택지만 표시
  if (ctx.chosen !== undefined) {
    if (block.timer && ctx.chosen === timerIndex(block)) {
      wrap.append(el('p', { class: 'c-timeout-done', text: '— 시간이 다 됐다 —' }));
      put(wrap);
      return 1;
    }
    if (ctx.chosen === silent && silent >= 0) {
      wrap.append(el('p', { class: 'c-silent-done', text: '— 아무 말도 하지 않았다 —' }));
      put(wrap);
      return 1;
    }
    const option = block.options?.[ctx.chosen];
    wrap.append(el('button', { class: `c-option chosen${special(option)}`, type: 'button', disabled: true }, label(option ?? {})));
    put(wrap);
    return 1;
  }

  const options = visibleOptions(block, ctx.vars);
  const buttons = new Map();
  let linkedTimer;
  for (const { option, index } of options) {
    const before = ctx.wasPicked?.(index);
    const button = el('button', { class: `c-option${special(option)}${before ? ' picked-before' : ''}`, type: 'button' }, label(option),
      before ? el('small', { class: 'c-before', text: '✓ 전에 골랐어요' }) : null);
    buttons.set(index, button);
    button.addEventListener('click', () => {
      const left = ctx.matchClock && linkedTimer?.running() ? linkedTimer.remaining() : undefined;
      if (left === 0) return; // the existing timeout branch owns zero
      if (linkedTimer) linkedTimer.stop();
      for (const b of wrap.querySelectorAll('button')) {
        b.disabled = true;
        if (b !== button) b.classList.add('not-chosen');
      }
      button.classList.add('chosen');
      ctx.onChoose(index, { matchClockMs: left });
    });
    wrap.append(button);
  }
  if (block.timer) {
    // 제한 시간: 숫자·막대가 줄고, 다 되면 '시간 초과'를 고른 것
    const index = timerIndex(block);
    const timer = mountTimer(block, ctx, {
      place: (node) => {
        const first = wrap.querySelector('.c-option');
        if (first) first.before(node);
        else wrap.append(node);
      },
      enable: (on) => { for (const b of buttons.values()) b.disabled = !on; },
      onTimeout: () => {
        if (wrap.querySelector('.chosen') || !wrap.isConnected) return;
        for (const b of wrap.querySelectorAll('button')) {
          b.disabled = true;
          b.classList.add('not-chosen');
        }
        wrap.append(el('p', { class: 'c-timeout-done chosen', text: '— 시간이 다 됐다 —' }));
        ctx.vibrate?.([100, 50, 100]);
        ctx.onChoose(index, { matchClockMs: 0 });
      },
    });
    linkedTimer = timer;
    ctx.onDispose?.(timer.stop);
    put(wrap);
    if (!ctx.quiet?.()) wrap.scrollIntoView?.({ block: 'center', behavior: ctx.reduceMotion ? 'auto' : 'smooth' });
    return Math.max(options.length, 1);
  }
  if (silent >= 0) {
    silence(block, ctx, wrap, silent);
    put(wrap);
    if (!ctx.quiet?.()) wrap.scrollIntoView?.({ block: 'center', behavior: ctx.reduceMotion ? 'auto' : 'smooth' });
    return Math.max(options.length, 1); // 선택지가 없어도 '침묵'은 할 수 있음
  }
  // 시간 제한: 막대가 줄어들고, 다 되면 작가가 정한 선택지를 자동으로 고름
  // 독자가 '시간 제한 끄기'를 켰거나 연출을 껐으면 기다려 줌
  if (block.timeLimit && options.length && !ctx.noTimer) {
    const ms = block.timeLimit * 1000;
    const bar = el('div', { class: 'c-timer', role: 'timer', 'aria-label': `${block.timeLimit}초 안에 고르세요` },
      el('span', { class: 'c-timer-fill', vars: { '--ms': `${ms}ms` } }),
      el('small', { class: 'c-timer-text', text: `⏱ ${block.timeLimit}초` }),
    );
    wrap.querySelector('.c-option')?.before(bar); // 질문 아래, 선택지 위
    const started = Date.now();
    const tick = setInterval(() => {
      if (!wrap.isConnected) return clearInterval(tick); // 타이틀로 나가는 등 화면이 바뀌면 멈춤
      const left = Math.max(0, Math.ceil((ms - (Date.now() - started)) / 1000));
      bar.querySelector('.c-timer-text').textContent = `⏱ ${left}초`;
    }, 250);
    const timer = setTimeout(() => {
      clearInterval(tick);
      if (!wrap.isConnected || wrap.querySelector('.chosen')) return;
      const index = timeoutOption(block, ctx.vars);
      const target = buttons.get(index);
      bar.classList.add('done');
      target?.click();
    }, ms);
    wrap.addEventListener('click', () => { if (wrap.querySelector('.chosen')) { clearTimeout(timer); clearInterval(tick); bar.classList.add('done'); } });
  }

  put(wrap);
  // 선택지는 화면 가운데에 오도록 스크롤
  if (!ctx.quiet?.()) wrap.scrollIntoView?.({ block: 'center', behavior: ctx.reduceMotion ? 'auto' : 'smooth' });
  wrap.querySelector('button')?.focus({ preventScroll: true });
  return options.length;
}

/**
 * 침묵: 숫자 막대 없이 조용히 기다려요. 아무것도 고르지 않고 시간이 지나면 '침묵'을 고른 것
 * - 화면을 보고 있을 때만 시간이 흘러요 (다른 탭·메뉴를 열면 멈춤)
 * - 재촉: 기다리는 동안 상대의 반응이 한 줄씩
 * - 독자가 '시간 제한 끄기'를 켰거나 작가가 자동을 껐으면: 시간 대신 [… 아무 말도 하지 않는다] 단추
 */
function silence(block, ctx, wrap, index) {
  const s = block.silence;
  let tick = 0;
  const dots = el('p', { class: 'c-silence', 'aria-hidden': 'true' }, el('i'), el('i'), el('i'));
  wrap.querySelector('.c-option') ? wrap.querySelector('.c-option').before(dots) : wrap.append(dots);
  const settle = () => {
    clearInterval(tick);
    dots.remove();
  };
  const goSilent = () => {
    if (wrap.querySelector('.chosen') || !wrap.isConnected) return;
    settle();
    for (const b of wrap.querySelectorAll('button')) {
      b.disabled = true;
      b.classList.add('not-chosen');
    }
    wrap.append(el('p', { class: 'c-silent-done chosen', text: '— 아무 말도 하지 않았다 —' }));
    ctx.onChoose(index);
  };
  const manual = ctx.noTimer || s.auto === false;
  if (manual || s.button) {
    wrap.append(el('button', { class: 'c-option c-silent', type: 'button', onclick: goSilent },
      el('span', { class: 'c-label', text: '… 아무 말도 하지 않는다' })));
  }
  wrap.addEventListener('click', () => { if (wrap.querySelector('.chosen')) settle(); });
  if (manual) return;
  const nudges = [...(s.nudges ?? [])].sort((a, b) => a.at - b.at);
  let elapsed = 0;
  let last = Date.now();
  tick = setInterval(() => {
    if (!wrap.isConnected) return clearInterval(tick);
    const now = Date.now();
    const watching = document.visibilityState !== 'hidden' && !document.querySelector('.sheet-backdrop');
    if (watching) elapsed += now - last;
    last = now;
    while (nudges.length && elapsed >= nudges[0].at) {
      const n = nudges.shift();
      dots.before(el('p', { class: 'c-nudge', text: ctx.text(n.text) }));
      ctx.scroll();
    }
    if (elapsed >= s.ms) goSilent();
  }, 200);
}
