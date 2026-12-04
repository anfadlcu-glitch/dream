/**
 * 블록 하나를 고치는 카드
 *   [아이콘 종류]          [↑][↓][✕]
 *   (종류별 입력칸)
 *   ▸ 고급: 보이는 조건
 */
import { el, confirmButton } from '../../reader/dom.js';
import { textInput, textArea, selectBox, numberInput, fold, smallButton, iconButton, toast } from '../ui.js';
import { conditionEditor, effectsEditor } from './condition.js';
import { BLOCK_LABELS, moveItem, addScene, addCharacter, addEnding, sceneLabel } from '../model.js';
import { describeCondition } from '../rules.js';
import { SYSTEM_STYLES } from '../../engine/story.js';

const SYSTEM_NAMES = { status: '상태창', alert: '알림', quest: '퀘스트', warning: '경고' };
const PLACEHOLDER_HINT = '{이름}, {이름:은} 처럼 쓰면 드림주 이름이 들어가요';

export function speakerOptions(story, { blank = '— 누구? —', allowNew = true } = {}) {
  return [
    { value: '', label: blank },
    ...Object.entries(story.characters).map(([id, c]) => ({ value: id, label: c.name })),
    { value: 'me', label: '나 (드림주)' },
    ...(allowNew ? [{ value: '__new', label: '+ 새 캐릭터 만들기' }] : []),
  ];
}

export function sceneOptions(story, blankLabel) {
  return [
    { value: '', label: blankLabel },
    ...Object.keys(story.scenes).map((id) => ({ value: id, label: `${id === story.start ? '🏁 ' : ''}${sceneLabel(story, id)}` })),
    { value: '__new', label: '+ 새 장면 만들기' },
  ];
}

/** "+ 새 ~" 같은 특별한 값을 처리하고 실제 값을 돌려줌 */
function resolveNewScene(ctx, value, title) {
  if (value !== '__new') return value;
  const id = addScene(ctx.story, title?.trim().slice(0, 20));
  toast(`새 장면 「${sceneLabel(ctx.story, id)}」을 만들었어요. 위쪽 장면 목록에서 열 수 있어요.`);
  return id;
}
function resolveNewCharacter(ctx, value) {
  if (value !== '__new') return value;
  const id = addCharacter(ctx.story);
  toast('새 캐릭터를 만들었어요. 「캐릭터」 탭에서 이름을 바꿔 주세요.');
  return id;
}

export function blockCard(ctx, scene, index) {
  const block = scene.blocks[index];
  const info = BLOCK_LABELS[block.type] ?? { icon: '?', label: block.type };
  const condText = block.type !== 'goto' ? describeCondition(block.if, ctx.story) : '';

  const head = el('header', { class: 'blk-head' },
    el('span', { class: 'blk-type' }, el('span', { class: 'blk-icon', 'aria-hidden': 'true', text: info.icon }), info.label),
    condText ? el('span', { class: 'badge', text: `조건: ${condText}` }) : null,
    el('span', { class: 'blk-tools' },
      iconButton('↑', '위로', () => moveItem(scene.blocks, index, index - 1) && (ctx.changed(), ctx.refresh()), { disabled: index === 0 }),
      iconButton('↓', '아래로', () => moveItem(scene.blocks, index, index + 1) && (ctx.changed(), ctx.refresh()), { disabled: index === scene.blocks.length - 1 }),
      confirmButton({ label: '✕', confirmLabel: '삭제?', className: 'icon-btn del', onConfirm: () => {
        scene.blocks.splice(index, 1);
        ctx.changed();
        ctx.refresh();
      } }),
    ),
  );

  const body = el('div', { class: 'blk-body' });
  const editors = { narration, dialogue, choice, messenger, system, goto: gotoBlock, ending };
  if (editors[block.type]) editors[block.type](ctx, block, body);
  else body.append(el('p', { class: 'hint', text: '이 버전의 에디터에서는 고칠 수 없는 블록이에요. (백업 JSON에서 직접 고칠 수 있어요)' }));

  const card = el('article', { class: `blk blk-${block.type}`, 'data-block': index }, head, body);
  if (block.type !== 'goto') {
    card.append(fold(condText ? '보이는 조건 고치기' : '+ 조건 달기', conditionEditor(ctx, {
      get: () => block.if,
      set: (cond) => (cond ? (block.if = cond) : delete block.if),
    })));
  }
  return card;
}

function narration(ctx, block, body) {
  body.append(textArea(block.text, (v) => { block.text = v; ctx.changed(); }, { placeholder: `지문을 쓰세요. ${PLACEHOLDER_HINT}`, 'aria-label': '지문' }));
}

function dialogue(ctx, block, body) {
  const who = selectBox(speakerOptions(ctx.story), block.character ?? '', (v) => {
    block.character = resolveNewCharacter(ctx, v);
    ctx.changed();
    if (v === '__new' || !block.character) ctx.refresh();
    else who.classList.remove('missing');
  }, { 'aria-label': '말하는 사람', class: block.character ? '' : 'missing' });
  body.append(who, textArea(block.text, (v) => { block.text = v; ctx.changed(); }, { placeholder: '대사 (따옴표 없이)', 'aria-label': '대사' }));
}

function system(ctx, block, body) {
  body.append(
    el('div', { class: 'inline' },
      selectBox(SYSTEM_STYLES.map((s) => ({ value: s, label: SYSTEM_NAMES[s] })), block.style ?? 'status', (v) => { block.style = v; ctx.changed(); }, { 'aria-label': '시스템창 모양' }),
      textInput(block.title, (v) => { block.title = v || undefined; ctx.changed(); }, { placeholder: '제목 (비우면 기본 제목)', 'aria-label': '제목' }),
    ),
    textArea(block.text, (v) => { block.text = v; ctx.changed(); }, { placeholder: '내용. {$var1}처럼 쓰면 변수 값이 보여요', 'aria-label': '내용' }),
  );
}

function gotoBlock(ctx, block, body) {
  body.append(
    conditionEditor(ctx, {
      get: () => block.if,
      set: (cond) => (cond ? (block.if = cond) : delete block.if),
      emptyText: '조건 없음: 여기 오면 항상 이동해요',
      suffix: '이면',
    }),
    el('div', { class: 'inline goto-target' },
      el('span', { class: 'cond-word', text: '→ 이동할 장면' }),
      selectBox(sceneOptions(ctx.story, '— 장면 고르기 —'), block.scene ?? '', (v) => {
        block.scene = resolveNewScene(ctx, v);
        ctx.changed();
        if (v === '__new') ctx.refresh();
      }, { 'aria-label': '이동할 장면', class: block.scene ? '' : 'missing' }),
    ),
    el('p', { class: 'hint', text: '조건이 안 맞으면 이 블록은 건너뛰고 아래로 이어져요.' }),
  );
}

function ending(ctx, block, body) {
  const options = [
    { value: '', label: '— 엔딩 고르기 —' },
    ...Object.entries(ctx.story.endings).map(([id, e]) => ({ value: id, label: e.title || id })),
    { value: '__new', label: '+ 새 엔딩 만들기' },
  ];
  body.append(
    selectBox(options, block.endingId ?? '', (v) => {
      if (v === '__new') {
        block.endingId = addEnding(ctx.story);
        toast('새 엔딩을 만들었어요. 「엔딩」 탭에서 제목을 정해 주세요.');
        ctx.changed();
        ctx.refresh();
        return;
      }
      block.endingId = v;
      ctx.changed();
    }, { 'aria-label': '엔딩', class: block.endingId ? '' : 'missing' }),
    el('p', { class: 'hint', text: '여기까지 오면 이야기가 끝나고 엔딩 카드가 나와요.' }),
  );
}

function choice(ctx, block, body) {
  if (!Array.isArray(block.options)) block.options = [];
  body.append(textInput(block.prompt, (v) => { block.prompt = v || undefined; ctx.changed(); }, { placeholder: '질문 (선택 사항) 예: 어떻게 할까?', 'aria-label': '질문' }));

  block.options.forEach((option, i) => {
    const effectsText = (option.effects ?? []).map((e) => {
      const def = ctx.story.variables[e.set ?? e.add];
      if (!def) return null;
      if (def.type === 'flag') return `${def.label}: ${e.value ? '예' : '아니오'}`;
      if ('set' in e) return `${def.label} = ${e.value}`;
      return `${def.label} ${e.value >= 0 ? '+' : '−'}${Math.abs(e.value)}`;
    }).filter(Boolean).join(', ');
    const condText = describeCondition(option.if, ctx.story);

    const card = el('div', { class: 'opt' },
      el('div', { class: 'opt-head' },
        el('span', { class: 'opt-no', text: `${i + 1}` }),
        textInput(option.text, (v) => { option.text = v; ctx.changed(); }, { placeholder: '선택지 글', 'aria-label': `${i + 1}번 선택지 글` }),
        iconButton('↑', '위로', () => moveItem(block.options, i, i - 1) && (ctx.changed(), ctx.refresh()), { disabled: i === 0 }),
        confirmButton({ label: '✕', confirmLabel: '삭제?', className: 'icon-btn del', onConfirm: () => {
          block.options.splice(i, 1);
          ctx.changed();
          ctx.refresh();
        } }),
      ),
      el('div', { class: 'inline' },
        el('span', { class: 'cond-word', text: '→' }),
        selectBox(sceneOptions(ctx.story, '(이 장면에서 계속)'), option.goto ?? '', (v) => {
          option.goto = resolveNewScene(ctx, v, option.text);
          ctx.changed();
          if (v === '__new') ctx.refresh();
        }, { 'aria-label': '가는 곳' }),
      ),
      fold(effectsText ? `호감도·기억: ${effectsText}` : '+ 호감도·기억 바꾸기', effectsEditor(ctx, {
        get: () => option.effects,
        set: (effects) => (effects ? (option.effects = effects) : delete option.effects),
      })),
      fold(condText ? `보이는 조건: ${condText}` : '+ 조건 달기', conditionEditor(ctx, {
        get: () => option.if,
        set: (cond) => (cond ? (option.if = cond) : delete option.if),
        emptyText: '조건 없음: 항상 고를 수 있어요',
      })),
    );
    body.append(card);
  });
  body.append(smallButton('+ 선택지 추가', () => {
    block.options.push({ text: '', goto: '' });
    ctx.changed();
    ctx.refresh();
  }));
}

function messenger(ctx, block, body) {
  if (!Array.isArray(block.messages)) block.messages = [];
  body.append(textInput(block.room, (v) => { block.room = v; ctx.changed(); }, { placeholder: '대화방 이름 (예: 윤하루)', 'aria-label': '대화방 이름' }));
  const list = el('div', { class: 'msgs' });
  block.messages.forEach((msg, i) => {
    list.append(el('div', { class: `msg${msg.from === 'me' ? ' mine' : ''}` },
      el('div', { class: 'msg-head' },
        selectBox(speakerOptions(ctx.story, { blank: '— 보낸 사람 —' }), msg.from ?? '', (v) => {
          msg.from = resolveNewCharacter(ctx, v);
          ctx.changed();
          ctx.refresh();
        }, { 'aria-label': '보낸 사람', class: msg.from ? '' : 'missing' }),
        iconButton('↑', '위로', () => moveItem(block.messages, i, i - 1) && (ctx.changed(), ctx.refresh()), { disabled: i === 0 }),
        confirmButton({ label: '✕', confirmLabel: '삭제?', className: 'icon-btn del', onConfirm: () => {
          block.messages.splice(i, 1);
          ctx.changed();
          ctx.refresh();
        } }),
      ),
      textArea(msg.text, (v) => { msg.text = v; ctx.changed(); }, { rows: 1, placeholder: '메시지', 'aria-label': '메시지' }),
      fold('고급: 시간', el('div', { class: 'inline' },
        textInput(msg.time, (v) => { msg.time = v || undefined; ctx.changed(); }, { placeholder: '표시 시각 (예: 오후 3:41)', 'aria-label': '표시 시각' }),
        numberInput(typeof msg.delay === 'number' ? msg.delay / 1000 : '', (v) => {
          if (v === '' || Number.isNaN(v)) delete msg.delay;
          else msg.delay = Math.max(0, Math.round(v * 1000));
          ctx.changed();
        }, { step: '0.5', min: '0', placeholder: '기다림(초)', 'aria-label': '도착까지 기다리는 시간(초)' }),
      )),
    ));
  });
  body.append(list, smallButton('+ 메시지', () => {
    const last = block.messages[block.messages.length - 1];
    // 보통 대화는 번갈아 하니까, 마지막 사람과 반대쪽으로
    const other = Object.keys(ctx.story.characters)[0] ?? 'me';
    block.messages.push({ from: last ? (last.from === 'me' ? other : 'me') : other, text: '' });
    ctx.changed();
    ctx.refresh({ focus: `[data-block] .msgs .msg:last-child textarea` });
  }));
}
