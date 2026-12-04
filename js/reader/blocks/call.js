/**
 * 전화: 수신 화면 → [받기] (→ 통화 자막이 한 줄씩) / [거절]
 * { type: 'call', from: 'haru', lines: [{ from: 'haru'|'me', text }], decline?: { effects, goto } }
 * 엔진에서는 선택지처럼 다뤄요: 0번 = 받기, 1번 = 거절 (decline이 있을 때만)
 */
import { el, avatar } from '../dom.js';
import { visibleOptions } from '../../engine/player.js';

export function drawCall(block, ctx) {
  const caller = ctx.character(block.from);
  const lines = el('div', { class: 'call-lines' });
  const status = el('p', { class: 'call-status', text: '전화가 왔어요' });
  const actions = el('div', { class: 'call-actions' });
  const card = el('section', { class: 'b-call ringing', 'aria-label': `${caller.name}의 전화`, vars: { '--c': caller.color } },
    el('div', { class: 'call-top' },
      el('div', { class: 'call-avatar' }, avatar(caller)),
      el('strong', { class: 'call-name', text: caller.name }),
      status,
    ),
    lines,
    actions,
  );

  const showLine = (line) => {
    const mine = line.from === 'me';
    const speaker = ctx.character(line.from || block.from);
    lines.append(el('p', { class: `call-line${mine ? ' mine' : ''}`, vars: { '--c': speaker.color } },
      el('span', { class: 'call-speaker', text: speaker.name }),
      ctx.text(line.text ?? ''),
    ));
  };
  const allLines = Array.isArray(block.lines) ? block.lines.filter((l) => l && l.text) : [];

  // 불러오기로 다시 그릴 때: 결과만
  if (ctx.chosen !== undefined) {
    card.classList.remove('ringing');
    if (ctx.chosen === 1) {
      card.classList.add('declined');
      status.textContent = '거절한 전화';
    } else {
      card.classList.add('ended');
      status.textContent = '통화 종료';
      allLines.forEach(showLine);
    }
    ctx.append(card);
    return 1;
  }

  const options = visibleOptions(block, ctx.vars);
  const accept = el('button', { class: 'call-btn accept', type: 'button', 'aria-label': '전화 받기' }, el('span', { 'aria-hidden': 'true', text: '📞' }), '받기');
  const decline = options.some((o) => o.index === 1)
    ? el('button', { class: 'call-btn decline', type: 'button', 'aria-label': '전화 거절' }, el('span', { 'aria-hidden': 'true', text: '✕' }), '거절')
    : null;
  actions.append(...[decline, accept].filter(Boolean));

  accept.addEventListener('click', () => {
    actions.remove();
    card.classList.remove('ringing');
    card.classList.add('connected');
    status.textContent = '통화 중';
    ctx.animate(async () => {
      for (const line of allLines) {
        await ctx.wait(Math.min(500 + String(line.text).length * 40, 1800));
        showLine(line);
        ctx.scroll();
      }
      await ctx.wait(400);
      card.classList.replace('connected', 'ended');
      status.textContent = '통화 종료';
    }).then(() => ctx.onChoose(0));
  });
  decline?.addEventListener('click', () => {
    actions.remove();
    card.classList.remove('ringing');
    card.classList.add('declined');
    status.textContent = '거절한 전화';
    ctx.onChoose(1);
  });

  ctx.append(card);
  accept.focus({ preventScroll: true });
  return options.length;
}
