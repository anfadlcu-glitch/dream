// 대사: 캐릭터 이름 + 말풍선. character가 "me"면 드림주(독자)의 대사
import { el, avatar, formatClass } from '../dom.js';

export function drawDialogue(block, ctx) {
  const who = ctx.character(block.character);
  const mine = block.character === 'me';
  ctx.append(
    el('div', { class: `b-dialogue${mine ? ' mine' : ''}`, vars: { '--c': who.color } },
      mine ? null : avatar(who),
      el('div', { class: 'd-body' },
        el('span', { class: 'd-name', text: who.name }),
        el('p', { class: `d-text ${formatClass(block.format)}`.trim(), text: ctx.text(block.text) }),
      ),
    ),
  );
}
