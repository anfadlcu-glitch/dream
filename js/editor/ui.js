/**
 * 에디터 화면용 작은 부품들 (입력칸, 드롭다운, 접는 상자 …)
 * 입력할 때마다 onInput이 불려서 작품 데이터가 바로 바뀝니다.
 */
import { el } from '../reader/dom.js';

export function textInput(value, onInput, attrs = {}) {
  const input = el('input', { type: 'text', autocomplete: 'off', ...attrs });
  input.value = value ?? '';
  input.addEventListener('input', () => onInput(input.value));
  return input;
}

export function numberInput(value, onInput, attrs = {}) {
  const input = el('input', { type: 'number', inputmode: 'numeric', class: 'num', ...attrs });
  input.value = value ?? '';
  input.addEventListener('input', () => onInput(input.value === '' ? '' : Number(input.value)));
  return input;
}

/** 내용에 맞게 높이가 늘어나는 글상자 */
export function textArea(value, onInput, attrs = {}) {
  const area = el('textarea', { rows: 2, ...attrs });
  area.value = value ?? '';
  const fit = () => {
    area.style.height = 'auto';
    area.style.height = `${area.scrollHeight + 2}px`;
  };
  area.addEventListener('input', () => {
    fit();
    onInput(area.value);
  });
  requestAnimationFrame(fit);
  return area;
}

/** options: [{ value, label }] */
export function selectBox(options, value, onChange, attrs = {}) {
  const select = el('select', attrs);
  for (const o of options) select.append(el('option', { value: o.value, text: o.label }));
  const wanted = value ?? '';
  select.value = wanted;
  if (select.value !== wanted) {
    // 목록에 없는 값(지워진 장면 등)도 사라지지 않게 표시
    select.prepend(el('option', { value: wanted, text: `⚠ 없는 항목 (${wanted})` }));
    select.value = wanted;
  }
  select.addEventListener('change', () => {
    if (select.value) select.classList.remove('missing'); // 빈칸 경고 표시 지우기
    onChange(select.value);
  });
  return select;
}

export function checkbox(checked, onChange, label) {
  const input = el('input', { type: 'checkbox' });
  input.checked = Boolean(checked);
  input.addEventListener('change', () => onChange(input.checked));
  return el('label', { class: 'check' }, input, el('span', { text: label }));
}

export function field(label, control, hint) {
  return el('label', { class: 'ed-field' },
    el('span', { class: 'ed-label', text: label }),
    control,
    hint ? el('small', { class: 'hint', text: hint }) : null,
  );
}

/** 접었다 펴는 상자 (고급 설정용) */
export function fold(summary, content, open = false) {
  return el('details', { class: 'fold', open }, el('summary', { text: summary }), el('div', { class: 'fold-body' }, content));
}

export function smallButton(text, onClick, attrs = {}) {
  return el('button', { class: 'btn small', type: 'button', text, onclick: onClick, ...attrs });
}

export function iconButton(text, label, onClick, attrs = {}) {
  return el('button', { class: 'icon-btn', type: 'button', 'aria-label': label, title: label, text, onclick: onClick, ...attrs });
}

export function toast(text) {
  document.querySelectorAll('.app-toast').forEach((n) => n.remove()); // 겹치지 않게 이전 것은 치움
  const t = el('div', { class: 'app-toast', role: 'status', text });
  document.body.append(t);
  setTimeout(() => t.remove(), 2800);
}

export function formatDate(ts) {
  try {
    return new Date(ts).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}
