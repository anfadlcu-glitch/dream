import { el } from '../../reader/dom.js';
import { drawNotify } from '../../reader/blocks/notify.js';
import { CLOCK_TIME } from '../../engine/story.js?v=menu1';

export function notificationSource({ title, text, time }) {
  const chunks = [title.trim(), text.trim(), time.trim()];
  if (!chunks[0] || !chunks[1] || chunks.some(value => /[|\r\n]/.test(value)) || (chunks[2] && !CLOCK_TIME.test(chunks[2]))) return null;
  return '[알림: 카톡] ' + (chunks[2] ? chunks : chunks.slice(0, 2)).join(' | ');
}

export function notificationVisualFields(block) {
  const root = el('div');
  const preview = el('div');
  const edited = { title: block.title ?? '', text: block.text ?? '', time: block.time ?? '' };
  let dirty = false;
  const paint = () => {
    preview.replaceChildren();
    drawNotify({ ...block, ...edited }, { instant: true, text: s => s, character: () => ({ name: '' }), append: node => preview.append(node) });
  };
  for (const [key, label, placeholder] of [
    ['title', '보낸 사람', '보낸 사람 이름'],
    ['text', '알림 내용', '알림에 표시할 메시지'],
    ['time', '시간 (선택)', '17:05'],
  ]) {
    const input = el('input', { type: 'text', value: edited[key], placeholder });
    input.addEventListener('input', () => { edited[key] = input.value; dirty = true; paint(); });
    root.append(el('label', { class: 'doc-editor-field' }, el('span', { text: label }), input));
  }
  root.append(el('p', { class: 'hint', text: '보낸 사람과 내용을 입력해 주세요. 시간은 17:05 형식이며, | 문자는 쓸 수 없어요.' }), preview);
  paint();
  return { node: root, value: original => dirty ? notificationSource(edited) : original };
}
