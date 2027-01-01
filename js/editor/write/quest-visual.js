/**
 * 퀘스트 알림 보며 고치기: 위에는 독자가 보는 퀘스트 창, 아래 밝은 편집 카드에서
 * 양식(기본 · 홀로그램 · 영화 · 웹툰) · 제목 · 내용 · 표시 · 목표 · 보상 · 제한 · 실패 · 버튼을 고쳐요.
 * 고치는 대로 위 화면이 바로 바뀌어요. 아무것도 안 바꾸면 원고를 그대로 둬요.
 */
import { el } from '../../reader/dom.js';
import { drawNotice } from '../../reader/blocks/notice.js?v=stg20';
import { questScene } from '../../reader/blocks/quest-notice.js?v=stg20';
import { paintTools } from './paint-panel.js?v=ppr1';
import { takeHeadPaint, paintLine } from '../../engine/block-paint.js?v=ppr1';
import { QUEST_LOOKS, QUEST_LOOK_NAMES, QUEST_LIMITS, readQuestLine } from '../../engine/quest-notice.js?v=da2';

const HEAD = /^(\s*)\[공지\s*[:：]\s*퀘스트(?:\s*[·・,，]\s*([^\]]*?))?\s*\]\s*(.*)$/;
const FIELD = /^(목표|표시|보상|제한|실패|대사)\s*[:：]/;

/** 원고 → 고칠 거리 (퀘스트 공지 머리 줄이 아니면 null) */
export function readQuestSource(raw) {
  const { paint, lines: rows } = takeHeadPaint('quest', String(raw).split(/\r\n|\n|\r/));
  const head = (rows[0] ?? '').match(HEAD);
  if (!head) return null;
  const look = head[2] ? QUEST_LOOKS[head[2].replace(/\s/g, '')] ?? null : null;
  if (head[2] && !look) return null; // 모르는 양식 낱말: 원문 편집으로
  const sep = head[3].indexOf('|');
  const block = { look: look ?? 'basic', label: sep < 0 ? head[3].trim() : head[3].slice(0, sep).trim(), text: sep < 0 ? '' : head[3].slice(sep + 1).trim() };
  const extra = []; // 모르는 들여쓴 줄 (그대로 보존)
  const buttons = []; // { text, tail: [그 버튼 아래 줄들 (반응·-> #장면)] }
  let indent = '';
  for (const row of rows.slice(1)) {
    const t = row.trim();
    if (!t) continue;
    if (t.startsWith('?')) {
      buttons.push({ text: t.replace(/^\?\s*/, ''), tail: [] });
      continue;
    }
    if (buttons.length) { buttons.at(-1).tail.push(row); continue; }
    if (FIELD.test(t)) {
      if (!indent) indent = row.match(/^\s*/)[0];
      readQuestLine(block, t);
    } else extra.push(row);
  }
  block.goals ??= [];
  return { prefix: head[1], indent: indent || '  ', block, buttons, extra, paint };
}

/** 고친 모양 → 원고 */
export function writeQuestSource({ prefix = '', indent = '  ', block, buttons = [], extra = [], paint = {} }) {
  const clean = (v) => String(v ?? '').replace(/[\r\n|\]]/g, ' ').trim();
  const look = QUEST_LOOK_NAMES[block.look];
  const lines = [`${prefix}[공지: 퀘스트${look ? ` · ${look}` : ''}] ${clean(block.label)} | ${clean(block.text)}`];
  if (paintLine(paint)) lines.push(`${prefix}${indent}${paintLine(paint)}`);
  if (look) {
    if (clean(block.tag)) lines.push(`${indent}표시: ${clean(block.tag)}`);
    for (const goal of block.goals ?? []) if (clean(goal)) lines.push(`${indent}목표: ${clean(goal)}`);
    for (const [key, word] of [['reward', '보상'], ['limit', '제한'], ['fail', '실패'], ['line', '대사']]) if (clean(block[key])) lines.push(`${indent}${word}: ${clean(block[key])}`);
  }
  lines.push(...extra);
  for (const b of buttons) if (clean(b.text)) lines.push(`${prefix}? ${clean(b.text)}`, ...b.tail);
  return lines.join('\n');
}

const LOOK_ORDER = ['basic', 'holo', 'cinema', 'comic'];
const LOOK_LABELS = { basic: '기본', holo: 'A 홀로그램', cinema: 'B 영화 HUD', comic: 'C 웹툰 칸' };

/** 보며 고치기 화면 { node, value() } */
export function questVisualFields(raw) {
  const read = readQuestSource(raw);
  if (!read) return null;
  const { block, buttons } = read;
  let dirty = false;
  const stage = el('div', { class: 'qv-stage pt-stage' });
  const editor = el('div', { class: 'qv-card' });

  const tool = el('div', { class: 'pt-tool' });
  const root = el('div', { class: 'qv' });
  const color = paintTools('quest', { get: () => read.paint, set: (v) => { read.paint = v; dirty = true; }, redraw: () => layout(),
    look: () => block.look, nodes: () => /** @type {any} */ ([...stage.children]), stage: () => stage });
  const layout = () => {
    tool.replaceChildren(color.button('qv-small'));
    root.replaceChildren(...[tool, color.panel(), stage, editor].filter(Boolean));
    color.show();
  };
  const paint = () => {
    stage.replaceChildren();
    const ctx = {
      text: (t) => t, append: (n) => stage.append(n), stage, instant: true, reduceMotion: true, authorPreview: true,
      quiet: () => true, vars: {}, onChoose: () => {}, playOnce: () => {},
    };
    if (block.look === 'basic') drawNotice({ type: 'notice', style: 'quest', label: block.label, text: block.text }, ctx);
    else {
      // 독자가 처음 보는 화면 전체 연출 그대로 (상자 안에)
      const shown = { type: 'notice', style: 'quest', ...block, goals: block.goals.filter((g) => g.trim()) };
      const labels = buttons.map((b) => b.text.trim()).filter(Boolean);
      stage.append(questScene(shown, ctx, { framed: true, labels: labels.length ? labels : ['확인'] }));
    }
    // 미리보기 단추는 눌러도 넘어가지 않아요 (실제 선택은 독자 화면에서)
    for (const b of stage.querySelectorAll('button')) b.disabled = true;
    color.show();
  };
  const changed = () => { dirty = true; paint(); };

  const input = (label, value, onInput, { max = QUEST_LIMITS.field, area = false } = {}) => {
    const box = el(area ? 'textarea' : 'input', { class: 'qv-input', 'aria-label': label, placeholder: label, maxlength: String(max), rows: area ? '2' : null });
    box.value = value ?? '';
    box.addEventListener('input', () => { onInput(box.value); changed(); });
    return box;
  };
  const row = (label, ...kids) => el('div', { class: 'qv-row' }, el('span', { class: 'qv-label', text: label }), ...kids);
  const small = (text, onclick, extraClass = '') => el('button', { class: `qv-small${extraClass}`, type: 'button', text, onclick });

  const draw = () => {
    const styled = block.look !== 'basic';
    const lookPills = el('div', { class: 'qv-pills', role: 'radiogroup', 'aria-label': '양식' }, ...LOOK_ORDER.map((look) => el('button', {
      class: `qv-pill${block.look === look ? ' on' : ''}`, type: 'button', role: 'radio', 'aria-checked': String(block.look === look), text: LOOK_LABELS[look],
      onclick: () => { if (block.look === look) return; block.look = look; color.reset(); changed(); draw(); layout(); },
    })));
    const goals = el('div', { class: 'qv-list' }, ...block.goals.map((goal, i) => el('div', { class: 'qv-item' },
      input(`목표 ${i + 1}`, goal, (v) => { block.goals[i] = v; }, { max: QUEST_LIMITS.goal }),
      small('삭제', () => { block.goals.splice(i, 1); changed(); draw(); }, ' danger'))),
    block.goals.length < QUEST_LIMITS.goals ? small('+ 목표 추가', () => { block.goals.push('새 목표 (0/1)'); changed(); draw(); }) : null);
    const buttonList = el('div', { class: 'qv-list' }, ...buttons.map((b, i) => el('div', { class: 'qv-item' },
      input(`버튼 ${i + 1}`, b.text, (v) => { b.text = v; }, { max: 40 }),
      b.tail.length ? el('span', { class: 'qv-note', text: '반응·이동 있음' }) : null,
      small('삭제', () => { buttons.splice(i, 1); changed(); draw(); }, ' danger'))),
    buttons.length < QUEST_LIMITS.buttons ? small('+ 버튼 추가', () => { buttons.push({ text: buttons.length ? '거절한다' : '수락한다', tail: [] }); changed(); draw(); }) : null);
    editor.replaceChildren(...[
      row('양식', lookPills),
      row('제목', input('제목', block.label, (v) => { block.label = v; }, { max: 60 })),
      row('내용', input('내용', block.text, (v) => { block.text = v; }, { max: 300, area: true })),
      styled ? row('표시', input('작은 표시 (예: 긴급 · DAY 03 · #13화)', block.tag, (v) => { block.tag = v; }, { max: QUEST_LIMITS.tag })) : null,
      styled ? row('목표', goals) : null,
      styled ? row('보상', input('보상', block.reward, (v) => { block.reward = v; })) : null,
      styled ? row('제한', input('제한 시간', block.limit, (v) => { block.limit = v; })) : null,
      styled ? row('실패', input('실패하면', block.fail, (v) => { block.fail = v; })) : null,
      styled ? row('대사', input('아래 자막·말풍선 (선택)', block.line, (v) => { block.line = v; }, { max: QUEST_LIMITS.line })) : null,
      styled ? row('버튼', buttonList) : null,
      el('p', { class: 'qv-hint', text: styled
        ? '목표 끝에 (0/1)처럼 쓰면 진행 숫자가 보이고, (1/1)이면 체크돼요. 버튼이 있으면 독자가 눌러야 다음으로 넘어가고, 없으면 [확인]으로 닫아요. 지나간 뒤에는 글 사이에 작은 카드로 남아요.'
        : '기본 창에는 목표·보상 칸과 버튼이 없어요. 원래 있던 버튼은 창 아래 선택지로 남아요.' }),
    ].filter(Boolean));
  };

  draw();
  paint();
  layout();
  return {
    node: root,
    value: () => (dirty ? writeQuestSource(read) : raw),
  };
}
