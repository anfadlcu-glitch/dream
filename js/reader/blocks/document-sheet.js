import { resolveDocumentDates } from '../document-dates.js';
import { el } from '../dom.js';
import { normalizeDocumentSheet } from '../../engine/document-sheet.js?v=font1';

/** 숫자만 든 칸 (1,200 · 14.00 · (3) · 40.3%): 중간에 줄이 바뀌지 않게, 끝을 맞춰 보여 줘요 */
export const isFigure = value => /^\(?[+\-−]?\d{1,3}(?:,?\d{3})*(?:\.\d+)?\)?%?$/.test(String(value).trim());

export function documentSheetNode(block, resolve = value => value) {
  const sheet = normalizeDocumentSheet({ ...block });
  const show = value => resolve(value ?? '');
  const text = (tag, cls, value) => value && el(tag, { class: cls, text: show(value) });
  const pair = (cls, left, right) => (left || right) && el('div', { class: cls },
    el('span', { text: show(left) }), el('span', { text: show(right) }));
  const isMenu = sheet.layout === 'menu';
  const menuTable = isMenu && sheet.headers.length === 2;
  const header = el('thead', {}, el('tr', {}, sheet.headers.map(cell => el('th', { scope: 'col', text: show(cell) }))));
  const body = el('tbody', {}, sheet.rows.map(row => {
    if (menuTable && row[0].trim() && !row[1].trim()) {
      const [accent, ...rest] = row[0].split(' / ');
      return el('tr', { class: 'doc-menu-section' }, el('th', { colspan: '2' },
        rest.length ? el('span', { class: 'doc-menu-section-mark', text: show(accent) }) : null,
        show(rest.length ? rest.join(' / ') : row[0])));
    }
    return el('tr', {}, row.map(cell => el('td', { class: sheet.headers.length > 2 && (sheet.layout ?? 'paper') === 'paper' && isFigure(cell) ? 'num' : null, text: show(cell) })));
  }));
  const table = sheet.visible && el('div', { class: 'doc-sheet-scroll', tabindex: '0', role: 'region',
    'aria-label': '서류 표, 필요하면 가로로 스크롤', vars: { '--doc-width': sheet.headers.length > 4 ? (275 + (sheet.headers.length - 4) * 80) + 'px' : '0px' },
  }, el('table', { class: menuTable ? 'doc-menu-table' : sheet.rows.length && sheet.rows.every(row => isFigure(row[1])) ? 'doc-figures' : undefined }, header, body));
  const layoutClass = isMenu ? ' doc-menu' : ['flight', 'hotel'].includes(sheet.layout) ? ' doc-reservation doc-' + sheet.layout : '';
  return el('article', { class: 'b-document-sheet' + layoutClass + (sheet.font ? ' doc-' + sheet.font : ''), 'aria-label': '서류' },
    pair('doc-sheet-letterhead', sheet.issuer, sheet.tag),
    isMenu ? el('span', { class: 'doc-menu-crest', 'aria-hidden': 'true' }, el('i'), el('i'), el('i')) : null,
    text('h3', 'doc-sheet-title', sheet.title || '제목 없는 서류'),
    text('p', 'doc-sheet-subtitle', sheet.subtitle),
    pair('doc-sheet-meta', sheet.left, sheet.right),
    text('p', 'doc-sheet-body', sheet.body), table,
    text('p', 'doc-sheet-total', sheet.total), text('footer', 'doc-sheet-note', sheet.note));
}

export function drawDocumentSheet(block, ctx) {
  const page = documentSheetNode(block, value => ctx.text(resolveDocumentDates(value, ctx.documentDate)));
  const cover = typeof block.cover === 'string' ? ctx.text(block.cover).trim() : '';
  if (!cover) { ctx.append(page); return; }
  const summary = el('summary', { class: 'doc-sheet-cover' },
    el('span', {}, el('strong', { text: cover }), el('small', { class: 'doc-cover-closed', text: '탭해서 펼치기' }),
      el('small', { class: 'doc-cover-open', text: '탭해서 접기' })),
    el('span', { class: 'doc-cover-chevron', 'aria-hidden': 'true' }));
  ctx.append(el('details', { class: 'doc-sheet-book' }, summary, page));
}
