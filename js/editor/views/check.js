// 발행 전 검사 탭
import { el } from '../../reader/dom.js';
import { smallButton } from '../ui.js';
import { draftReadingStory, installmentMode } from '../../engine/series.js?v=proseserial1';
import { checkStory } from '../../engine/check.js?v=proseserial1';

export function checkView(ctx) {
  const story = draftReadingStory(ctx.story, ctx.storage);
  const { issues, stats } = checkStory(story);
  const errors = issues.filter((i) => i.level === 'error');
  const warns = issues.filter((i) => i.level === 'warn');

  const item = (issue) => el('li', { class: `issue ${issue.level}` },
    el('span', { class: 'issue-icon', 'aria-hidden': 'true', text: issue.level === 'error' ? '⛔' : '⚠' }),
    el('span', { class: 'grow', text: issue.message }),
    issue.sceneId && ctx.story.scenes[issue.sceneId] ? smallButton('고치러 가기', () => ctx.go('scenes', issue.sceneId)) : null,
  );

  return el('div', { class: 'view' },
    el('section', { class: `card check-summary ${errors.length ? 'bad' : warns.length ? 'meh' : 'good'}` },
      el('strong', { text: errors.length ? `꼭 고쳐야 할 문제 ${errors.length}개` : warns.length ? '발행할 수 있어요 (확인해 볼 것 있음)' : '✅ 문제가 없어요!' }),
      stats && installmentMode(story) === 'standalone' ? el('p', { text: `엔딩 ${stats.reachedEndings.length} / ${stats.totalEndings}개에 도달할 수 있어요.${stats.truncated ? ' (경우의 수가 너무 많아 일부만 검사했어요)' : ''}` }) : null,
      smallButton('다시 검사', () => ctx.refresh()),
    ),
    errors.length ? el('h2', { class: 'section-title', text: '꼭 고쳐야 할 것' }) : null,
    errors.length ? el('ul', { class: 'issues' }, errors.map(item)) : null,
    warns.length ? el('h2', { class: 'section-title', text: '확인해 볼 것' }) : null,
    warns.length ? el('ul', { class: 'issues' }, warns.map(item)) : null,
    el('p', { class: 'hint', text: '검사는 모든 선택지를 하나씩 골라 보면서 끝까지 따라가 봐요. 막다른 길(엔딩 없이 끝남), 연결 안 된 장면, 갈 수 없는 엔딩을 찾아요.' }),
  );
}
