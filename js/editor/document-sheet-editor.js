import { el } from '../reader/dom.js';
import { DOCUMENT_FIELDS, DOCUMENT_FONTS, DOCUMENT_LIMITS, normalizeDocumentSheet } from '../engine/document-sheet.js?v=font1';
import { documentSheetNode } from '../reader/blocks/document-sheet.js?v=font1';

export function mountDocumentSheetEditor(root, block, changed) {
  normalizeDocumentSheet(block);
  const preview = el('div', { class: 'doc-editor-preview' });
  const paint = () => {
    const left = preview.querySelector('.doc-sheet-scroll')?.scrollLeft;
    preview.replaceChildren(documentSheetNode(block));
    const scroll = preview.querySelector('.doc-sheet-scroll');
    if (scroll && left) scroll.scrollLeft = left;
  };
  const update = () => { paint(); changed(); };
  const grid = el('div', { class: 'doc-sheet-scroll doc-editor-grid', tabindex: '0', role: 'region', 'aria-label': '서류 표 편집' });
  const btn = (label, onclick) => el('button', { type: 'button', class: 'btn ghost', text: label, onclick });
  const toggle = btn('표 추가', () => { block.visible = !block.visible; drawGrid(); update(); });
  const control = (label, change) => btn(label, () => { const focus = change(); drawGrid(focus); update(); });
  const addRow = control('+ 행', () => { block.rows.push(block.headers.map(() => '')); return block.rows.length + ',0'; });
  const addColumn = control('+ 열', () => { block.headers.push(''); for (const row of block.rows) row.push(''); return '0,' + (block.headers.length - 1); });
  const removeRow = control('마지막 행 빼기', () => { block.rows.pop(); });
  const removeColumn = control('마지막 열 빼기', () => { block.headers.pop(); for (const row of block.rows) row.pop(); });
  const menuHint = el('p', { class: 'hint' });
  const tableFields = el('div', {}, menuHint,
    grid, el('div', { class: 'doc-editor-tools' }, addRow, addColumn, removeRow, removeColumn));
  function drawGrid(focus) {
    menuHint.textContent = block.layout === 'menu' && block.headers.length === 2
      ? '메뉴명과 가격을 넣어요. 두 열에서 가격이 비어 있는 행은 구역 제목이 돼요.'
      : '칸을 눌러 고쳐요. 첫 줄은 표의 머리글이에요.';
    toggle.textContent = block.visible ? '표 숨기기' : '+ 표 추가';
    toggle.setAttribute('aria-expanded', String(block.visible));
    tableFields.hidden = !block.visible;
    if (!block.visible) return;
    const left = grid.scrollLeft;
    const rowNode = (row, r) => el('tr', {}, row.map((v, c) => {
      const input = el('input', { type: 'text', maxlength: DOCUMENT_LIMITS.cell, value: v,
        'aria-label': r ? r + '행 ' + (c + 1) + '열' : '머리글 ' + (c + 1), 'data-doc-cell': r + ',' + c });
      input.addEventListener('input', () => { row[c] = input.value; update(); });
      return el(r ? 'td' : 'th', r ? {} : { scope: 'col' }, input);
    }));
    grid.replaceChildren(el('table', {}, el('thead', {}, rowNode(block.headers, 0)), el('tbody', {}, block.rows.map((r, i) => rowNode(r, i + 1)))));
    grid.scrollLeft = left;
    if (focus) grid.querySelector('[data-doc-cell="' + focus + '"]')?.focus();
    addRow.disabled = block.rows.length >= DOCUMENT_LIMITS.rows;
    addColumn.disabled = block.headers.length >= DOCUMENT_LIMITS.columns;
    removeRow.disabled = block.rows.length === 0;
    removeColumn.disabled = block.headers.length <= 1;
  }
  const field = (key) => {
    const [label, limit] = DOCUMENT_FIELDS[key];
    const isLong = ['body', 'note'].includes(key);
    const input = isLong ? el('textarea', { rows: 2, maxlength: limit, placeholder: key === 'body' ? '본문을 입력하세요' : '선택' }, block[key])
      : el('input', { type: 'text', maxlength: limit, value: block[key], placeholder: key === 'title' ? '제목을 입력하세요' : '선택' });
    input.addEventListener('input', () => { block[key] = input.value; update(); });
    return el('label', { class: 'doc-editor-field' }, el('span', { text: label }), input);
  };
  const pair = (a, b) => el('div', { class: 'doc-editor-pair' }, field(a), field(b));
  const layout = el('select', {}, el('option', { value: 'paper', text: '기본 서류' }),
    el('option', { value: 'menu', text: '메뉴판' }), el('option', { value: 'flight', text: '항공권' }),
    el('option', { value: 'hotel', text: '숙소 예약' }));
  layout.value = block.layout ?? 'paper';
  layout.addEventListener('change', () => { block.layout = layout.value; drawGrid(); update(); });
  const font = el('select', {}, el('option', { value: '', text: '본문과 같게' }),
    Object.entries(DOCUMENT_FONTS).map(([value, text]) => el('option', { value, text })));
  font.value = block.font ?? '';
  font.addEventListener('change', () => { if (font.value) block.font = font.value; else delete block.font; update(); });
  root.append(el('div', { class: 'doc-editor' }, el('div', { class: 'doc-editor-pair' },
    el('label', { class: 'doc-editor-field' }, el('span', { text: '양식' }), layout), field('cover')), el('label', { class: 'doc-editor-field' }, el('span', { text: '글씨체' }), font), field('title'), pair('issuer', 'tag'), field('subtitle'), pair('left', 'right'), field('body'),
    el('div', { class: 'doc-editor-tools doc-editor-bar' }, el('strong', { text: '표' }), toggle),
    tableFields, el('small', { text: '날짜에 {날짜+7일}을 쓰면 독자가 처음 읽은 날의 7일 뒤로 표시돼요.' }), field('total'), field('note'), el('p', { class: 'doc-editor-preview-label', text: '독자 화면' }), preview));
  drawGrid(); paint();
}
