import { BOX_LINES, BOX_PRESETS, BOX_TEXTURES, BOX_MIN_WIDTH, BOX_MAX_WIDTH, cleanNarrationBox } from '../../engine/narration-box.js?v=1';
import { paintNarrationBox } from '../../reader/narration-box.js?v=1';
import { el } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';

export function openBoxPicker({ existing, previewText, onApply, onDismiss }) {
  const title = '글박스 꾸미기';
  const value = cleanNarrationBox(existing ?? {});
  openSheet(title, (close) => {
    const sample = el('p', { class: 'wb-box-sample', text: String(previewText ?? '').trim().slice(0, 150) || '여기에 지문이 들어가요.' });
    const select = (entries, initial) => {
      const input = el('select', {}, Object.entries(entries).map(([key, label]) => el('option', { value: key, text: label })));
      input.value = initial;
      return input;
    };
    const preset = select(Object.fromEntries(Object.entries(BOX_PRESETS).map(([key, data]) => [key, data.label])), value.preset);
    const line = select(BOX_LINES, value.line);
    const texture = select(BOX_TEXTURES, value.texture);
    const color = el('input', { type: 'color', value: value.color });
    const colorLabel = el('span', { class: 'wb-box-value' });
    const width = el('input', { type: 'range', min: BOX_MIN_WIDTH, max: BOX_MAX_WIDTH, step: 1, value: value.width });
    const widthLabel = el('span', { class: 'wb-box-value' });
    const paint = () => {
      colorLabel.textContent = value.color;
      widthLabel.textContent = `${value.width}px`;
      texture.disabled = color.disabled = width.disabled = value.line === 'none';
      paintNarrationBox(sample, value);
    };
    preset.addEventListener('change', () => {
      Object.assign(value, cleanNarrationBox({ preset: preset.value }));
      line.value = value.line;
      texture.value = value.texture;
      color.value = value.color;
      width.value = String(value.width);
      paint();
    });
    line.addEventListener('change', () => { value.line = line.value; paint(); });
    texture.addEventListener('change', () => { value.texture = texture.value; paint(); });
    color.addEventListener('input', () => { value.color = color.value; paint(); });
    width.addEventListener('input', () => { value.width = Number(width.value); paint(); });
    const field = (name, input, output) => el('label', { class: 'wb-box-field' }, el('span', { text: name }), input, output ?? null);
    const apply = (box) => { close(); onApply(box); };
    paint();
    return el('div', { class: 'wb-box-picker' },
      el('span', { class: 'hint', text: '미리보기 · 이 지문에만 적용돼요.' }), sample,
      field('박스 틀', preset),
      el('div', { class: 'wb-box-fields' }, field('라인 종류', line), field('라인 느낌', texture),
        field('라인 색상', color, colorLabel), field('라인 굵기', width, widthLabel)),
      el('div', { class: 'wb-detail-actions' },
        el('button', { type: 'button', class: 'btn ghost', disabled: !existing, text: '글박스 지우기', onclick: () => apply(null) }),
        el('button', { type: 'button', class: 'btn primary', text: '글박스 적용', onclick: () => apply(cleanNarrationBox(value)) })));
  });
  if (onDismiss) {
    const sheet = document.querySelector('[aria-label="글박스 꾸미기"][role="dialog"]');
    const observer = new MutationObserver(() => {
      if (sheet?.isConnected) return;
      observer.disconnect();
      onDismiss();
    });
    observer.observe(document.body, { childList: true });
  }
}
