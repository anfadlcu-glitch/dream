// 한 화면 모드의 대사 이름표: 지문 칸에 쓴 대사가 누구 말인지 표시 (블록 하나씩 · 작품 정보에서 한꺼번에)
import { el } from '../../reader/dom.js';
import { selectBox, field } from '../ui.js';
import { SPEAKER_MAX, cleanSpeaker, isSpoken } from '../../engine/speech.js?v=2';

/** 이 작품에서 이미 쓴 이름들 (많이 쓴 순서) */
export function speakerNames(story) {
  const count = new Map();
  for (const scene of Object.values(story.scenes ?? {})) for (const b of scene.blocks) {
    if (b.type === 'narration' && b.who && b.who !== 'me') count.set(b.who, (count.get(b.who) ?? 0) + 1);
  }
  for (const c of Object.values(story.characters ?? {})) if (c.name && !count.has(c.name)) count.set(c.name, 0);
  return [...count].sort((a, b) => b[1] - a[1]).map(([name]) => name);
}

function picker(story, block, changed) {
  const wrap = el('div', { class: 'speaker-tag' });
  const set = (who) => { if (who) block.who = who; else delete block.who; changed(); };
  const input = el('input', { type: 'text', maxlength: String(SPEAKER_MAX), placeholder: '새 이름', 'aria-label': '새 이름', hidden: true });
  const options = () => {
    const names = speakerNames(story);
    if (block.who && block.who !== 'me' && !names.includes(block.who)) names.push(block.who);
    return [{ value: '', label: '이름표 없음' }, { value: 'me', label: '나 (주인공, 오른쪽)' }, ...names.map((n) => ({ value: `n:${n}`, label: n })), { value: '+', label: '+ 새 이름' }];
  };
  const current = () => (!block.who ? '' : block.who === 'me' ? 'me' : `n:${block.who}`);
  const refill = () => { select.replaceChildren(...options().map((o) => el('option', { value: o.value, text: o.label }))); select.value = current(); };
  const select = selectBox(options(), current(), (v) => {
    input.hidden = v !== '+';
    if (v === '+') return input.focus();
    set(v.startsWith('n:') ? v.slice(2) : v);
  }, { 'aria-label': '이름표' });
  select.addEventListener('pointerdown', () => { if (select.value !== '+') refill(); });
  input.addEventListener('change', () => {
    const name = cleanSpeaker(input.value);
    if (!name) return;
    set(name === '나' ? 'me' : name);
    input.hidden = true;
    input.value = '';
    refill();
  });
  wrap.append(select, input);
  return wrap;
}

export const speakerTag = (ctx, block) => field('말하는 사람 (한 화면 모드 이름표)', picker(ctx.story, block, () => ctx.changed()));

/** 따옴표 대사를 순서대로 모아 이름표를 다는 목록 */
export function speakerList(ctx) {
  const story = ctx.story;
  const list = el('div', { class: 'speaker-list' });
  const box = el('details', { class: 'fold' }, el('summary', { text: '대사마다 이름표 달기' }), list);
  box.addEventListener('toggle', () => {
    if (!box.open || list.childElementCount) return;
    for (const scene of Object.values(story.scenes ?? {})) {
      const lines = scene.blocks.filter((b) => b.type === 'narration' && (isSpoken(b.text) || b.who));
      if (!lines.length) continue;
      list.append(el('strong', { text: scene.title || '장면' }), ...lines.map((b) => el('div', { class: 'speaker-row' }, el('p', { text: b.text }), picker(story, b, () => ctx.changed()))));
    }
    if (!list.childElementCount) list.append(el('p', { class: 'hint', text: '따옴표로 쓴 대사가 아직 없어요.' }));
  });
  return box;
}
