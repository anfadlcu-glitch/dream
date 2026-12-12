// 엔딩 목록 (엔딩 도감에 나오는 순서)
import { el, confirmButton } from '../../reader/dom.js';
import { textInput, textArea, selectBox, field, iconButton } from '../ui.js';
import { addEnding, endingUsage, moveItem } from '../model.js?v=meteor1';

const KINDS = [
  { value: 'true', label: 'TRUE (진엔딩)' },
  { value: 'happy', label: 'HAPPY' },
  { value: 'normal', label: 'NORMAL' },
  { value: 'bad', label: 'BAD' },
];

function reorder(story, from, to) {
  const entries = Object.entries(story.endings);
  if (!moveItem(entries, from, to)) return false;
  story.endings = Object.fromEntries(entries);
  return true;
}

export function endingsView(ctx) {
  const story = ctx.story;
  const ids = Object.keys(story.endings);
  const list = el('div', { class: 'cards' });

  ids.forEach((id, i) => {
    const e = story.endings[id];
    const used = endingUsage(story, id);
    list.append(el('section', { class: 'card' },
      el('div', { class: 'card-row' },
        el('span', { class: 'opt-no', text: `${i + 1}` }),
        el('strong', { class: 'grow', text: used ? `엔딩 블록 ${used}곳에서 사용` : '⚠ 아직 쓰는 곳이 없어요' }),
        iconButton('↑', '위로', () => reorder(story, i, i - 1) && (ctx.changed(), ctx.refresh()), { disabled: i === 0 }),
        iconButton('↓', '아래로', () => reorder(story, i, i + 1) && (ctx.changed(), ctx.refresh()), { disabled: i === ids.length - 1 }),
      ),
      field('엔딩 제목', textInput(e.title, (v) => { e.title = v; ctx.changed(); })),
      field('종류', selectBox(KINDS, e.kind ?? 'normal', (v) => { e.kind = v; ctx.changed(); })),
      field('한 줄 설명 (도감에 보여요)', textArea(e.description, (v) => { e.description = v; ctx.changed(); })),
      el('div', { class: 'row-tools' }, confirmButton({ label: '삭제', confirmLabel: used ? '엔딩 블록이 빈칸이 돼요. 정말?' : '정말 삭제?', className: 'btn small ghost', onConfirm: () => {
        delete story.endings[id];
        ctx.changed();
        ctx.refresh();
      } })),
    ));
  });

  return el('div', { class: 'view' },
    el('p', { class: 'view-intro', text: '여기 적힌 순서대로 엔딩 도감에 번호가 붙어요. 장면에 「엔딩」 블록을 넣어 연결하세요.' }),
    list,
    el('button', { class: 'btn primary', type: 'button', text: '+ 엔딩 추가', onclick: () => {
      addEnding(story);
      ctx.changed();
      ctx.refresh({ focus: '.cards .card:last-child input' });
    } }),
  );
}
