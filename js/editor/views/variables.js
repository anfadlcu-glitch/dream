// 변수 (고급): 호감도 같은 숫자, "폰 봤음" 같은 예/아니오 기억
import { el, confirmButton } from '../../reader/dom.js';
import { textInput, numberInput, selectBox, checkbox, field } from '../ui.js';
import { addVariable, variableUsage } from '../model.js?v=meteor1';

export function variablesView(ctx) {
  const story = ctx.story;
  const list = el('div', { class: 'cards' });

  for (const [id, v] of Object.entries(story.variables)) {
    const used = variableUsage(story, id);
    const card = el('section', { class: 'card' },
      el('div', { class: 'card-row' },
        el('span', { class: 'badge', text: v.type === 'flag' ? '☑ 예/아니오' : '# 숫자' }),
        el('code', { class: 'grow', text: `{$${id}}`, title: '시스템창 등에 이렇게 쓰면 값이 보여요' }),
        el('small', { class: 'hint', text: used ? `${used}곳에서 사용` : '사용 안 함' }),
      ),
      field('이름', textInput(v.label, (val) => { v.label = val; ctx.changed(); }, { placeholder: v.type === 'flag' ? '예: 폰 봤음' : '예: 하루 호감도' })),
    );
    if (v.type === 'flag') {
      card.append(checkbox(v.initial, (val) => { v.initial = val; ctx.changed(); }, '처음부터 "예"로 시작'));
    } else {
      const setNum = (key) => (val) => {
        if (val === '' || Number.isNaN(val)) delete v[key];
        else v[key] = val;
        ctx.changed();
      };
      card.append(
        el('div', { class: 'inline three' },
          field('처음 값', numberInput(v.initial ?? 0, setNum('initial'))),
          field('최소', numberInput(v.min, setNum('min'), { placeholder: '없음' })),
          field('최대', numberInput(v.max, setNum('max'), { placeholder: '없음' })),
        ),
        field('누구의 호감도?', selectBox(
          [{ value: '', label: '(캐릭터 없음)' }, ...Object.entries(story.characters).map(([cid, c]) => ({ value: cid, label: c.name }))],
          v.character ?? '',
          (val) => { if (val) v.character = val; else delete v.character; ctx.changed(); },
        ), '캐릭터를 고르면 바뀔 때 "이름 ♥ +5"처럼 보여요.'),
        checkbox(v.hidden, (val) => { if (val) v.hidden = true; else delete v.hidden; ctx.changed(); }, '숨기기 (바뀌어도 독자에게 안 보여요)'),
      );
    }
    card.append(el('div', { class: 'row-tools' }, confirmButton({ label: '삭제', confirmLabel: used ? '조건·효과가 깨질 수 있어요. 정말?' : '정말 삭제?', className: 'btn small ghost', onConfirm: () => {
      delete story.variables[id];
      ctx.changed();
      ctx.refresh();
    } })));
    list.append(card);
  }

  const add = (type) => () => {
    addVariable(story, type);
    ctx.changed();
    ctx.refresh({ focus: '.cards .card:last-child input[type=text]' });
  };
  return el('div', { class: 'view' },
    el('p', { class: 'view-intro', text: '분기를 만들 때 쓰는 값이에요. 숫자(호감도 등)는 선택지에서 더하거나 빼고, 예/아니오(기억)는 "폰 봤음"처럼 켜고 끌 수 있어요. 그다음 블록이나 선택지의 「보이는 조건」에서 사용하세요.' }),
    list,
    el('div', { class: 'inline' },
      el('button', { class: 'btn primary', type: 'button', text: '+ 숫자 (호감도 등)', onclick: add('number') }),
      el('button', { class: 'btn', type: 'button', text: '+ 예/아니오 기억', onclick: add('flag') }),
    ),
  );
}
