import { el } from '../dom.js';
import { normalizeDocumentSheet } from '../../engine/document-sheet.js';

export function documentSheetNode(block, resolve = value => value) {
  const sheet = normalizeDocumentSheet({ ...block });
  const show = value => resolve(value ?? '');
  const text = (tag, cls, value) => value && el(tag, { class: cls, text: show(value) });
  const pair = (cls, left, right) => (left || right) && el('div', { class: cls },
    el('span', { text: show(left) }), el('span', { text: show(right) }));
  const header = el('thead', {}, el('tr', {}, sheet.headers.map(cell => el('th', { scope: 'col', text: show(cell) }))));
  const body = el('tbody', {}, sheet.rows.map(row => el('tr', {}, row.map(cell => el('td', { text: show(cell) })))));
  const table = sheet.visible && el('div', { class: 'doc-sheet-scroll', tabindex: '0', role: 'region',
    'aria-label': '서류 표, 필요하면 가로로 스크롤', vars: { '--doc-width': sheet.headers.length > 4 ? (275 + (sheet.headers.length - 4) * 80) + 'px' : '0px' },
  }, el('table', {}, header, body));
  return el('article', { class: 'b-document-sheet', 'aria-label': '서류' },
    pair('doc-sheet-letterhead', sheet.issuer, sheet.tag),
    text('h3', 'doc-sheet-title', sheet.title || '제목 없는 서류'),
    text('p', 'doc-sheet-subtitle', sheet.subtitle),
    pair('doc-sheet-meta', sheet.left, sheet.right),
    text('p', 'doc-sheet-body', sheet.body), table,
    text('p', 'doc-sheet-total', sheet.total), text('footer', 'doc-sheet-note', sheet.note));
}

export function drawDocumentSheet(block, ctx) {
  ctx.append(documentSheetNode(block, value => ctx.text(value)));
}
