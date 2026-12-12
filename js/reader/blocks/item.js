/**
 * 단서·아이템 획득 카드
 * { type: 'item', kind: 'clue'|'item'|'memory'|'achievement', name, text?, effects? }
 * 엔진이 수첩(game.items)에 넣고 변수 바꾸기를 적용해요. 여기서는 카드만 그려요.
 */
import { el } from '../dom.js';
import { ITEM_KINDS } from '../../engine/story.js?v=meteor1';

export const ITEM_LABELS = {
  clue: { icon: '🔍', label: '단서 획득', group: '단서' },
  item: { icon: '🎁', label: '아이템 획득', group: '아이템' },
  memory: { icon: '📷', label: '추억 저장', group: '추억' },
  achievement: { icon: '🏆', label: '업적 달성', group: '업적' },
  evidence: { icon: '🧷', label: '증거 획득', group: '증거' },
  deduction: { icon: '💡', label: '추론', group: '추론' },
};

export function drawItem(block, ctx) {
  const kind = ITEM_KINDS.includes(block.kind) ? block.kind : 'item';
  const { icon, label } = ITEM_LABELS[kind];
  ctx.append(el('section', { class: `b-item k-${kind}${ctx.instant ? '' : ' enter'}`, 'aria-label': label },
    el('span', { class: 'it-icon', 'aria-hidden': 'true', text: icon }),
    el('div', { class: 'it-body' },
      el('small', { class: 'it-label', text: label }),
      el('strong', { class: 'it-name', text: ctx.text(block.name ?? '') }),
      block.text ? el('p', { class: 'it-text', text: ctx.text(block.text) }) : null,
      kind === 'evidence' ? el('small', { class: 'it-more', text: '추리 보드에 붙였다 · 메뉴 → 추리 보드' }) : null,
    ),
  ));
}
