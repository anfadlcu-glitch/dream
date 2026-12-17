import { el } from '../reader/dom.js';
import { openSheet } from '../reader/screens.js?v=entry1';
import { workHref } from './transition.js';
import * as api from './api.js?v=anoncomment1';

export const anonymousCommentsAllowed = work => Boolean(
  work?.id && work.visibility === 'public' && !work.comments_off && !work.blinded,
);
const MAX = 500;

export function anonymousCommentAction({ work, me, onAdded, onOpen, client = api }) {
  if (!anonymousCommentsAllowed(work)) return null;
  const button = el('button', { class: 'btn ghost anonymous-comment-trigger', type: 'button', text: '익명 댓글 남기기' });
  const wrap = el('div', { class: 'anonymous-comment-action', hidden: true }, button);
  Promise.resolve().then(() => client.anonymousCommentsAvailable()).then(enabled => {
    wrap.hidden = !enabled;
  }).catch(() => {});
  button.addEventListener('click', () => {
    const panel = el('div', { class: 'anonymous-comment-panel' },
      el('p', { class: 'hint', text: '댓글은 공개돼요. 닉네임은 작가와 다른 독자에게 표시되지 않아요.' }));
    const cancel = openSheet('익명 댓글 남기기', panel);
    onOpen?.(cancel);
    Promise.resolve().then(me).catch(() => null).then(viewer => {
      if (!panel.isConnected) return;
      if (!viewer?.profile) {
        const next = encodeURIComponent(workHref(work.id) + '#comments');
        panel.append(el('p', { class: 'hint' }, '댓글을 남기려면 로그인이 필요해요. ',
          el('a', { href: `account.html?next=${next}`, text: '로그인 →' })));
        return;
      }
      const input = el('textarea', { class: 'anonymous-comment-input', rows: 3, maxlength: MAX,
        placeholder: '방금 읽은 회차의 감상을 남겨 주세요.', 'aria-label': '익명 댓글 내용', required: true });
      const status = el('p', { class: 'hint', role: 'status' });
      const submit = el('button', { class: 'btn primary', type: 'submit', text: '익명으로 등록' });
      const form = el('form', { class: 'anonymous-comment-form' }, input, submit, status);
      form.addEventListener('submit', async event => {
        event.preventDefault();
        const body = input.value.trim();
        if (!body || submit.disabled) return;
        submit.disabled = true;
        input.readOnly = true;
        status.textContent = '';
        try {
          const row = await client.addAnonymousComment(work.id, body);
          onAdded?.(row);
          status.replaceChildren('익명 댓글을 남겼어요. ',
            el('a', { href: workHref(work.id) + '#comments', text: '댓글 보기' }));
          input.remove();
          submit.remove();
        } catch {
          status.textContent = '댓글을 등록하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
          input.readOnly = false;
          submit.disabled = false;
        }
      });
      panel.append(form);
    });
  });
  return wrap;
}
