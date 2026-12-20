// 양식 퀘스트 알림: A 홀로그램 시스템창 / B 영화 HUD / C 웹툰 칸.
// 같은 칸(제목·내용·목표·보상·제한·실패·버튼)을 쓰고, 모양은 CSS 양식으로만 달라져요.
// 버튼이 있으면 독자가 눌러야 넘어가요 (진짜 선택지와 같은 기록·효과).
import { el } from '../dom.js';
import { visibleOptions } from '../../engine/player.js?v=qn1';
import { questGoalParts } from '../../engine/quest-notice.js?v=qn1';

const WORDS = {
  holo: { bar: 'SYSTEM', kicker: '퀘스트가 도착했습니다', goals: '목표', reward: '보상', limit: '제한 시간', fail: '실패 시', aria: '홀로그램 퀘스트' },
  cinema: { bar: 'REC', kicker: 'NEW MISSION', goals: 'OBJECTIVES', reward: 'REWARD', limit: 'TIME LIMIT', fail: 'IF FAILED', aria: '영화 화면 퀘스트' },
  comic: { bar: '띠링!', kicker: '퀘스트 도착', goals: '할 일', reward: '보상', limit: '제한', fail: '실패하면', aria: '웹툰 퀘스트' },
};

function goalList(block, ctx, words) {
  if (!block.goals?.length) return null;
  return el('div', { class: 'qn-goals' },
    el('p', { class: 'qn-sub', text: words.goals }),
    el('ul', {}, ...block.goals.map((goal) => {
      const { text, done, total } = questGoalParts(ctx.text(goal));
      const finished = total !== undefined && done >= total;
      return el('li', { class: finished ? 'is-done' : null },
        el('span', { class: 'qn-box', 'aria-hidden': 'true' }),
        el('span', { class: 'qn-goal', text }),
        total !== undefined ? el('small', { class: 'qn-count', text: `(${done}/${total})` }) : null);
    })));
}

function facts(block, ctx, words) {
  const rows = ['reward', 'limit', 'fail'].filter((key) => block[key]);
  if (!rows.length) return null;
  return el('dl', { class: 'qn-facts' }, ...rows.map((key) => el('div', { class: `qn-fact qn-${key}` },
    el('dt', { text: words[key] }),
    el('dd', { text: ctx.text(block[key]) }))));
}

/** 양식 퀘스트 하나. 버튼이 있으면 누를 수 있는 버튼 수를 돌려줘요 (0이면 막다른 길) */
export function drawQuestLook(block, ctx) {
  const look = WORDS[block.look] ? block.look : 'holo';
  const words = WORDS[look];
  const label = ctx.text(block.label ?? '');
  const box = el('section', { class: `qn qn-${look}${ctx.instant || ctx.reduceMotion ? ' still' : ''}`, 'aria-label': words.aria },
    el('div', { class: 'qn-bar' },
      el('span', { class: 'qn-mark', text: words.bar }),
      block.tag ? el('span', { class: 'qn-tag', text: ctx.text(block.tag) }) : null),
    el('div', { class: 'qn-body' },
      look === 'comic' ? el('span', { class: 'qn-stamp', 'aria-hidden': 'true', text: 'NEW QUEST' }) : null,
      el('p', { class: 'qn-kicker', text: words.kicker }),
      el('h3', { class: 'qn-title', text: look === 'holo' ? `[ ${label} ]` : label }),
      el('p', { class: 'qn-text', text: ctx.text(block.text ?? '') }),
      goalList(block, ctx, words),
      facts(block, ctx, words)),
  );
  const body = box.querySelector('.qn-body');
  const buttons = Array.isArray(block.buttons) ? block.buttons : [];
  if (!buttons.length) {
    ctx.append(box);
    if (!ctx.instant) ctx.playOnce?.();
    return undefined;
  }

  if (ctx.chosen !== undefined) { // 불러오기: 무엇을 눌렀는지 기록만
    body.append(el('p', { class: 'qn-picked', text: `→ ${ctx.text(buttons[ctx.chosen]?.text ?? '')}` }));
    ctx.append(box);
    return 1;
  }
  const options = visibleOptions(block, ctx.vars);
  if (!options.length) {
    ctx.append(box);
    return 0;
  }
  const actions = el('div', { class: 'qn-actions' });
  options.forEach(({ option, index }, n) => {
    const text = ctx.text(option.text || '확인');
    const button = el('button', { class: `qn-action${n === 0 ? ' primary' : ''}`, type: 'button', text });
    button.addEventListener('click', () => {
      for (const b of actions.querySelectorAll('button')) b.disabled = true;
      actions.replaceWith(el('p', { class: 'qn-picked', text: `→ ${text}` }));
      ctx.onChoose(index);
    });
    actions.append(button);
  });
  body.append(actions);
  ctx.append(box);
  ctx.playOnce?.();
  if (!ctx.instant && !ctx.quiet?.()) box.scrollIntoView?.({ block: 'center', behavior: ctx.reduceMotion ? 'auto' : 'smooth' });
  return options.length;
}
