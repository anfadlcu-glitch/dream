/** 고급 편집: 장면 검색 옆에 블록 순서를 두고, 선택한 블록의 입력칸만 열어요. */
import { el, confirmButton } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';
import { textInput, selectBox, smallButton, toast, fold } from '../ui.js';
import { blockCard, sceneOptions } from './blocks.js?v=meteor1';
import { pairedWithPrevious } from '../../engine/block-pair.js?v=cinema1';
import { BLOCK_LABELS, GENRE_INFO, blockMenu, newBlock, addScene, removeScene, sceneUsage, sceneLabel } from '../model.js?v=meteor1';
import { blockSummary, indexLabel, sceneRows, studioMatches } from '../studio.js?v=meteor1';
import { openPasteSheet } from './paste.js?v=meteor1';

function addFromLibrary(ctx, scene, at) {
  const menu = blockMenu(ctx.story.meta.genre);
  const recommend = GENRE_INFO[ctx.story.meta.genre]?.label ?? '이 작품';
  const list = el('div', { class: 'studio-library-results' });
  const total = el('p', { class: 'hint studio-library-count', 'aria-live': 'polite' });
  const empty = el('p', { class: 'hint', text: '이 이름의 블록은 없어요. “선택지”, “사진”, “소리”처럼 찾아보세요.' });
  const input = textInput('', render, { type: 'search', placeholder: '예: 선택지, 메신저, 효과음', 'aria-label': '블록 이름 검색' });
  const groups = [['기본 블록', menu.basic], [`${recommend} 추천`, menu.recommended], ['다른 화면·연출', menu.others]];
  const close = openSheet('블록 추가', () => [
    el('p', { class: 'hint', text: `${at + 1}번 자리에 넣어요. 뒤에 있는 블록은 한 칸씩 밀려요.` }),
    input, total, list,
  ]);
  function render() {
    const query = input.value.trim();
    let count = 0;
    list.replaceChildren(...groups.flatMap(([label, types], i) => {
      const shown = types.filter((type) => studioMatches(query, type, BLOCK_LABELS[type]?.label, label));
      count += shown.length;
      if (!shown.length) return [];
      const grid = el('div', { class: 'studio-library-grid' }, shown.map((type) => el('button', {
        class: 'studio-library-choice', type: 'button', onclick: () => {
          scene.blocks.splice(at, 0, newBlock(type, ctx.story));
          close();
          ctx.changed();
          ctx.selectBlock(at, { edit: true });
        },
      }, el('span', { 'aria-hidden': 'true', text: BLOCK_LABELS[type].icon }), BLOCK_LABELS[type].label)));
      if (i === 2 && !query) return [fold(`다른 화면·연출 ${shown.length}개`, grid)];
      return [el('section', { class: 'studio-library-group' }, el('h3', { text: label }), grid)];
    }));
    total.textContent = query ? `블록 ${count}개 검색됨` : `선택 가능한 블록 ${count}개`;
    if (!count) list.append(empty);
  }
  render();
}

function sceneNavigator(ctx, sceneId, { onChoose, onAdd }) {
  const story = ctx.story;
  const list = el('ol', { class: 'studio-scene-list', 'aria-label': '장면 목록' });
  const count = el('p', { class: 'hint studio-scene-count', 'aria-live': 'polite' });
  const search = textInput(ctx.state.sceneSearch, (value) => {
    ctx.state.sceneSearch = value;
    draw(value);
  }, { type: 'search', placeholder: '장면 제목 검색', 'aria-label': '장면 검색' });
  function draw(query) {
    const matches = sceneRows(story, query);
    count.textContent = `장면 ${matches.length}개`;
    list.replaceChildren(...matches.map((row) => el('li', {},
      el('button', {
        type: 'button', class: 'studio-scene-choice', 'data-scene-choice': row.id,
        'aria-current': row.id === sceneId ? 'true' : null, onclick: () => onChoose(row.id),
      }, el('span', { class: 'studio-scene-number', 'aria-hidden': 'true', text: indexLabel(row.index) }),
      el('span', { class: 'studio-scene-choice-text' },
        el('strong', { text: row.label }),
        el('small', { text: `${row.start ? '시작 · ' : ''}블록 ${row.count}개` }))))));
    if (!matches.length) list.append(el('li', { class: 'hint studio-search-empty', text: '검색에 맞는 장면이 없어요.' }));
  }
  draw(search.value);
  return el('div', { class: 'studio-scene-nav' },
    el('div', { class: 'studio-section-heading' },
      el('h2', { text: '장면 목록' }), smallButton('장면 추가', onAdd)),
    search, count, list);
}

export function scenesView(ctx) {
  const story = ctx.story;
  const sceneId = ctx.state.sceneId;
  const scene = story.scenes[sceneId];
  const order = Object.keys(story.scenes).indexOf(sceneId);
  const usage = sceneUsage(story, sceneId).filter((source) => source !== '시작 장면');
  const current = ctx.state.blockIndex;

  function addNewScene() {
    const id = addScene(story);
    ctx.state.sceneSearch = '';
    ctx.changed();
    ctx.go('scenes', id);
    ctx.focusStudio('input[aria-label="장면 제목"]');
  }

  const rail = el('aside', { class: 'studio-scene-rail', 'aria-label': '장면 탐색' },
    sceneNavigator(ctx, sceneId, { onChoose: (id) => ctx.go('scenes', id), onAdd: addNewScene }));
  const quick = smallButton(`장면 ${order + 1}/${Object.keys(story.scenes).length} 찾기`, () => {
    openSheet('장면 찾기', (close) => [sceneNavigator(ctx, sceneId, {
      onChoose: (id) => { close(); ctx.go('scenes', id); },
      onAdd: () => { close(); addNewScene(); },
    })]);
  }, { class: 'btn small studio-scene-mobile', 'aria-haspopup': 'dialog' });

  const controls = el('div', { class: 'row-tools' },
    smallButton('원고 붙여넣기', () => openPasteSheet(ctx, sceneId)),
    smallButton('이 장면 처음부터', (event) => ctx.startPreview({ sceneId }, event)),
    sceneId === story.start ? null : smallButton('시작 장면으로 지정', () => {
      story.start = sceneId;
      ctx.changed();
      ctx.refresh();
    }),
    Object.keys(story.scenes).length > 1 ? confirmButton({
      label: '장면 삭제', confirmLabel: usage.length ? '연결도 끊겨요. 정말?' : '정말 삭제?',
      className: 'btn small ghost', onConfirm: () => {
        const title = sceneLabel(story, sceneId);
        removeScene(story, sceneId);
        ctx.changed();
        toast(`「${title}」 장면을 지웠어요`);
        ctx.go('scenes', story.start);
      },
    }) : null,
  );
  const head = el('section', { class: 'studio-scene-head card' },
    el('div', { class: 'studio-section-heading' },
      el('p', { class: 'studio-kicker', text: `장면 ${indexLabel(order)}${sceneId === story.start ? ' · 시작' : ''}` }), quick),
    el('label', { class: 'ed-field studio-title-field' },
      el('span', { class: 'ed-label', text: '장면 제목' }),
      textInput(scene.title, (value) => { scene.title = value; ctx.changed(); }, { placeholder: '장면 제목', 'aria-label': '장면 제목' }),
    ),
    el('p', { class: 'hint', text: sceneId === story.start ? '독자가 이 장면에서 이야기를 시작해요.'
      : usage.length === 0 ? '아직 이 장면으로 이어지는 길이 없어요.' : `${usage.length}곳에서 이 장면으로 와요.` }),
    fold('장면 설정 및 연결', el('div', { class: 'studio-scene-settings' }, controls,
      usage.length ? el('ul', { class: 'studio-usage' }, usage.map((item) => el('li', { text: item }))) : null,
    )),
  );

  const timeline = el('ol', { class: 'studio-timeline', 'aria-label': '이 장면의 블록 순서' });
  scene.blocks.forEach((block, index) => {
    const opened = index === current;
    const summary = blockSummary(block, story);
    const item = el('li', { class: `studio-block-row${opened ? ' is-current' : ''}`, 'data-outline': index, 'data-paired': String(pairedWithPrevious(scene.blocks, index)) },
      el('button', {
        class: 'studio-block-toggle', type: 'button', 'aria-expanded': String(opened), 'aria-label': `${index + 1}번 ${summary.label} ${opened ? '접기' : '편집'}`,
        onclick: () => ctx.selectBlock(opened ? -1 : index, { outline: index }),
      }, el('span', { class: 'studio-block-number', 'aria-hidden': 'true', text: indexLabel(index) }),
      el('span', { class: 'studio-block-label' },
        el('strong', {}, summary.label, el('span', { class: 'studio-pair-mark', text: '앞과 함께' })),
        el('small', { class: 'studio-block-excerpt', text: summary.excerpt || summary.meta || '내용 없음' })),
      summary.meta && summary.excerpt ? el('span', { class: 'studio-block-meta', text: summary.meta }) : null,
      el('span', { class: 'studio-block-arrow', 'aria-hidden': 'true' })),
    );
    if (opened) item.append(el('div', { class: 'studio-block-expanded' },
      blockCard(ctx, scene, index, { studio: true }),
      el('div', { class: 'row-tools studio-block-actions' },
        smallButton('이 블록부터 미리보기', (event) => ctx.startPreview({ sceneId, blockIndex: index, forceBlock: true }, event)),
        smallButton('이 블록 앞에 추가', () => addFromLibrary(ctx, scene, index)),
        smallButton('이 블록 뒤에 추가', () => addFromLibrary(ctx, scene, index + 1)),
      )));
    timeline.append(item);
  });
  const list = el('section', { class: 'studio-blocks-work' },
    el('div', { class: 'studio-section-heading' },
      el('div', {}, el('h2', { text: '블록 순서' }), el('p', { class: 'hint', text: `블록 ${scene.blocks.length}개 · 한 번에 하나씩 편집` })),
      smallButton('블록 추가', () => addFromLibrary(ctx, scene, scene.blocks.length), { class: 'btn small primary', 'aria-haspopup': 'dialog' })),
    scene.blocks.length ? timeline : el('div', { class: 'card studio-empty' },
      el('p', { text: '아직 이 장면에 블록이 없어요.' }),
      smallButton('원고 붙여넣기', () => openPasteSheet(ctx, sceneId))),
  );

  const next = el('section', { class: 'card studio-scene-flow' },
    el('h2', { text: '장면 끝 연결' }),
    el('label', { class: 'ed-field' },
      el('span', { class: 'ed-label', text: '기본으로 이어질 장면' }),
      selectBox(sceneOptions(story, '(없음)'), scene.next ?? '', (value) => {
        if (value === '__new') {
          scene.next = addScene(story);
          ctx.changed();
          ctx.refresh();
          return;
        }
        if (value) scene.next = value;
        else delete scene.next;
        ctx.changed();
      }, { 'aria-label': '다음 장면' }),
      el('small', { class: 'hint', text: '이미 선택지, 장면 이동 또는 엔딩으로 끝나면 기본 연결을 따로 고르지 않아도 돼요.' }),
    ),
    smallButton('흐름 점검 열기', () => ctx.go('check')),
  );
  return el('div', { class: 'studio-scene-layout' }, rail, el('div', { class: 'view studio-scene-work' }, head, list, next));
}
