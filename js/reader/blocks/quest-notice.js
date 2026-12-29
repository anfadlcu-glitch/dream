// 양식 퀘스트 알림: A 홀로그램 시스템창 / B 영화 HUD / C 웹툰 칸.
// 처음 뜰 때는 화면 전체 연출(장면), 지나간 뒤에는 글 사이에 작은 기록 카드로 남아요.
// 버튼이 있으면 독자가 눌러야 넘어가요 (진짜 선택지와 같은 기록·효과).
import { el } from '../dom.js';
import { applyPaint } from '../block-paint.js?v=ppr1';
import { visibleOptions } from '../../engine/player.js?v=stg16';
import { questGoalParts } from '../../engine/quest-notice.js?v=da2';

const WORDS = {
  holo: { bar: 'SYSTEM', kicker: '퀘스트가 도착했습니다', kind: 'QUEST', goals: '목표', reward: '보상', limit: '제한 시간', fail: '실패 시', close: '확인', aria: '홀로그램 퀘스트' },
  cinema: { bar: 'REC', kicker: 'NEW MISSION', kind: 'MISSION', goals: 'OBJECTIVES', reward: 'REWARD', limit: 'TIME LIMIT', fail: 'IF FAILED', close: '계속', aria: '영화 화면 퀘스트' },
  comic: { bar: '띠링!', kicker: '퀘스트 도착', kind: 'QUEST', goals: '할 일', reward: '보상', limit: '제한', fail: '실패하면', close: '확인!', aria: '웹툰 퀘스트' },
};

const looks = (block) => (WORDS[block.look] ? block.look : 'holo');
const corners = () => ['tl', 'tr', 'bl', 'br'].map((c) => el('span', { class: `qs-corner ${c}`, 'aria-hidden': 'true' }));

function goalList(block, ctx, words, prefix) {
  if (!block.goals?.length) return null;
  return el('div', { class: `${prefix}-goals` },
    el('p', { class: `${prefix}-sub`, text: words.goals }),
    el('ul', {}, ...block.goals.map((goal) => {
      const { text, done, total } = questGoalParts(ctx.text(goal));
      const finished = total !== undefined && done >= total;
      return el('li', { class: finished ? 'is-done' : null },
        el('span', { class: `${prefix}-box`, 'aria-hidden': 'true' }),
        el('span', { class: `${prefix}-goal`, text }),
        total !== undefined ? el('small', { class: `${prefix}-count`, text: `(${done}/${total})` }) : null);
    })));
}

function facts(block, ctx, words, prefix, keys = ['reward', 'limit', 'fail']) {
  const rows = keys.filter((key) => block[key]);
  if (!rows.length) return null;
  return el('dl', { class: `${prefix}-facts` }, ...rows.map((key) => el('div', { class: `${prefix}-fact ${prefix}-${key}` },
    el('dt', { text: words[key] }),
    el('dd', { text: ctx.text(block[key]) }))));
}

/** 글 사이에 남는 작은 기록 카드 (불러오기·지나간 뒤) */
function recordCard(block, ctx, picked) {
  const look = looks(block);
  const words = WORDS[look];
  const label = ctx.text(block.label ?? '');
  return applyPaint(el('section', { class: `qn qn-${look} still`, 'aria-label': words.aria },
    el('div', { class: 'qn-bar' },
      el('span', { class: 'qn-mark', text: words.bar }),
      block.tag ? el('span', { class: 'qn-tag', text: ctx.text(block.tag) }) : null),
    el('div', { class: 'qn-body' },
      look === 'comic' ? el('span', { class: 'qn-stamp', 'aria-hidden': 'true', text: 'NEW QUEST' }) : null,
      el('p', { class: 'qn-kicker', text: words.kicker }),
      el('h3', { class: 'qn-title', text: look === 'holo' ? `[ ${label} ]` : label }),
      el('p', { class: 'qn-text', text: ctx.text(block.text ?? '') }),
      goalList(block, ctx, words, 'qn'),
      facts(block, ctx, words, 'qn'),
      picked ? el('p', { class: 'qn-picked', text: `→ ${picked}` }) : null),
  ), 'quest', block.paint);
}

/** 장면 안의 단추 줄 */
function actionRow(className, labels, onPick) {
  return el('div', { class: className }, ...labels.map((text, n) => el('button', {
    class: `qs-action${n === 0 ? ' primary' : ''}`, type: 'button', text, onclick: (event) => onPick(n, event),
  })));
}

/**
 * 화면 전체 연출. framed면 편집기 미리보기처럼 상자 안에 그려요.
 * @returns {HTMLElement}
 */
export function questScene(block, ctx, { labels = [], onPick = () => {}, framed = false, titleId } = {}) {
  const look = looks(block);
  const words = WORDS[look];
  const label = ctx.text(block.label ?? '');
  const text = ctx.text(block.text ?? '');
  const tag = block.tag ? ctx.text(block.tag) : '';
  const line = block.line ? ctx.text(block.line) : '';
  const still = framed || ctx.instant || ctx.reduceMotion;
  const overlay = el('div', {
    class: `sys-overlay qs-overlay qs-${look}${framed ? ' qs-framed' : ''}${still ? ' still' : ''}`,
    role: framed ? null : 'dialog', 'aria-modal': framed ? null : 'true', 'aria-labelledby': titleId ?? null, 'aria-label': titleId ? null : words.aria,
  });

  if (look === 'holo') {
    overlay.append(el('div', { class: 'qs-holo-wrap' },
      el('p', { class: 'qs-holo-label', 'aria-hidden': 'true' }, el('span'), words.bar, el('span')),
      el('section', { class: 'qs-panel' },
        el('span', { class: 'qs-scan', 'aria-hidden': 'true' }),
        ...corners(),
        el('header', { class: 'qs-holo-head' },
          el('span', { class: 'qs-bang', 'aria-hidden': 'true', text: '!' }),
          el('p', { text: words.kicker })),
        el('div', { class: 'qs-holo-name' },
          el('p', { class: 'qs-holo-kind', text: tag ? `${words.kind} · ${tag}` : words.kind }),
          el('h3', { class: 'qs-holo-title', id: titleId ?? null, text: `[ ${label} ]` })),
        text ? el('p', { class: 'qs-holo-text', text }) : null,
        goalList(block, ctx, words, 'qs-holo'),
        facts(block, ctx, words, 'qs-holo', ['reward', 'limit']),
        block.fail ? el('p', { class: 'qs-holo-fail' }, el('b', { text: words.fail }), ` · ${ctx.text(block.fail)}`) : null,
        labels.length ? actionRow('qs-actions qs-holo-actions', labels, onPick) : null),
      line ? el('p', { class: 'qs-holo-foot', text: line }) : null));
  } else if (look === 'cinema') {
    overlay.append(...[
      el('span', { class: 'qs-lb top', 'aria-hidden': 'true' }),
      el('span', { class: 'qs-lb bottom', 'aria-hidden': 'true' }),
      el('div', { class: 'qs-cine-wrap' },
        el('p', { class: 'qs-cine-rec' }, el('span', { class: 'qs-rec-dot', 'aria-hidden': 'true' }), el('span', { text: words.bar }), tag ? el('span', { class: 'qs-cine-tag', text: tag }) : null),
        el('div', { class: 'qs-frame' },
          ...corners(),
          el('p', { class: 'qs-cine-kicker', text: words.kicker }),
          el('h3', { class: 'qs-cine-title', id: titleId ?? null, text: label }),
          el('span', { class: 'qs-rule', 'aria-hidden': 'true' }),
          text ? el('p', { class: 'qs-cine-text' }, text, el('span', { class: 'qs-caret', 'aria-hidden': 'true', text: ' ▍' })) : null,
          goalList(block, ctx, words, 'qs-cine'),
          facts(block, ctx, words, 'qs-cine')),
        labels.length ? actionRow('qs-actions qs-cine-actions', labels, onPick) : null),
      line ? el('p', { class: 'qs-cine-subtitle', text: `“${line}”` }) : null].filter(Boolean));
  } else {
    const chips = [
      block.reward ? el('span', { class: 'qs-chip', text: `${words.reward} · ${ctx.text(block.reward)}` }) : null,
      block.limit ? el('span', { class: 'qs-chip dark', text: `${words.limit} ${ctx.text(block.limit)}` }) : null,
      block.fail ? el('span', { class: 'qs-chip red', text: `${words.fail} · ${ctx.text(block.fail)}` }) : null,
    ].filter(Boolean);
    overlay.append(el('div', { class: 'qs-comic-wrap' },
      el('div', { class: 'qs-comic-panel', 'aria-hidden': 'true' },
        el('span', { class: 'qs-speed' }), el('span', { class: 'qs-glow' }), el('span', { class: 'qs-dots' }),
        el('p', { class: 'qs-sfx' }, el('span', { text: words.bar })),
        tag ? el('span', { class: 'qs-ep', text: tag }) : null),
      el('section', { class: 'qs-comic-card' },
        el('span', { class: 'qs-tape', 'aria-hidden': 'true' }),
        el('span', { class: 'qs-stamp', 'aria-hidden': 'true', text: 'NEW QUEST' }),
        el('p', { class: 'qs-comic-kicker', text: words.kicker }),
        el('h3', { class: 'qs-comic-title', id: titleId ?? null, text: label }),
        text ? el('p', { class: 'qs-comic-text', text }) : null,
        goalList(block, ctx, words, 'qs-comic'),
        chips.length ? el('div', { class: 'qs-chips' }, ...chips) : null,
        labels.length ? actionRow('qs-actions qs-comic-actions', labels, onPick) : null),
      line ? el('p', { class: 'qs-bubble', text: line }) : null));
  }
  return applyPaint(overlay, 'quest', block.paint);
}

let sceneCount = 0;

/** 양식 퀘스트 하나. 버튼이 있으면 누를 수 있는 버튼 수를 돌려줘요 (0이면 막다른 길) */
export function drawQuestLook(block, ctx) {
  const buttons = Array.isArray(block.buttons) ? block.buttons : [];
  if (ctx.chosen !== undefined) { // 불러오기: 무엇을 눌렀는지 기록만
    ctx.append(recordCard(block, ctx, ctx.text(buttons[ctx.chosen]?.text ?? '')));
    return 1;
  }
  if (ctx.instant && !buttons.length) { // 다시 그리기: 장면 없이 기록 카드만 (버튼이 있으면 아직 고르는 중이라 장면을 띄워요)
    ctx.append(recordCard(block, ctx));
    return undefined;
  }
  const options = buttons.length ? visibleOptions(block, ctx.vars) : [];
  if (buttons.length && !options.length) {
    ctx.append(recordCard(block, ctx));
    return 0;
  }

  const lock = () => { if (!ctx.authorPreview) document.body.classList.add('no-scroll'); };
  const unlock = () => { if (!ctx.authorPreview) document.body.classList.remove('no-scroll'); };
  let leaving = false;
  const leave = (overlay, done) => {
    if (leaving) return;
    leaving = true;
    for (const b of overlay.querySelectorAll('button')) b.disabled = true;
    const finish = () => { overlay.remove(); unlock(); done(); };
    if (ctx.reduceMotion) return finish();
    overlay.classList.add('leaving');
    setTimeout(finish, 260);
  };

  const titleId = `qs-title-${++sceneCount}`;
  let overlay;
  if (options.length) {
    const labels = options.map(({ option }) => ctx.text(option.text || '확인'));
    overlay = questScene(block, ctx, { labels, titleId, onPick: (n) => leave(overlay, () => {
      ctx.append(recordCard(block, ctx, labels[n]));
      ctx.onChoose(options[n].index);
    }) });
  } else {
    // 버튼이 없으면 이야기는 그대로 이어지고, 연출은 눌러서 닫아요
    ctx.append(recordCard(block, ctx));
    overlay = questScene(block, ctx, { labels: [WORDS[looks(block)].close], titleId, onPick: () => leave(overlay, () => {}) });
  }
  lock();
  ctx.stage.append(overlay);
  ctx.playOnce?.();
  overlay.querySelector('.qs-action')?.focus({ preventScroll: true });
  return options.length || undefined;
}
