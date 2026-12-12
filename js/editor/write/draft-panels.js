import { el } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';
import { draftScenes, sceneAtCaret, sceneCards } from './draft-review.js?v=meteor1';

const ISSUE_LABELS = { blocking: '발행 전 해결', syntax: '문법 오류', suggestion: '검토 권장' };

function issueList(items, onJump, close) {
  const batch = 30;
  let shown = 0;
  const list = el('ul', { class: 'w-review-list' });
  const more = el('button', { class: 'btn ghost small w-review-more', type: 'button', text: '점검 항목 더 보기' });
  const fill = () => {
    list.append(...items.slice(shown, shown + batch).map((item) => el('li', { class: 'w-review-row' },
      el('span', { class: `w-review-level is-${item.level}`, text: ISSUE_LABELS[item.level] }),
      el('p', { text: item.message }),
      item.line ? el('button', {
        class: 'btn ghost small w-review-jump', type: 'button', text: `${item.line}줄 보기`,
        'aria-label': `원고 ${item.line}번째 줄로 가기`,
        onclick: () => { close(); onJump(item.line); },
      }) : null)));
    shown += batch;
    more.hidden = shown >= items.length;
  };
  more.addEventListener('click', fill);
  fill();
  return [list, more];
}

export function openDraftReview({ result, onJump }) {
  const panels = [
    ['갈래와 엔딩', result.branching, '선택지나 엔딩 연결에서 확인된 문제가 없어요.'],
    ['모바일 읽기', result.density, '긴 지문·말풍선·선택지에서 별도로 표시할 곳이 없어요.'],
    ['문법과 원고', result.syntax, '원고와 데이터에서 추가로 확인된 문제가 없어요.'],
  ];
  const ranges = result.stats;
  return openSheet('발행 전 점검', (close) => [
    el('p', {
      class: 'w-review-summary',
      text: result.blocking ? `발행 전에 해결할 오류 ${result.blocking}건` : '지금 발행을 막는 오류는 없어요.',
    }),
    el('p', { class: 'hint', text: '기존 엔진이 오류로 표시하는 항목만 발행을 막아요. 모바일 제안과 경고는 작품을 막지 않아요.' }),
    ranges ? el('p', { class: 'hint', text: ranges.truncated
      ? `${ranges.statesExplored.toLocaleString('ko-KR')}가지 진행 상태까지 확인했어요. 아직 탐색하지 못한 경로가 있어요.`
      : `엔딩 도달 ${ranges.reachedEndings.length} / ${ranges.totalEndings} · 진행 상태 ${ranges.statesExplored.toLocaleString('ko-KR')}가지 확인` }) : null,
    el('div', { class: 'w-review-panels' }, panels.map(([title, items, empty]) =>
      el('details', { class: 'w-review-panel' },
        el('summary', {}, el('strong', { text: title }), el('small', { text: `${items.length}건` })),
        el('div', { class: 'w-review-panel-body' }, items.length ? issueList(items, onJump, close) : el('p', { class: 'hint', text: empty }))))),
  ].filter(Boolean));
}

export function openSceneDirection({ parsed, source, caret, onJump, onPreview }) {
  const scenes = draftScenes(parsed, source);
  const current = sceneAtCaret(scenes, source, caret);
  const picker = el('select', { class: 'w-direction-select', 'aria-label': '장면 연출에서 볼 장면' }, scenes.map(({ id, name }) =>
    el('option', { value: id, text: name, selected: id === current?.id })));
  const cards = el('div', { class: 'w-direction-cards' });
  const count = el('p', { class: 'hint', 'aria-live': 'polite' });
  const headingJump = el('button', { class: 'btn ghost small', type: 'button', text: '장면 시작 줄 보기' });
  const close = openSheet('장면 연출', () => [
    el('p', { class: 'hint', text: '현재 커서가 놓인 장면부터 보여요. 카드를 열어서 원고와 미리보기를 오갈 수 있어요.' }),
    el('div', { class: 'w-direction-head' }, picker, headingJump),
    count,
    cards,
  ]);
  headingJump.addEventListener('click', () => {
    const scene = scenes.find(({ id }) => id === picker.value);
    if (scene) { close(); onJump(scene.line); }
  });
  function openSource(line) { close(); onJump(line); }
  function preview(location, event) { close(); onPreview(location, event); }
  function renderCards() {
    const list = sceneCards(parsed, picker.value);
    count.textContent = list.length ? `원고에 연출 카드 ${list.length}개` : '원고에 내용이 추가되면 여기에 카드가 보여요.';
    cards.replaceChildren(...list.map((card) => {
      const { label, line, excerpt, routes } = card;
      const header = el('summary', {},
        el('strong', { text: label }),
        el('small', { text: `${line}줄` }));
      const body = el('div', { class: 'w-direction-body' },
        excerpt ? el('p', { class: 'w-direction-excerpt', text: excerpt }) : null,
        el('div', { class: 'w-direction-actions' },
          el('button', { type: 'button', class: 'btn ghost small', text: '이 줄로 가기', 'aria-label': `원고 ${line}번째 줄로 가기`, onclick: () => openSource(line) }),
          el('button', { type: 'button', class: 'btn ghost small', text: '여기부터 미리보기', onclick: (event) => preview(card, event) })),
        routes.length ? el('ol', { class: 'w-direction-routes', 'aria-label': '이 장면의 갈래' },
          routes.map((route) => el('li', {},
            el('div', { class: 'w-direction-route-copy' },
              el('strong', { text: route.name }),
              el('small', { text: route.condition ? `${route.dest} · 조건 있음` : route.dest })),
            el('div', { class: 'w-direction-actions' },
              el('button', { type: 'button', class: 'btn ghost small', text: `${route.line}줄`, 'aria-label': `선택지 ${route.line}번째 줄로 가기`, onclick: () => openSource(route.line) }),
              el('button', {
                type: 'button', class: 'btn ghost small', text: '이 갈래 미리보기',
                'aria-label': `${route.name} 갈래 미리보기`,
                onclick: (event) => preview({ ...card, ...route, route: true }, event),
              }))))) : null);
      const details = el('details', { class: 'w-direction-card', name: 'dream-scene-cards' }, header, body);
      // 구형 브라우저에서는 details name의 단일 오픈 동작을 이벤트로 보완해요.
      details.addEventListener('toggle', () => {
        if (!details.open) return;
        for (const other of cards.querySelectorAll('details[open]')) if (other !== details) other.open = false;
      });
      return details;
    }));
  }
  picker.addEventListener('change', renderCards);
  renderCards();
  return close;
}
