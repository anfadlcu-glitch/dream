// [링크]: 우리 사이트 안의 다른 페이지(예: 추리게임)로 가는 단추. 주소는 story.js sitePageLink가 거른 것만 와요.
import { el } from '../dom.js';
import { sitePageLink } from '../../engine/story.js?v=stg10';

// An authored link used as the next installment CTA (independently posted works).
export const isNextWorkLink = (href, label) =>
  /^work\.html\?id=[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(href)
  && /^(?:다음\s*(?:화|편)(?:\s*(?:읽기|보기|이어\s*읽기))?|\d+\s*화\s*이어\s*읽기)$/.test(label.trim());

// 글쓰기 미리보기 안에서는 새 탭으로 (쓰던 화면이 넘어가지 않게)
export function drawLink(block, ctx) {
  const href = sitePageLink(block.href);
  if (!href) return;
  const label = ctx.text(block.label || '이동하기');
  const nextComment = isNextWorkLink(href, label) ? ctx.commentAfterNextWork?.() : null;
  const link = el('p', { class: 'b-link' },
    el('a', { class: 'btn primary b-link-btn', href, ...(ctx.insideScroller ? { target: '_blank', rel: 'noopener' } : {}), onclick: (event) => event.stopPropagation() }, label, el('span', { class: 'b-link-arrow', 'aria-hidden': 'true', text: ' →' })));
  ctx.append(nextComment ? el('div', { class: 'reader-next-work' }, link, nextComment) : link);
}
