import { el } from './dom.js';
import { MIN_TEXT_SIZE, MAX_TEXT_SIZE, readerTextSizePx } from './typography-options.js?v=stepper1';

export function textSizeStepper({ value, onChange }) {
  let size = readerTextSizePx(value);
  const display = el('output', { class: 'reader-size-value', 'aria-live': 'polite', 'aria-atomic': 'true' });
  const minus = el('button', {
    class: 'reader-size-step', type: 'button', text: '−',
    'aria-label': '글자 크기 줄이기', onclick: () => step(-1),
  });
  const plus = el('button', {
    class: 'reader-size-step', type: 'button', text: '+',
    'aria-label': '글자 크기 늘리기', onclick: () => step(1),
  });
  function paint() {
    display.value = size + 'px';
    minus.setAttribute('aria-disabled', String(size === MIN_TEXT_SIZE));
    plus.setAttribute('aria-disabled', String(size === MAX_TEXT_SIZE));
  }
  function step(delta) {
    const next = readerTextSizePx(size + delta);
    if (next === size) return;
    size = next;
    paint();
    onChange(next);
  }
  paint();
  return el('div', { class: 'reader-size-stepper', role: 'group', 'aria-label': '글자 크기 조절' },
    minus, display, plus);
}
