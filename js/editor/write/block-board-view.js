import { WIRE_LEVELS, WIRE_LOOKS } from '../../engine/wires.js?v=stg20';
import { BOX_TAG } from '../../engine/narration-box.js?v=2';
import { paintNarrationBox } from '../../reader/narration-box.js?v=2';
import { el } from '../../reader/dom.js';
import { blockSummary } from '../studio.js?v=stg20';
import { hasBackdrop } from '../backdrops.js?v=4';
import { backdropThumb } from '../views/stage-image.js?v=8';
import { visualBlockTitle } from './visual-blocks.js?v=stg20';

function tool(label, icon, run, disabled) {
  return el('button', {
    type: 'button', class: `wb-icon wb-${icon}`, 'aria-label': label, title: label,
    disabled, onclick: run,
  }, el('span', { 'aria-hidden': 'true' }));
}

export function boardSummary(u, story) {
  const b = u.block;
  if (!b) return u.raw;
  if (b.type === 'story_vn') return [`씬 ${b.scenes?.length ?? 0}개`, b.scenes?.[0]?.speaker || b.scenes?.[0]?.text].filter(Boolean).join(' · ');
  if (b.type === 'messenger') {
    const messages = b.messages?.filter((m) => typeof m.text === 'string' && m.text.trim()).length ?? 0;
    return [b.room || '이름 없는 채팅창', `메시지 ${messages}개`].join(' · ');
  }
  if (b.type === 'stage') return blockSummary(b, story).excerpt || u.raw;
  if (b.type === 'wires') return [WIRE_LOOKS[b.look], WIRE_LEVELS[b.level], b.title || b.prompt].filter(Boolean).join(' · ');
  if (b.type === 'inkdraw') return [b.surface === 'snow' ? '눈밭' : '창문', b.strokes?.length ? `선 ${b.strokes.length}개` : '아직 안 그렸어요', b.prompt].filter(Boolean).join(' · ');
  if (b.type === 'choice') return b.options?.map((o) => o.text).join(' / ') || '선택지 입력';
  if (b.type === 'dialogue') return [b.character === 'me' ? '나' : story.characters[b.character]?.name, b.text].filter(Boolean).join(' · ');
  return b.title || b.text || b.prompt || b.name || b.time || b.sfx || u.raw;
}

export function drawBoard(container, units, story, callbacks, selected, assets = {}) {
  const fragment = document.createDocumentFragment();
  units.forEach((u, index) => {
    if (u.type === 'scene') {
      fragment.append(el('button', { type: 'button', class: 'wb-scene', 'aria-label': `장면 이름 수정: ${u.raw}`,
        text: u.raw.replace(/^#+\s*/, ''), onclick: () => callbacks.detail(u) }));
      return;
    }
    const prose = u.type === 'narration';
    const visual = visualBlockTitle(u);
    const boxPrefix = prose ? u.raw.match(BOX_TAG)?.[0] ?? '' : '';
    const proseSource = u.raw.slice(boxPrefix.length);
    const plain = prose && !u.blocked && proseSource === u.block?.text;
    const canMove = (other, next) => !u.blocked && other && !other.blocked && other.sceneId === u.sceneId && !next?.block?.withPrevious;
    const tools = el('div', { class: 'wb-actions' },
      tool(`${u.label} 위로`, 'up', (e) => callbacks.move(index, -1, e), !canMove(units[index - 1], units[index + 1])),
      tool(`${u.label} 아래로`, 'down', (e) => callbacks.move(index, 1, e), !canMove(units[index + 1], units[index + 2])),
      tool(`${u.label} 미리보기`, 'preview', (e) => callbacks.preview(u, e), !u.anchor),
      tool(`${u.label} 삭제`, 'delete', () => callbacks.remove(index), u.blocked || !!units[index + 1]?.block?.withPrevious));
    const main = plain ? el('textarea', {
      class: 'wb-inline', 'aria-label': '지문 본문', rows: 1, spellcheck: false,
      onfocus: () => callbacks.select(u), oninput: (e) => callbacks.inline(u, boxPrefix + e.currentTarget.value, e.currentTarget),
      onblur: () => callbacks.reconcile(),
    }) : el('button', {
      type: 'button', class: prose ? 'wb-prose' : hasBackdrop(u.block) ? 'wb-edit wb-has-thumb' : 'wb-edit',
      'aria-label': visual || `${u.label} 상세 수정`, onclick: () => callbacks.detail(u),
    }, prose ? [
      el('span', { text: u.block.text }),
      u.block.fx || u.block.screenFx || u.block.sfx || visual === '효과글자 보며 고치기' ? el('span', { class: 'wb-caption',
        text: [visual ? '보며 고치기' : null, (visual === '효과글자 보며 고치기' ? u.raw.match(/\[(효과글자[^\]]+)\]/) : u.raw.match(/^\s*\[([^\]]+)\]/))?.[1], u.block.sfx ? '소리 적용됨' : ''].filter(Boolean).join(' · ') || '연출 적용됨' }) : null,
    ] : [
      hasBackdrop(u.block) ? backdropThumb({ assets }, u.block) : null,
      el('strong', { text: u.label }),
      el('span', { text: [visual ? '보며 고치기' : null, String(boardSummary(u, story)).replace(/\s+/g, ' ').trim() || '내용을 써 주세요'].filter(Boolean).join(' · ') }),
    ]);
    if (prose && u.block.box) paintNarrationBox(main, u.block.box);
    const stylePick = plain ? el('button', { class: 'line-btn wb-style-pick', type: 'button',
      text: '고른 글 꾸미기', hidden: true, onpointerdown: (e) => e.preventDefault(),
      onclick: () => callbacks.style(u, boxPrefix.length + main.selectionStart, boxPrefix.length + main.selectionEnd),
    }) : null;
    if (plain) {
      for (const type of ['select', 'pointerup', 'keyup', 'input']) main.addEventListener(type, () => {
        stylePick.hidden = !main.value.slice(main.selectionStart, main.selectionEnd).trim();
      });
      main.value = proseSource;
      main.style.setProperty('--wb-rows', String(Math.min(10, Math.max(1, u.raw.split(/\r\n|\n|\r/).length))));
    }
    const decorate = prose ? el('button', {
      type: 'button', class: 'line-btn wb-author-style', text: '꾸미기', 'aria-label': '지문 꾸미기',
      'aria-haspopup': 'dialog', onpointerdown: (event) => event.preventDefault(),
      onclick: () => callbacks.style(u, plain ? boxPrefix.length + main.selectionStart : null, plain ? boxPrefix.length + main.selectionEnd : null),
    }) : null;
    const boxPick = prose && !u.blocked ? el('button', {
      type: 'button', class: 'line-btn wb-box-trigger', text: '글박스 꾸미기',
      'aria-haspopup': 'dialog', onclick: () => callbacks.box(u),
    }) : null;
    fragment.append(el('article', { class: `wb-unit${prose ? ' wb-text-unit' : ''}${u.start === selected ? ' is-picked' : ''}`, 'data-from': u.start },
      main, decorate, stylePick, tools, boxPick));
  });
  if (!units.length) fragment.append(el('p', { class: 'wb-empty', text: '아래에서 지문, 대사, 채팅창을 넣고 시작해 보세요.' }));
  container.replaceChildren(fragment);
}

export function smallPreviewButton(label, icon, run) {
  const button = tool(label, icon, run, false);
  button.classList.add('wb-plain-action');
  return button;
}
