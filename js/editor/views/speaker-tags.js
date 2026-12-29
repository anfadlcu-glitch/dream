// 한 화면 모드의 대사 이름표: 지문 칸에 쓴 대사가 누구 말인지 표시 (블록 하나씩 · 작품 정보에서 한꺼번에)
import { el } from '../../reader/dom.js';
import { checkbox, selectBox, field } from '../ui.js';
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

function picker(story, block, changed, onName = null) {
  const wrap = el('div', { class: 'speaker-tag' });
  const set = (who) => { if (who) block.who = who; else delete block.who; changed(); };
  const input = el('input', { type: 'text', maxlength: String(SPEAKER_MAX), placeholder: '새 이름', 'aria-label': '새 이름', hidden: true });
  const options = () => {
    const names = speakerNames(story);
    if (block.who && block.who !== 'me' && !names.includes(block.who)) names.push(block.who);
    return [{ value: '', label: '이름표 없음' }, { value: 'me', label: '나 (드림주 이름)' }, ...names.map((n) => ({ value: `n:${n}`, label: n })), { value: '+', label: '+ 새 이름' }];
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
    onName?.();
  });
  wrap.append(select, input);
  wrap.addEventListener('names', refill);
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
      list.append(el('strong', { text: scene.title || '장면' }), ...lines.map((b) => el('div', { class: 'speaker-row' }, el('p', { text: b.text }), picker(story, b, () => ctx.changed(), () => { for (const tag of list.querySelectorAll('.speaker-tag')) tag.dispatchEvent(new Event('names')); }))));
    }
    if (!list.childElementCount) list.append(el('p', { class: 'hint', text: '따옴표로 쓴 대사가 아직 없어요.' }));
  });
  return box;
}

/** 혼자 뜨는 짧은 지문으로 볼 길이 */
const THOUGHT_MAX = 90;
/** 짧은 지문 중에서 속으로 하는 생각을 골라 흐리게 (글 꾸미기의 회색 글씨와 같아요) */
export function thoughtList(ctx) {
  const list = el('div', { class: 'thought-list' });
  const box = el('details', { class: 'fold' }, el('summary', { text: '혼잣말 골라서 흐리게' }), list);
  box.addEventListener('toggle', () => {
    if (!box.open || list.childElementCount) return;
    for (const scene of Object.values(ctx.story.scenes ?? {})) {
      const lines = scene.blocks.filter((b) => b.type === 'narration' && b.text && !b.who && !isSpoken(b.text) && !['notepad', 'official'].includes(b.format?.layout)
        && (b.text.length <= THOUGHT_MAX || b.format?.tone === 'gray'));
      if (!lines.length) continue;
      list.append(el('strong', { text: scene.title || '장면' }), ...lines.map((b) => checkbox(b.format?.tone === 'gray', (on) => {
        const { tone, ...rest } = b.format ?? {};
        const format = on ? { ...rest, tone: 'gray' } : rest;
        if (Object.keys(format).length) b.format = format;
        else delete b.format;
        ctx.changed();
      }, b.text)));
    }
    if (!list.childElementCount) list.append(el('p', { class: 'hint', text: '혼자 뜨는 짧은 지문이 아직 없어요.' }));
  });
  return box;
}
