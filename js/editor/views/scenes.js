/**
 * 장면 탭: 장면 고르기 → 블록 목록 (노션처럼 위에서 아래로)
 */
import { el, confirmButton } from '../../reader/dom.js';
import { textInput, selectBox, smallButton, toast } from '../ui.js';
import { blockCard, sceneOptions } from './blocks.js';
import { BLOCK_LABELS, GENRE_INFO, blockMenu, newBlock, addScene, removeScene, sceneUsage, sceneLabel } from '../model.js';
import { openPasteSheet } from './paste.js';

/** 블록 종류 고르는 줄. 누르면 그 자리에 블록 추가 */
function insertMenu(ctx, scene, at, { open = false } = {}) {
  const wrap = el('div', { class: `insert${open ? ' open' : ''}` });
  const chip = (type) => {
    const info = BLOCK_LABELS[type];
    return el('button', {
      class: 'chip', type: 'button', onclick: () => {
        scene.blocks.splice(at, 0, newBlock(type, ctx.story));
        ctx.changed();
        ctx.refresh({ focus: `[data-block="${at}"] textarea, [data-block="${at}"] select, [data-block="${at}"] input` });
      },
    }, el('span', { 'aria-hidden': 'true', text: info.icon }), info.label);
  };
  // 기본 블록 → 장르 추천 블록 → (접힌) 나머지 블록
  const genre = ctx.story.meta.genre ?? 'free';
  const menu = blockMenu(genre);
  const group = (label, types, cls = '') => el('div', { class: `chip-group ${cls}` },
    el('span', { class: 'chip-group-label', text: label }),
    el('div', { class: 'chips', role: 'group', 'aria-label': label }, types.map(chip)));
  const chips = el('div', { class: 'chips-panel' }, group('기본', menu.basic));
  if (menu.recommended.length) {
    const info = GENRE_INFO[genre];
    chips.append(group(`${info.icon} ${info.label} 추천`, menu.recommended, 'recommended'));
    const rest = group('다른 장르 블록', menu.others, 'others');
    rest.hidden = true;
    const more = el('button', { class: 'more-blocks', type: 'button', 'aria-expanded': 'false', text: `블록 모두 보기 (+${menu.others.length}) ▾`, onclick: () => {
      rest.hidden = !rest.hidden;
      more.setAttribute('aria-expanded', String(!rest.hidden));
      more.textContent = rest.hidden ? `블록 모두 보기 (+${menu.others.length}) ▾` : '접기 ▴';
    } });
    chips.append(more, rest);
  } else {
    chips.append(group('연출·장르 블록', menu.others));
  }
  if (open) {
    wrap.append(el('p', { class: 'insert-label', text: '블록 추가' }), chips);
  } else {
    const toggle = el('button', { class: 'insert-btn', type: 'button', 'aria-label': `${at + 1}번째 자리에 블록 추가`, text: '+', onclick: () => {
      wrap.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(wrap.classList.contains('open')));
    } });
    wrap.append(toggle, chips);
  }
  return wrap;
}

export function scenesView(ctx) {
  const story = ctx.story;
  if (!story.scenes[ctx.state.sceneId]) ctx.state.sceneId = story.start in story.scenes ? story.start : Object.keys(story.scenes)[0];
  const sceneId = ctx.state.sceneId;
  const scene = story.scenes[sceneId];

  const picker = el('div', { class: 'scene-picker' },
    selectBox(Object.keys(story.scenes).map((id) => ({ value: id, label: `${id === story.start ? '🏁 ' : ''}${sceneLabel(story, id)}` })), sceneId, (v) => ctx.go('scenes', v), { 'aria-label': '장면 고르기' }),
    smallButton('+ 장면', () => {
      const id = addScene(story);
      ctx.changed();
      ctx.go('scenes', id);
    }),
  );

  const usage = sceneUsage(story, sceneId);
  const head = el('section', { class: 'card scene-head' },
    el('label', { class: 'ed-field' },
      el('span', { class: 'ed-label', text: '장면 제목' }),
      textInput(scene.title, (v) => { scene.title = v; ctx.changed(); }, { placeholder: '예: 1. 비 오는 날' }),
    ),
    el('p', { class: 'hint', text: sceneId === story.start ? '🏁 이야기가 시작되는 장면이에요.' : usage.length ? `여기서 이 장면으로 와요: ${usage.join(', ')}` : '⚠ 아직 어디에서도 이 장면으로 오지 않아요.' }),
    el('div', { class: 'row-tools' },
      sceneId === story.start ? null : smallButton('🏁 시작 장면으로', () => {
        story.start = sceneId;
        ctx.changed();
        ctx.refresh();
      }),
      smallButton('📋 원고 붙여넣기', () => openPasteSheet(ctx, sceneId)),
      smallButton('▶ 이 장면부터 미리보기', () => ctx.openPreview({ sceneId })),
      Object.keys(story.scenes).length > 1
        ? confirmButton({ label: '장면 삭제', confirmLabel: usage.length ? '연결도 끊겨요. 정말?' : '정말 삭제?', className: 'btn small ghost', onConfirm: () => {
          const title = sceneLabel(story, sceneId);
          removeScene(story, sceneId);
          ctx.changed();
          toast(`「${title}」 장면을 지웠어요`);
          ctx.go('scenes', story.start);
        } })
        : null,
    ),
  );

  const list = el('div', { class: 'blocks' });
  scene.blocks.forEach((_, i) => {
    list.append(insertMenu(ctx, scene, i), blockCard(ctx, scene, i));
  });
  list.append(insertMenu(ctx, scene, scene.blocks.length, { open: true }));

  const next = el('section', { class: 'card scene-next' },
    el('label', { class: 'ed-field' },
      el('span', { class: 'ed-label', text: '이 장면이 끝나면 →' }),
      selectBox(sceneOptions(story, '(없음)'), scene.next ?? '', (v) => {
        if (v === '__new') {
          scene.next = addScene(story);
          ctx.changed();
          ctx.refresh();
          return;
        }
        if (v) scene.next = v;
        else delete scene.next;
        ctx.changed();
      }, { 'aria-label': '다음 장면' }),
      el('small', { class: 'hint', text: '선택지·장면 이동·엔딩으로 끝나지 않는 장면이라면 여기서 다음 장면을 골라 주세요.' }),
    ),
  );

  return el('div', { class: 'view scenes-view' }, picker, head, list, next);
}
