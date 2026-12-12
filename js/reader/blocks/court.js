// Two tactile-looking cards with explicit, keyboard-friendly page controls.
import { el } from '../dom.js';
import { REFEREE_CALLS, TAPING_TARGETS } from '../../engine/court.js';
import { createTapingHand } from './taping-hand.js?v=tapefist2';
import { paper3dOk, paintDom, ruleLines, clipOf, turnLeaf, mirrored } from '../gl/paper3d.js?v=p3d';

function drawDeck(ctx, { kind, title, label, entries, render, nextLabel, previousLabel, readLabel }) {
  const completed = ctx.instant && ctx.chosen !== undefined;
  const all = !ctx.instant && ctx.readAll;
  let page = completed ? entries.length - 1 : 0;
  const content = el('div', { class: 'court-content', 'aria-live': 'polite', 'aria-atomic': 'true' });
  const status = el('span', { class: 'court-count' });
  const previous = el('button', { class: 'court-turn', type: 'button', text: previousLabel });
  const next = el('button', { class: 'court-turn', type: 'button', text: nextLabel });
  const done = el('button', { class: 'court-done', type: 'button', text: '계속 읽기' });
  const card = el('section', { class: `b-court court-${kind}`, 'aria-label': title },
    el('header', { class: 'court-head' },
      el('span', { class: 'court-kicker', text: label }),
      el('h3', { text: title })),
    content,
    entries.length > 1 && !all ? el('div', { class: 'court-controls' }, previous, status, next) : null,
    ctx.instant ? null : done);
  card.addEventListener('click', (event) => event.stopPropagation());

  function show(animate = false) {
    status.textContent = `${page + 1} / ${entries.length}`;
    content.replaceChildren(...(all
      ? entries.map((value, index) => el('div', { class: 'court-all-entry' },
        el('span', { class: 'court-count', text: `${readLabel} ${index + 1}` }), render(value)))
      : [render(entries[page])]));
    if (animate && !ctx.reduceMotion && !ctx.skipping?.()) content.firstElementChild?.classList.add('court-turning');
    previous.setAttribute('aria-disabled', String(page === 0));
    next.setAttribute('aria-disabled', String(page >= entries.length - 1));
    done.hidden = !all && page < entries.length - 1;
  }
  // 매니저 노트: 진짜 종이처럼 한 장이 왼쪽 경첩에서 휘며 넘어가요 (이전 장은 거꾸로 넘어와 덮여요)
  const paper = (ink = true) => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    return paintDom(content, {
      paper: getComputedStyle(card).backgroundColor, grain: false, ink, boxes: ink,
      decorate: (g, w, h, rect) => {
        for (const sheet of content.querySelectorAll('.court-note-paper')) {
          ruleLines(g, rect, sheet, { period: 1.75 * rem + 1, offset: 0.3 * rem + 1, color: getComputedStyle(document.body).getPropertyValue('--color-border').trim() });
        }
      },
    });
  };
  const flip = (delta) => {
    const leaf = kind === 'note' && !all && paper3dOk(ctx) ? paper() : null;
    page += delta;
    show(!leaf);
    if (leaf) turnLeaf({ el: content, before: leaf, after: paper(), reverse: delta < 0, clip: clipOf(ctx), back: mirrored(paper(false)), bound: card });
  };
  previous.addEventListener('click', () => {
    if (page > 0) flip(-1);
  });
  next.addEventListener('click', () => {
    if (page >= entries.length - 1) return;
    flip(1);
    if (page === entries.length - 1 && !ctx.instant && !done.disabled) done.focus({ preventScroll: true });
  });
  done.addEventListener('click', () => {
    if (done.hidden || done.disabled) return;
    done.disabled = true;
    done.remove();
    ctx.onChoose(0);
  });

  show();
  ctx.append(card);
  return 1;
}

export function drawManagerNote(block, ctx) {
  const pages = block.pages?.length ? block.pages : ['기록이 비어 있다.'];
  return drawDeck(ctx, {
    kind: 'note', title: ctx.text(block.title || '매니저 노트'), label: 'MANAGER / NOTES',
    entries: pages, render: (text) => el('p', { class: 'court-note-paper', text: ctx.text(text) }),
    nextLabel: '다음 장', previousLabel: '이전 장', readLabel: '기록',
  });
}

const SCORE_FLIP_MS = 280;

function scoreLeaf(value, skin = '') {
  return el('strong', { class: `court-leaf${skin ? ` ${skin}` : ''}`, text: String(value), 'aria-hidden': skin ? 'true' : null });
}

function drawGoalScoreboard(block, ctx) {
  const home = ctx.text(block.homeName);
  const away = ctx.text(block.awayName);
  const completed = Boolean(ctx.instant && ctx.chosen !== undefined);
  const still = Boolean(ctx.reduceMotion || ctx.readAll || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  let score = Math.min(block.targetHome, completed ? block.targetHome : block.home + (ctx.tries?.() ?? 0));
  let timer;
  let pointer;
  let suppressUntil = 0;
  let lastFlip;
  const figure = scoreLeaf(score);
  const homeTile = el(ctx.instant ? 'div' : 'button', {
    class: 'court-leaves court-point', type: ctx.instant ? null : 'button',
  }, figure);
  const hint = el('p', { class: 'court-goal-hint', 'aria-live': 'polite' });
  const card = el('section', { class: 'b-court court-target court-manual', 'aria-label': '경기 점수판' },
    el('header', { class: 'court-head' },
      el('span', { class: 'court-kicker', 'aria-hidden': 'true', text: '코트 옆 기록석' }),
      el('h3', { text: '경기 점수판' })),
    el('div', { class: 'court-manual-stand' },
      el('div', { class: 'court-score-pair' },
        el('div', { class: 'court-team court-manual-home' }, el('span', { class: 'court-team-name', text: home }), homeTile),
        el('div', { class: 'court-team court-manual-away' }, el('span', { class: 'court-team-name', text: away }),
          el('div', { class: 'court-leaves' }, scoreLeaf(block.away))))),
    ctx.instant ? null : hint);
  card.addEventListener('click', (event) => event.stopPropagation());

  function show() {
    figure.textContent = String(score);
    if (!ctx.instant) {
      homeTile.disabled = score >= block.targetHome;
      homeTile.setAttribute('aria-label', `${home} ${score}점. 눌러서 1점 올리기`);
      hint.textContent = score >= block.targetHome ? `${score}점. 목표 점수에 도달했어요.`
        : `우리 팀 숫자판을 누르거나 위로 밀어 ${block.targetHome}점까지 올리세요.`;
    }
  }
  function advanceSoon(ms) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      unsubscribe?.();
      if (card.isConnected) ctx.onChoose(0);
    }, ms);
  }
  const unsubscribe = ctx.onDispose?.(() => clearTimeout(timer));
  function flip() {
    if (ctx.instant || score >= block.targetHome) return;
    const before = score++;
    ctx.addTry?.();
    show();
    if (!still) {
      lastFlip?.remove();
      const leaf = scoreLeaf(before, 'court-leaf-turn');
      lastFlip = leaf;
      leaf.addEventListener('animationend', () => {
        if (lastFlip === leaf) lastFlip = null;
        leaf.remove();
      }, { once: true });
      homeTile.append(leaf);
      ctx.thrillerSound?.('court-timeout');
    }
    if (score >= block.targetHome) advanceSoon(still ? 0 : SCORE_FLIP_MS + 35);
  }
  homeTile.addEventListener('click', (event) => {
    if (event.detail > 0 && performance.now() < suppressUntil) { suppressUntil = 0; return; }
    flip();
  });
  if (!ctx.instant) {
    homeTile.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || event.isPrimary === false) return;
      suppressUntil = 0;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
      homeTile.setPointerCapture?.(event.pointerId);
    });
    homeTile.addEventListener('pointerup', (event) => {
      if (pointer?.id !== event.pointerId) return;
      const rise = pointer.y - event.clientY;
      const sideways = Math.abs(event.clientX - pointer.x);
      pointer = null;
      if (rise >= 36 && sideways < rise * .8) {
        suppressUntil = performance.now() + 500;
        flip();
      } else if (Math.hypot(rise, sideways) >= 16) suppressUntil = performance.now() + 500;
    });
    const cancel = () => { pointer = null; };
    homeTile.addEventListener('pointercancel', cancel);
    homeTile.addEventListener('lostpointercapture', cancel);
  }
  show();
  ctx.append(card);
  if (!ctx.instant && score >= block.targetHome) advanceSoon(0);
  return 1;
}

/** 실시간 점수판: 정해 둔 점수가 저절로 하나씩 넘어가고, 끝나면 잠깐 멈췄다가 이어서 읽어요. 탭하면 끝까지. */
function drawLiveScoreboard(block, ctx) {
  const names = [ctx.text(block.home || '우리 팀'), ctx.text(block.away || '상대 팀')];
  const scores = block.scores;
  const last = scores.length - 1;
  const still = Boolean(ctx.instant || ctx.reduceMotion || ctx.readAll || ctx.skipping?.() ||
    globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  let at = still ? last : 0;
  let timer = 0;
  let finished = false;
  const digits = [el('strong', { class: 'court-score' }), el('strong', { class: 'court-score' })];
  const spoken = el('p', { class: 'visually-hidden', 'aria-live': 'polite' });
  const hint = el('p', { class: 'court-goal-hint' });
  const card = el('section', { class: 'b-court court-scoreboard court-live', 'aria-label': '경기 점수판' },
    el('header', { class: 'court-head' },
      el('span', { class: 'court-kicker', 'aria-hidden': 'true', text: 'LIVE / SCORE' }),
      el('h3', { text: '경기 점수판' })),
    el('div', { class: 'court-score-pair' }, names.map((name, i) =>
      el('div', { class: 'court-team' }, el('span', { class: 'court-team-name', text: name }), digits[i]))),
    ctx.instant ? null : hint, spoken);
  const show = (animate) => {
    const parts = scores[at].split(':');
    digits.forEach((digit, i) => {
      if (digit.textContent === parts[i]) return;
      digit.textContent = parts[i];
      if (animate) {
        digit.classList.remove('court-digit-flip');
        digit.getBoundingClientRect();
        digit.classList.add('court-digit-flip');
      }
    });
    spoken.textContent = `${names[0]} ${parts[0]} 대 ${names[1]} ${parts[1]}`;
    hint.textContent = at < last ? '탭하면 바로 끝까지' : '';
  };
  const stop = ctx.onDispose?.(() => clearTimeout(timer));
  const finish = () => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    at = last;
    show(false);
    timer = setTimeout(() => {
      stop?.();
      if (card.isConnected) ctx.onChoose(0);
    }, still ? 0 : Math.max(900, block.auto ?? 1600));
  };
  const tick = () => {
    if (!card.isConnected) return;
    if (at >= last) return finish();
    at++;
    show(true);
    timer = setTimeout(tick, block.auto ?? 1600);
  };
  card.addEventListener('click', (event) => {
    event.stopPropagation();
    if (!finished && !ctx.instant) finish();
  });
  show(false);
  ctx.append(card);
  if (ctx.instant) return 1;
  if (still || at >= last) finish();
  else timer = setTimeout(tick, block.auto ?? 1600);
  return 1;
}

export function drawScoreboard(block, ctx) {
  if (block.targetHome !== undefined) return drawGoalScoreboard(block, ctx);
  if (block.auto && block.scores?.length) return drawLiveScoreboard(block, ctx);
  const names = [ctx.text(block.home || '우리 팀'), ctx.text(block.away || '상대 팀')];
  const scores = block.scores?.length ? block.scores : ['–:–'];
  const render = (score) => el('div', { class: 'court-score-pair' }, names.map((name, i) =>
    el('div', { class: 'court-team' }, el('span', { class: 'court-team-name', text: name }),
      el('strong', { class: 'court-score', text: score.split(':')[i] }))));
  return drawDeck(ctx, {
    kind: 'scoreboard', title: '경기 점수판', label: 'COURT / SCORE',
    entries: scores, render, nextLabel: '점수판 넘기기', previousLabel: '이전 점수', readLabel: '점수',
  });
}

export function drawCourtCall(block, ctx) {
  const { label, code } = REFEREE_CALLS[block.style] ?? REFEREE_CALLS.timeout;
  ctx.append(el('section', {
    class: `b-court-call${ctx.instant || ctx.reduceMotion || ctx.readAll ? '' : ' court-call-enter'}`,
    'aria-label': label,
  },
  el('div', { class: 'court-call-copy' },
    el('span', { class: 'court-kicker', 'aria-hidden': 'true', text: code }),
    el('h3', { text: label })),
  block.text ? el('p', { text: ctx.text(block.text) }) : null));
}

const TAPE_SLIDE_MS = 310;
const TAPE_TURNS = 3;

export function drawCourtTaping(block, ctx) {
  const target = TAPING_TARGETS[block.target] ?? TAPING_TARGETS.wrist;
  const record = () => el('div', { class: 'court-tape-record' },
    el('span', { class: 'court-kicker', text: 'TAPING' }),
    block.text ? el('p', { text: ctx.text(block.text) }) : el('p', { text: `${target} 테이핑` }));
  if (ctx.instant) {
    if (ctx.chosen !== undefined) ctx.append(record());
    return 1;
  }
  const still = Boolean(ctx.reduceMotion || ctx.readAll);
  const hand = createTapingHand(block.target);
  hand.dataset.reduced = String(still);
  const frame = el('div', {
    class: `court-tape-dock${ctx.insideScroller ? ' in-preview' : ''}${still ? ' still' : ''}`,
    role: 'group', 'aria-label': `${target}에 테이핑 해주기`,
  });
  const status = el('span', { class: 'court-tape-status', 'aria-live': 'polite' });
  const label = el('span', { class: 'court-tape-action' });
  const skip = el('button', { class: 'court-tape-skip', type: 'button', text: '건너뛰기' });
  const button = el('button', { class: 'court-tape-hit', type: 'button' }, hand, label);
  const panel = el('div', { class: 'court-tape-panel' }, status, button, skip);
  frame.append(panel);

  let turns = 0;
  let leaving = false;
  let timer;
  let cancelDispose;
  let fistTimer;
  function describe() {
    hand.dataset.stage = String(turns);
    status.textContent = turns < TAPE_TURNS ? `${target} · ${turns}/${TAPE_TURNS}` : '테이핑 완료';
    label.textContent = turns < TAPE_TURNS ? '눌러서 테이프 감기' : '계속 읽기';
    skip.hidden = turns === TAPE_TURNS;
  }
  function clean() {
    clearTimeout(timer);
    clearTimeout(fistTimer);
    frame.remove();
    ctx.stage.classList.remove('court-taping-active');
  }
  function close() {
    if (leaving) return;
    leaving = true;
    button.disabled = skip.disabled = true;
    frame.classList.remove('raised');
    const finish = () => {
      if (!frame.isConnected) return;
      clean();
      cancelDispose?.();
      ctx.append(record());
      ctx.onChoose(0);
      if (document.activeElement === document.body) ctx.stage.focus({ preventScroll: true });
    };
    if (still) finish();
    else timer = setTimeout(finish, TAPE_SLIDE_MS);
  }

  let lastTouch = -Infinity;
  function wrapOnce() {
    if (leaving) return;
    if (turns >= TAPE_TURNS) close();
    else {
      turns++;
      describe();
      if (turns === TAPE_TURNS) {
        const closeHand = () => { if (!leaving) hand.dataset.closed = 'true'; };
        if (still || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) closeHand();
        else fistTimer = setTimeout(closeHand, 220);
      }
    }
  }
  // A touch release acts immediately; don't count the follow-up synthetic
  // click as a second wrap. Keep ordinary clicks and keyboard activation.
  let tap = null;
  button.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch' && event.isPrimary) {
      tap = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }
  });
  button.addEventListener('pointercancel', () => { tap = null; });
  button.addEventListener('pointerup', (event) => {
    if (event.pointerId !== tap?.id) return;
    const moved = Math.hypot(event.clientX - tap.x, event.clientY - tap.y);
    tap = null;
    lastTouch = performance.now();
    if (moved < 16) wrapOnce();
  });
  button.addEventListener('click', (event) => {
    if (event.pointerType === 'touch' || (event.detail && performance.now() - lastTouch < 450)) return;
    wrapOnce();
  });
  skip.addEventListener('click', close);
  frame.addEventListener('click', (event) => event.stopPropagation());
  frame.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    event.preventDefault();
    close();
  });
  cancelDispose = ctx.onDispose?.(clean);
  describe();
  ctx.stage.classList.add('court-taping-active');
  ctx.stage.append(frame);
  ctx.scroll();
  frame.getBoundingClientRect();
  frame.classList.add('raised');
  button.focus({ preventScroll: true });
  return 1;
}
