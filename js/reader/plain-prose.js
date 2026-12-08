import { el } from './dom.js';

// Plain text only: HTML, brackets, and DREAM syntax remain literal.
export function proseArticle({ title, author, body }) {
  return el('article', { class: 'plain-prose' },
    el('header', { class: 'plain-prose-heading' },
      el('h1', { text: title || '제목 없음' }),
      author ? el('p', { class: 'plain-prose-author', text: author }) : null),
    el('div', { class: 'plain-prose-body', text: body }));
}
