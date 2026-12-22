import { el } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';
import { ticketNode } from '../../reader/blocks/ticket.js?v=2';
import { mountTicketStock } from '../../reader/gl/ticket-stock.js?v=fxs2';
import { TICKET_LIMITS, TICKET_COLORS, ticketColors, ticketColor, ticketColorKey, setTicketSourceColors } from '../../engine/ticket.js';

export const TICKET_EXAMPLE = Object.freeze([
  '[티켓: 밤의 식물원]',
  '왼쪽색: #efe3c7',
  '오른쪽색: #b9c7b6',
  '일시: 10월 19일 · 21:30',
  '장소: 북쪽 온실',
  '좌석: B 07',
  '번호: 019',
  '안내: 첫 번째 종이 울리면 입장하세요.',
]);

export function ticketColorControls(existing = {}, change = () => {}) {
  const selected = ticketColors(existing);
  const panel = el('div', { class: 'ticket-colors', role: 'group', 'aria-label': '티켓 종이 색' });
  const fields = {};
  const read = () => ticketColors({ left: fields.left.value, right: fields.right.value });
  for (const [key, label] of [['left', '왼쪽 색'], ['right', '오른쪽 색']]) {
    const input = el('input', { type: 'color', value: selected[key], 'aria-label': label });
    input.addEventListener('input', () => change(read()));
    input.addEventListener('change', () => change(read()));
    fields[key] = input;
    panel.append(el('label', { class: 'ticket-color-field' }, input, el('span', { text: label })));
  }
  const reset = el('button', { class: 'btn ghost small', type: 'button', text: '기본 배색', onclick: () => {
    for (const key of ['left', 'right']) fields[key].value = TICKET_COLORS[key];
    change(read());
  } });
  return { node: el('div', { class: 'stack ticket-color-editor' }, panel, reset), read };
}

function textarea(label, value = '', opts = {}) {
  const input = el('textarea', { 'aria-label': label, rows: 3, ...opts });
  input.value = value;
  return { input, node: el('label', { class: 'field' }, el('span', { class: 'field-label', text: label }), input) };
}

export function ticketRowsFromEditor(value) {
  const lines = String(value).split(/\r?\n/).filter(line => line.trim());
  if (lines.length > TICKET_LIMITS.rows) return null;
  const rows = [];
  for (const line of lines) {
    const m = /^\s*([^:#?@\[：][^:：]*)[:：]\s*(.+)$/.exec(line);
    if (!m) return null;
    const label = m[1].trim(), value = m[2].trim();
    if (!label || !value || /^(?:#|\?|@|\[|\/\/|->)/.test(label) || label.length > TICKET_LIMITS.label ||
      value.length > TICKET_LIMITS.value || /^안내$/.test(label) || ticketColorKey(label)) return null;
    rows.push({ label, value });
  }
  return rows;
}

export function openTicketComposer({ onInsert, ticket = null, source = '', onColors }) {
  const editing = Boolean(ticket && onColors);
  const example = { title: '밤의 식물원', rows: [
    { label: '일시', value: '10월 19일 · 21:30' }, { label: '장소', value: '북쪽 온실' },
    { label: '좌석', value: 'B 07' }, { label: '번호', value: '019' },
  ], footer: '첫 번째 종이 울리면 입장하세요.' };
  const title = el('input', { type: 'text', 'aria-label': '티켓 제목', maxlength: TICKET_LIMITS.title, value: example.title });
  const rows = textarea('티켓 항목 (한 줄에 하나)', example.rows.map(r => r.label + ': ' + r.value).join('\n'),
    { placeholder: '일시: 10월 19일 · 21:30\n좌석: B 07' });
  const footer = el('input', { type: 'text', 'aria-label': '티켓 아래 안내', maxlength: TICKET_LIMITS.footer, value: example.footer });
  const field = (name, input) => el('label', { class: 'field' }, el('span', { class: 'field-label', text: name }), input);
  const preview = el('div', { class: 'ticket-composer-preview', 'aria-label': '배색 미리보기' });
  let stopStock = null;
  const error = el('p', { class: 'form-error', role: 'status' });
  const colors = ticketColorControls(ticket?.ticketColors, paint);
  const read = () => editing ? { ...ticket, ticketColors: colors.read() } :
    { title: title.value.trim(), rows: ticketRowsFromEditor(rows.input.value), footer: footer.value.trim(), ticketColors: colors.read() };
  function paint() {
    const block = read();
    stopStock?.();
    const face = ticketNode(block);
    preview.replaceChildren(face);
    queueMicrotask(() => { if (face.isConnected && preview.firstElementChild === face) stopStock = mountTicketStock(face); });
  }
  for (const input of [rows.input, footer, title]) input.addEventListener('input', paint);
  paint();
  return openSheet(editing ? '티켓 배색 바꾸기' : '티켓 만들기', close => {
    const form = el('form', { class: 'stack' },
      preview,
      colors.node,
      !editing ? field('제목', title) : null,
      !editing ? rows.node : null,
      !editing ? el('p', { class: 'hint', text: '좌석·번호·객차처럼 확인할 항목은 오른쪽에 최대 두 줄 보여요.' }) : null,
      !editing ? field('아래 안내 (선택)', footer) : null,
      error,
      el('button', { type: 'submit', class: 'btn primary', text: editing ? '배색 적용' : '티켓 넣기' }));
    const watcher = new MutationObserver(() => {
      if (form.isConnected) return;
      stopStock?.();
      watcher.disconnect();
    });
    watcher.observe(document.body, { childList: true });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const draft = read();
      if (editing) {
        const next = setTicketSourceColors(source, draft.ticketColors);
        if (next && onColors(next)) close();
        else error.textContent = '원고가 바뀌었거나 티켓 문법이 달라요. 블록을 다시 열어 주세요.';
        return;
      }
      if (!draft.title || /[\]\r\n]/.test(draft.title) || !draft.rows) {
        error.textContent = '제목에 ]는 쓸 수 없어요. 항목은 “이름: 값” 형식으로 14줄까지 넣어 주세요.';
        return;
      }
      const { left, right } = draft.ticketColors;
      if (!ticketColor(left) || !ticketColor(right)) return;
      close();
      onInsert([
        `[티켓: ${draft.title}]`, `왼쪽색: ${left}`, `오른쪽색: ${right}`,
        ...draft.rows.map(row => row.label + ': ' + row.value),
        ...(draft.footer ? ['안내: ' + draft.footer] : []),
      ]);
    });
    return [form];
  });
}
