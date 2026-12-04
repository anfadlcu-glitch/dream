/**
 * 투표 결과 (SNS 투표처럼): 작가가 정한 퍼센트로 막대가 차올라요
 * { type: 'poll', question, options: [{ text, percent }], votes?: '1,204표' }
 */
import { el } from '../dom.js';

export function drawPoll(block, ctx) {
  const options = (Array.isArray(block.options) ? block.options : []).filter((o) => o?.text);
  const top = Math.max(0, ...options.map((o) => o.percent ?? 0));
  ctx.append(el('section', { class: `b-poll${ctx.instant ? '' : ' enter'}`, 'aria-label': '투표' },
    el('p', { class: 'pl-q', text: ctx.text(block.question || '투표') }),
    el('ul', { class: 'pl-list' }, options.map((o) => el('li', { class: (o.percent ?? 0) === top && top > 0 ? 'top' : '', vars: { '--p': String((o.percent ?? 0) / 100) } },
      el('span', { class: 'pl-fill', 'aria-hidden': 'true' }),
      el('span', { class: 'pl-text', text: ctx.text(o.text) }),
      el('span', { class: 'pl-pct', text: `${o.percent ?? 0}%` }),
    ))),
    block.votes ? el('small', { class: 'pl-votes', text: ctx.text(block.votes) }) : null,
  ));
}
