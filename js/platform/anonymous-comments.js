import { el } from '../reader/dom.js';
import { workHref } from './transition.js';

export const anonymousCommentsAllowed = work => Boolean(
  work?.id && work.visibility === 'public' && !work.comments_off && !work.blinded,
);

export function finishedCommentLink(work) {
  if (!anonymousCommentsAllowed(work)) return null;
  return el('div', { class: 'anonymous-comment-action' }, el('a', {
    class: 'btn ghost anonymous-comment-trigger', href: workHref(work.id) + '#comments',
    text: '댓글 남기기',
  }));
}

export function anonymousCheckbox(enabled) {
  const input = el('input', { type: 'checkbox', 'aria-describedby': 'anonymous-comment-hint' });
  const hint = el('span', { class: 'hint', id: 'anonymous-comment-hint',
    text: '예: 달리는 쿼카. 계정 닉네임 대신 랜덤 닉네임이 공개돼요.' });
  const wrap = el('div', { class: 'anonymous-comment-option', hidden: true },
    el('label', { class: 'anonymous-comment-toggle' }, input, el('span', { text: '익명으로 남기기' })), hint);
  input.addEventListener('change', () => { hint.hidden = !input.checked; });
  hint.hidden = true;
  Promise.resolve().then(enabled).then(value => { wrap.hidden = !value; }).catch(() => {});
  return { input, wrap };
}
