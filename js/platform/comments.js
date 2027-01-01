/**
 * 작품 상세의 댓글 (work.html#comments)
 *   - 누구나 읽음, 로그인한 사람만 씀 (500자)
 *   - 지우기: 내 댓글, 또는 내 작품에 달린 댓글 (서버 규칙과 같음)
 *   - 작가가 댓글을 끄면: 안내만 (작가 본인에게는 지난 댓글이 보임)
 * 댓글 글은 textContent로만 넣어요.
 */
import { commentsOffCopy } from './comment-copy.js?v=1';
import { pageHere } from './validate.js';
import { el, confirmButton } from '../reader/dom.js';
import * as api from './api.js?v=st1';
import { anonymousCheckbox, anonymousCommentsAllowed } from './anonymous-comments.js?v=anoncomment1';

export const COMMENT_MAX = 500;

function when(iso) {
  try {
    return new Date(iso).toLocaleString('ko-KR', { year: '2-digit', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

/**
 * @param work 작품 (id, author_id, comments_off, visibility, comments)
 * @param me 로그인 정보 { user, profile }
 * @param onCount 댓글 수가 바뀌면 (+1 / -1)
 */
export function commentSection(work, me, onCount = () => {}, { plain = false } = {}) {
  const myId = me?.user?.id ?? null;
  const isAuthor = Boolean(myId && work.author_id === myId);
  const heading = el('h2', { class: 'section-label', text: '댓글' });
  const list = el('ul', { class: 'comment-list' });
  const status = el('p', { class: 'empty-state', 'aria-live': 'polite' });
  const more = el('button', { class: 'line-btn wide', type: 'button', text: '댓글 더 보기', hidden: true });
  const section = el('section', { class: 'comments', id: 'comments', 'aria-label': '댓글' }, heading);
  let page = 0;
  const mineAnonymous = new Set();
  let total = Number(work.comments ?? 0);
  const setTotal = (n) => {
    total = Math.max(0, n);
    heading.textContent = `댓글 ${total.toLocaleString('ko-KR')}`;
  };
  setTotal(total);

  if (work.visibility === 'private') {
    section.append(el('p', { class: 'hint', text: '비공개 작품에는 댓글을 쓸 수 없어요.' }));
    return section;
  }
  if (work.comments_off) {
    section.append(el('p', { class: 'hint', text: commentsOffCopy(plain).detail }));
    if (!isAuthor) return section;
    section.append(el('p', { class: 'hint', text: '(작가인 나에게만 지난 댓글이 보여요)' }));
  } else {
    const added = (c) => {
      if (c.user_id === null) mineAnonymous.add(String(c.id));
      list.prepend(row(c));
      status.textContent = '';
      setTotal(total + 1);
      onCount(1);
    };
    section.append(writeBox(work, me, added));
  }

  function row(c) {
    const ownAnonymous = c.user_id === null && mineAnonymous.has(String(c.id));
    const mine = ownAnonymous || (myId && c.user_id === myId);
    const item = el('li', { class: 'comment' },
      el('p', { class: 'comment-head' },
        el('span', { class: 'comment-name', text: c.user_id === null ? (c.anonymous_nickname || '익명') : c.author?.nickname ?? '알 수 없음' }),
        c.user_id && c.user_id === work.author_id ? el('span', { class: 'comment-badge', text: '작가' }) : null,
        el('span', { class: 'comment-time', text: when(c.created_at) })),
      el('p', { class: 'comment-body', text: c.body }),
    );
    if (mine || isAuthor) {
      item.append(confirmButton({
        label: '지우기', confirmLabel: '한 번 더 누르면 지워요', className: 'comment-del',
        onConfirm: async () => {
          try {
            if (ownAnonymous) await api.deleteMyAnonymousComment(c.id);
            else await api.deleteComment(c.id);
            item.remove();
            setTotal(total - 1);
            onCount(-1);
          } catch (e) {
            status.textContent = e.message;
          }
        },
      }));
    }
    return item;
  }

  async function load() {
    more.hidden = true;
    try {
      const rows = await api.listComments(work.id, page);
      list.append(...rows.map(row));
      if (!list.children.length) status.textContent = '아직 댓글이 없어요. 첫 댓글을 남겨 보세요.';
      more.hidden = rows.length < api.COMMENTS_PAGE;
      page += 1;
    } catch (e) {
      status.textContent = e.message;
    }
  }
  more.addEventListener('click', load);
  section.append(list, status, more);
  const own = myId && !work.comments_off ? api.myAnonymousComments(work.id).catch(() => []) : [];
  Promise.resolve(own).then(ids => {
    for (const row of ids) mineAnonymous.add(String(row.id));
    load();
  });
  return section;
}

function writeBox(work, me, onAdded) {
  if (!me?.profile) {
    const next = encodeURIComponent(pageHere(location, '#comments'));
    return el('p', { class: 'hint' }, '댓글은 로그인하면 쓸 수 있어요. ', el('a', { href: `account.html?next=${next}`, text: '로그인 →' }));
  }
  const input = el('textarea', { rows: 2, maxlength: COMMENT_MAX, placeholder: '감상을 남겨 주세요 (스포일러는 조심!)', 'aria-label': '댓글 쓰기' });
  const anon = anonymousCommentsAllowed(work) ? anonymousCheckbox(api.anonymousCommentsAvailable) : null;
  const count = el('small', { class: 'hint', text: `0 / ${COMMENT_MAX}` });
  const error = el('p', { class: 'form-error', role: 'alert' });
  const send = el('button', { class: 'line-btn', type: 'submit', text: '등록' });
  input.addEventListener('input', () => { count.textContent = `${input.value.length} / ${COMMENT_MAX}`; });
  const form = el('form', { class: 'comment-form' }, input, anon?.wrap, el('div', { class: 'comment-form-row' }, count, send), error);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = input.value.trim();
    if (!body || send.disabled) return;
    const useAnonymous = Boolean(anon && !anon.wrap.hidden && anon.input.checked);
    send.disabled = true;
    input.readOnly = true;
    if (anon) anon.input.disabled = true;
    error.textContent = '';
    try {
      onAdded(await (useAnonymous ? api.addAnonymousComment(work.id, body) : api.addComment(work.id, body)));
      input.value = '';
      count.textContent = `0 / ${COMMENT_MAX}`;
    } catch (err) {
      error.textContent = err.message;
    }
    send.disabled = false;
    input.readOnly = false;
    if (anon) anon.input.disabled = false;
  });
  return form;
}
