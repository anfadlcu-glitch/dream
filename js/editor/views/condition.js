/**
 * 조건 만들기 / 효과 만들기 (드롭다운)
 *   만약 [하루 호감도] [50] [이상] 이면
 *   [하루 호감도] [+ 더하기] [5]
 */
import { el, confirmButton } from '../../reader/dom.js';
import { selectBox, numberInput, smallButton } from '../ui.js';
import { conditionToRows, rowsToCondition, effectsToRows, rowsToEffects } from '../rules.js';
import { OPERATORS } from '../../engine/conditions.js';

function varOptions(story) {
  return [
    { value: '', label: '— 고르기 —' },
    ...Object.entries(story.variables).map(([id, v]) => ({ value: id, label: `${v.type === 'flag' ? '☑' : '#'} ${v.label ?? id}` })),
  ];
}

function noVariables(ctx) {
  return [
    el('p', { class: 'hint', text: '먼저 「변수 (고급)」 탭이나 「캐릭터」 탭에서 호감도·기억을 만들어 주세요.' }),
    smallButton('변수 탭으로', () => ctx.go('variables')),
  ];
}

/**
 * @param get   () => 지금 조건
 * @param set   (새 조건) => void   (undefined = 조건 없음)
 */
export function conditionEditor(ctx, { get, set, emptyText = '조건 없음: 항상 보여요', suffix = '이면 보여요' }) {
  const box = el('div', { class: 'cond' });
  let { mode, rows, complex } = conditionToRows(get());
  const commit = () => {
    set(rowsToCondition(mode, rows, ctx.story));
    ctx.changed();
  };

  const draw = () => {
    box.replaceChildren();
    if (complex) {
      box.append(
        el('p', { class: 'hint', text: 'JSON으로 직접 쓴 복잡한 조건이 있어요. 여기서는 고칠 수 없어요.' }),
        confirmButton({ label: '조건 지우기', confirmLabel: '한 번 더 누르면 지워요', className: 'btn small', onConfirm: () => {
          complex = false;
          rows = [];
          commit();
          draw();
        } }),
      );
      return;
    }
    if (Object.keys(ctx.story.variables).length === 0) {
      box.append(...noVariables(ctx));
      return;
    }
    if (rows.length === 0) box.append(el('p', { class: 'hint', text: emptyText }));

    rows.forEach((row, i) => {
      const def = ctx.story.variables[row.var];
      const line = el('div', { class: 'cond-row' },
        el('span', { class: 'cond-word', text: i === 0 ? '만약' : mode === 'any' ? '또는' : '그리고' }),
      );
      line.append(selectBox(varOptions(ctx.story), row.var, (value) => {
        row.var = value;
        const next = ctx.story.variables[value];
        if (next?.type === 'flag') {
          row.op = 'is';
          row.value = true;
        } else {
          if (row.op === 'is') row.op = '>=';
          if (typeof row.value !== 'number') row.value = 0;
        }
        commit();
        draw();
      }, { 'aria-label': '변수' }));

      if (def?.type === 'flag') {
        line.append(selectBox([{ value: 'true', label: '예' }, { value: 'false', label: '아니오' }], String(row.value !== false), (value) => {
          row.value = value === 'true';
          commit();
        }, { 'aria-label': '예 또는 아니오' }));
      } else if (def) {
        line.append(
          numberInput(row.value, (value) => {
            row.value = value;
            commit();
          }, { 'aria-label': '숫자' }),
          selectBox(Object.entries(OPERATORS).map(([op, o]) => ({ value: op, label: o.label })), row.op, (value) => {
            row.op = value;
            commit();
          }, { 'aria-label': '비교 방법' }),
        );
      }
      line.append(el('button', { class: 'icon-btn', type: 'button', 'aria-label': '이 조건 지우기', text: '✕', onclick: () => {
        rows.splice(i, 1);
        commit();
        draw();
      } }));
      box.append(line);
    });
    if (rows.length) box.append(el('p', { class: 'cond-suffix', text: suffix }));

    const tools = el('div', { class: 'row-tools' }, smallButton('+ 조건 추가', () => {
      rows.push({ var: '', op: '>=', value: 0 });
      draw();
    }));
    if (rows.length > 1) {
      tools.append(selectBox([{ value: 'all', label: '모두 맞아야 함' }, { value: 'any', label: '하나만 맞아도 됨' }], mode, (value) => {
        mode = value;
        commit();
        draw();
      }, { 'aria-label': '조건 묶는 방법' }));
    }
    box.append(tools);
  };
  draw();
  return box;
}

/** 선택했을 때 바뀌는 것 (호감도 +5, 폰 봤음 = 예) */
export function effectsEditor(ctx, { get, set }) {
  const box = el('div', { class: 'cond' });
  let rows = effectsToRows(get());
  const commit = () => {
    const effects = rowsToEffects(rows, ctx.story);
    set(effects.length ? effects : undefined);
    ctx.changed();
  };

  const draw = () => {
    box.replaceChildren();
    if (Object.keys(ctx.story.variables).length === 0) {
      box.append(...noVariables(ctx));
      return;
    }
    if (rows.length === 0) box.append(el('p', { class: 'hint', text: '바뀌는 것 없음' }));
    rows.forEach((row, i) => {
      const def = ctx.story.variables[row.var];
      const line = el('div', { class: 'cond-row' });
      line.append(selectBox(varOptions(ctx.story), row.var, (value) => {
        row.var = value;
        if (ctx.story.variables[value]?.type === 'flag') {
          row.mode = 'set';
          row.value = true;
        } else if (typeof row.value !== 'number') {
          row.mode = 'add';
          row.value = 5;
        }
        commit();
        draw();
      }, { 'aria-label': '바꿀 변수' }));

      if (def?.type === 'flag') {
        line.append(selectBox([{ value: 'true', label: '→ 예로' }, { value: 'false', label: '→ 아니오로' }], String(row.value !== false), (value) => {
          row.value = value === 'true';
          commit();
        }, { 'aria-label': '예 또는 아니오' }));
      } else if (def) {
        line.append(
          selectBox([{ value: 'add', label: '+ 더하기' }, { value: 'sub', label: '− 빼기' }, { value: 'set', label: '= 로 바꾸기' }], row.mode, (value) => {
            row.mode = value;
            commit();
          }, { 'aria-label': '바꾸는 방법' }),
          numberInput(row.value, (value) => {
            row.value = value;
            commit();
          }, { 'aria-label': '숫자' }),
        );
      }
      line.append(el('button', { class: 'icon-btn', type: 'button', 'aria-label': '지우기', text: '✕', onclick: () => {
        rows.splice(i, 1);
        commit();
        draw();
      } }));
      box.append(line);
    });
    box.append(el('div', { class: 'row-tools' }, smallButton('+ 바뀌는 것 추가', () => {
      rows.push({ var: '', mode: 'add', value: 5 });
      draw();
    })));
  };
  draw();
  return box;
}
