/**
 * 편지·일기·쪽지: 종이 느낌 카드
 * { type: 'letter', style: 'letter'|'diary'|'memo', title?, date?, text, sign?, folded? }
 * folded면 접힌 채로 나오고 '펼쳐 보기'를 눌러야 내용이 보여요.
 */
import { el } from '../dom.js';
import { LETTER_STYLES } from '../../engine/story.js';

const LABELS = { letter: '편지', diary: '일기', memo: '쪽지' };

export function drawLetter(block, ctx) {
  const style = LETTER_STYLES.includes(block.style) ? block.style : 'letter';
  const paper = el('div', { class: 'l-paper' },
    block.date ? el('p', { class: 'l-date', text: ctx.text(block.date) }) : null,
    block.title ? el('h3', { class: 'l-title', text: ctx.text(block.title) }) : null,
    el('p', { class: 'l-text', text: ctx.text(block.text) }),
    block.sign ? el('p', { class: 'l-sign', text: ctx.text(block.sign) }) : null,
  );
  const card = el('section', { class: `b-letter l-${style}${ctx.instant ? '' : ' enter'}`, 'aria-label': LABELS[style] });

  if (block.folded && !ctx.instant) {
    const open = el('button', { class: 'l-open', type: 'button' },
      el('span', { class: 'l-open-icon', 'aria-hidden': 'true', text: style === 'letter' ? '✉' : style === 'diary' ? '📔' : '📝' }),
      el('span', { text: `${block.title ? ctx.text(block.title) : LABELS[style]} — 펼쳐 보기` }),
    );
    open.addEventListener('click', () => {
      open.replaceWith(paper);
      card.classList.add('opened');
      ctx.scroll();
    });
    card.append(open);
  } else {
    card.append(paper);
  }
  ctx.append(card);
}
