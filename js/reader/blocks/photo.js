/**
 * 사진: 그림 파일 없이 이모지·짧은 장면 설명으로 만드는 폴라로이드/필름 사진
 * { type: 'photo', style: 'polaroid'|'film', scene: '🌊🏖', caption?, date? }
 */
import { el } from '../dom.js';
import { PHOTO_STYLES } from '../../engine/story.js';

export function drawPhoto(block, ctx) {
  const style = PHOTO_STYLES.includes(block.style) ? block.style : 'polaroid';
  ctx.append(el('figure', { class: `b-photo ph-${style}${ctx.instant ? '' : ' enter'}` },
    el('div', { class: 'ph-frame' },
      el('div', { class: 'ph-pic', role: 'img', 'aria-label': block.caption ? ctx.text(block.caption) : '사진' },
        el('span', { class: 'ph-scene', text: ctx.text(block.scene || '📷') }),
        block.date ? el('span', { class: 'ph-date', text: ctx.text(block.date) }) : null,
      ),
      block.caption ? el('figcaption', { class: 'ph-caption', text: ctx.text(block.caption) }) : null,
    ),
  ));
}
