// 캐릭터 시트: 이름, 아바타 색, 메신저 표시 이름
import { el, avatar, confirmButton } from '../../reader/dom.js';
import { textInput, field, smallButton, toast } from '../ui.js';
import { addCharacter, removeCharacter, characterUsage, addAffection } from '../model.js';

export function charactersView(ctx) {
  const story = ctx.story;
  const list = el('div', { class: 'cards' });

  for (const [id, c] of Object.entries(story.characters)) {
    const preview = el('span', { class: 'char-preview' }, avatar(c));
    const refreshAvatar = () => preview.replaceChildren(avatar(c));
    const color = el('input', { type: 'color', 'aria-label': '아바타 색' });
    color.value = c.color ?? '#8a8a9a';
    color.addEventListener('input', () => { c.color = color.value; refreshAvatar(); ctx.changed(); });

    const messengerInput = textInput(c.messengerName, (v) => { c.messengerName = v; ctx.changed(); }, { placeholder: '비우면 이름과 같아요' });
    const affection = Object.entries(story.variables).find(([, v]) => v.character === id);
    const used = characterUsage(story, id);

    list.append(el('section', { class: 'card' },
      el('div', { class: 'card-row' }, preview, el('strong', { class: 'grow', text: c.name || '(이름 없음)' }), el('label', { class: 'color-pick' }, color, el('span', { text: '색' }))),
      field('이름', textInput(c.name, (v) => {
        // 메신저 이름을 따로 안 정했으면(이름과 같으면) 같이 바꿔 줌
        if (!c.messengerName || c.messengerName === c.name) {
          c.messengerName = v;
          messengerInput.value = v;
        }
        c.name = v;
        list.querySelector(`[data-name="${id}"]`)?.replaceChildren(v || '(이름 없음)');
        refreshAvatar();
        ctx.changed();
      })),
      field('메신저에 보이는 이름', messengerInput),
      el('div', { class: 'row-tools' },
        affection
          ? el('span', { class: 'badge', text: `♥ ${affection[1].label} 있음` })
          : smallButton('♥ 호감도 만들기', () => {
            addAffection(story, id);
            ctx.changed();
            ctx.refresh();
            toast('호감도 변수를 만들었어요. 선택지의 「호감도·기억 바꾸기」에서 쓸 수 있어요.');
          }),
        confirmButton({ label: '삭제', confirmLabel: used ? `${used}곳에서 쓰는 중. 정말?` : '정말 삭제?', className: 'btn small ghost', onConfirm: () => {
          removeCharacter(story, id);
          ctx.changed();
          ctx.refresh();
        } }),
      ),
    ));
    list.lastElementChild.querySelector('strong').dataset.name = id;
  }

  return el('div', { class: 'view' },
    el('p', { class: 'view-intro', text: '대사와 메신저에 나오는 인물이에요. 드림주(독자)는 따로 만들지 않아도 "나 (드림주)"로 고를 수 있어요.' }),
    list,
    el('button', { class: 'btn primary', type: 'button', text: '+ 캐릭터 추가', onclick: () => {
      addCharacter(story);
      ctx.changed();
      ctx.refresh({ focus: '.cards .card:last-child input[type=text]' });
    } }),
  );
}
