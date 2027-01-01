import { linkedPopupRoom, phonePopupMessages } from '../engine/phone-arrivals.js?v=handoff1';
/**
 * 렌더러: 엔진(player.js)이 알려 주는 블록을 화면에 하나씩 그립니다.
 *
 * - 화면을 탭하면 다음 블록이 나와요. 여러 줄 문단은 탭할 때마다 한 줄씩 (later 줄 서기)
 * - 읽기 설정 '한 번에 다 보기'(settings.readAll)면 다음 선택지까지 한 번에 그려요.
 * - 메신저처럼 시간이 걸리는 연출 중에 탭하면 빨리감기(남은 것 한 번에).
 * - 선택지가 나오면 고를 때까지 멈춥니다.
 * - 불러오기 할 때는 그 장면에서 이미 본 블록(trail)을 애니메이션 없이 다시 그려요.
 */
import { el, formatClass } from './dom.js';
import { advanceTapScore, readTapScore } from '../engine/tapscore.js';
import { linkMatchClock, readMatchClock } from '../engine/matchclock.js';
import { createMatchClock } from './matchclock.js';
import { typeOut } from './type-out.js?v=stg20';
import { createCutLog } from './one-cut.js?v=stg20';
import { installmentMode, orderedEpisodeIds } from '../engine/series.js';
import { sceneHeading } from './scene-heading.js?v=ephead1';
import { refreshMessengerCuts } from './blocks/messenger.js?v=stg20';
import { ITEM_LABELS } from './blocks/item.js?v=stg20';
import { captureReplayCheckpoint } from '../engine/replay.js?v=stg20';
import { openDocumentDate } from './document-dates.js';
import { DRAWERS } from './blocks/index.js?v=stg20';
import { needsReadingBeat, soundOnlyNarration } from '../engine/reading-beat.js?v=stg20';
import { stopYouTubeMusic } from './blocks/music.js?v=fxs3';
import { closeCallCard } from './blocks/call.js?v=stg20';
import { step, choose, isPausing, recordTry, triesOf, timerOf, setTimer } from '../engine/player.js?v=stg20';
import { afterwordText } from '../engine/afterword.js?v=1';
import { afterwordNote, drawAfterword } from './blocks/ending.js?v=stg20';
import { pairedWithPrevious } from '../engine/block-pair.js?v=cinema1';
import { evaluate } from '../engine/conditions.js';
import { fillText } from '../engine/names.js';
import * as sfx from './sfx.js?v=gun1';
import { knockBeats } from './blocks/narration.js?v=stg20';
import { INLINE_SCREEN_EFFECTS, PLACE_MOODS } from '../engine/story.js?v=stg20';
import { cinematicEffect, CINEMATIC_BLOCKS } from '../engine/screen-effects.js?v=fxs3';
import { sceneDarkFromTrail, showSceneDark } from '../engine/scene-mode.js';
import { drawCinematic, clearCinematic } from './cinematic.js?v=fxs3';
import { clearSfxWord, prefetchSfxWords } from './sfx-word.js?v=sw1';
import { warmGl, storyWantsGl } from './gl/runtime.js?v=fxs3';
import { isGlBlock } from './gl/fx.js?v=fxs3';
import { STAGE_STACKS, canStack, boxLook, paginate, isStageText, photoUrl, stageKind, stageView } from '../engine/stage.js?v=8';
import { isSpoken, stageSpeech, styleSpeech } from '../engine/speech.js?v=2';
let glWarm = false;
import { createAmbient } from './ambient-fx.js?v=fxs3';
import { applyCutFocus, clearCuts } from './blocks/cut.js?v=ppr1';

/** 자동 진행 속도 (블록 하나를 보여 준 뒤 기다리는 시간) */
export function isFinalAuthoredLink(blocks, block) {
  if (block?.type !== 'link' || !blocks) return false;
  return blocks.at(-1) === block || (blocks.at(-1)?.type === 'ending' && blocks.at(-2) === block);
}

export const AUTO_DELAYS = { slow: 3600, normal: 2300, fast: 1300 };

const READER_CONTROL = 'button:not(:disabled), a, input:not(:disabled), label, select, textarea, summary, .tap-score, .paper-zone, .doc-sheet-scroll, .onecut-history';

export function attachReaderTap(root, { awaken, consume, tap }) {
  const controlClicks = new WeakMap();
  root.addEventListener('click', (event) => {
    // 선택지는 자신의 클릭 핸들러에서 비활성화돼요. 누를 당시의 상태로 판단해야
    // 선택과 글 넘기기가 겹치지 않으면서, 이전에 잠긴 버튼은 본문처럼 누를 수 있어요.
    controlClicks.set(event, Boolean(event.target?.closest?.(READER_CONTROL)));
    awaken(event);
  }, true);
  root.addEventListener('click', (event) => {
    if (consume() || controlClicks.get(event)) return;
    tap();
  });
}

export function createReader({ story, names, game, settings, onMenu, onSave = onMenu, onNotebook = null, onEnding, actions, endingRate = null, seenCount = null, picked = null, onQuote = null, endingExtras = null, posterShare = null, scroller = null, authorPreview = false, persistDocumentDate = !authorPreview, onProgress = null, onBlockShown = null, onSceneDark = null, facts: extraFacts = null }) {
  // onBlockShown({sceneId, index}): first actual render, not skipped or bookkeeping blocks.
  // onProgress(game): 진행이 바뀔 때마다 (자동 저장 → 새로고침해도 이어 읽기)
  // scroller: 화면 전체 대신 이 상자 안에서 스크롤 (텍스트 에디터의 미리보기 칸)
  const scrollBox = scroller ?? window;
  const scrollY = () => (scroller ? scroller.scrollTop : window.scrollY);
  const documentDate = openDocumentDate(story, { preview: !persistDocumentDate });
  let state = game;
  const serial = installmentMode(story);
  const episodes = serial === 'standalone' ? [] : orderedEpisodeIds(story);
  let busy = false;
  let choiceView = null;
  let flushPair = null;
  let resumedPair = null;
  let waitingChoice = null; // 기다리는 선택지 블록 번호
  let finished = false;
  let inlineFinishComment = false;
  let fast = false; // 빨리감기 중인지
  /** 블록이 '다음 탭에 보여 줄 것'으로 남겨 둔 일 (여러 줄 문단의 다음 줄) */
  const pending = [];
  let quietScroll = false; // 한 번에 다 보기: 첫 블록 뒤로는 화면을 끌어내리지 않음 (독자가 직접 스크롤)
  const wakers = new Set();
  const disposals = new Set();
  let hasReaderGesture = false;
  let destroyed = false;
  const activeThrillers = [];
  let rainRequested = false;
  let rain = null;
  let radio = null;
  let crowd = null;
  let echoText = '';
  let echoTimer = 0;
  let echoOverlay = null;

  const log = el('div', { class: 'log', 'aria-live': 'polite', tabindex: '-1' });
  const cutLog = createCutLog(log);
  // 한 화면 모드: 작가가 고른 작품만. 독자가 '한 번에 다 보기'를 고르면 평소처럼 스크롤로 읽어요
  const stageOn = () => Boolean(story.meta.stage) && !settings.readAll;
  const page = el('main', { class: 'page' }, story.meta.stage ? null : cutLog.disclosure, log);
  const oneCut = () => stageOn() || (settings.oneCut === true && !settings.readAll);
  const hint = el('button', {
    class: 'reader-next', type: 'button', text: '계속',
    'aria-label': '계속 읽기', onclick: () => {
      if (!hint.hidden && !document.querySelector('.sheet-backdrop')) tap();
    },
  });
  page.append(hint);
  const notebook = el('button', { class: 'topbar-notebook', type: 'button', hidden: true, onclick: () => onNotebook?.() });
  const toasts = el('div', { class: 'toasts', 'aria-live': 'polite' });
  // 위쪽 바: ‹ 타이틀로 · 지금 회차(장면) 제목 · 🔖 저장 · ☰ 메뉴
  const topTitle = el('h1', { class: 'topbar-title', text: story.meta.title });
  const progressFill = el('span', { class: 'progress-fill' });
  // BGM 배지: 노래 블록이 나오면 작게 떠 있음. 탭하면 음소거 표시를 켜고 끔
  const bgm = el('button', { class: 'bgm-badge', type: 'button', hidden: true, 'aria-pressed': 'false' });
  bgm.addEventListener('click', () => {
    settings.bgmMuted = !settings.bgmMuted;
    drawBgm();
  });
  let bgmTitle = '';
  function setBgm(title) {
    bgmTitle = title;
    drawBgm();
  }
  function drawBgm() {
    bgm.hidden = !bgmTitle;
    bgm.classList.toggle('muted', Boolean(settings.bgmMuted));
    bgm.setAttribute('aria-pressed', String(Boolean(settings.bgmMuted)));
    bgm.setAttribute('aria-label', `배경음악 ${bgmTitle}, ${settings.bgmMuted ? '음소거됨. 누르면 다시 켜기' : '누르면 음소거'}`);
    bgm.textContent = `${settings.bgmMuted ? '🔇' : '♪'} BGM: ${bgmTitle}`;
  }
  function updateProgress() {
    const total = story.scenes[state.sceneId]?.blocks.length || 1;
    const p = state.endingId ? 100 : Math.round((Math.min(state.index, total) / total) * 100);
    progressFill.style.setProperty('--p', `${p}%`);
    progressFill.parentElement?.setAttribute('aria-valuenow', String(p));
    const notes = Array.isArray(state.items) ? state.items.filter((entry) => entry && Object.hasOwn(ITEM_LABELS, entry.kind)).length : 0;
    notebook.hidden = !onNotebook || notes === 0;
    if (!notebook.hidden) {
      notebook.textContent = `수첩 ${notes}`;
      notebook.setAttribute('aria-label', `수첩 열기, 기록 ${notes}개`);
    }
  }
  const header = el('header', { class: 'topbar' },
    el('button', { class: 'icon-btn topbar-back', type: 'button', 'aria-label': '타이틀로', text: '‹', onclick: () => actions.title() }),
    el('div', { class: 'topbar-center' },
      topTitle,
      // 회차(장면) 진행도: 이 장면에서 몇 번째 블록까지 봤는지
      el('div', { class: 'progress', role: 'progressbar', 'aria-label': '이번 회차 진행도', 'aria-valuemin': '0', 'aria-valuemax': '100' }, progressFill),
    ),
    notebook,
    actions.openEpisodes ? el('button', { class: 'topbar-episodes', type: 'button', 'aria-label': '회차 목록 열기', text: '회차', onclick: () => actions.openEpisodes() }) : null,
    el('button', { class: 'icon-btn topbar-mark', type: 'button', 'aria-label': '저장하기', onclick: () => onSave() }),
    el('button', { class: 'icon-btn topbar-menu', type: 'button', 'aria-label': '메뉴 열기', text: '☰', onclick: onMenu }),
  );
  const matchClock = createMatchClock(() => settings.reduceMotion || settings.readAll || fast || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const tapScoreLabel = el('span', { class: 'tap-score-label' });
  const tapScoreDigits = el('strong', { class: 'tap-score-digits', role: 'status', 'aria-atomic': 'true' });
  const tapScoreBar = el('div', { class: 'tap-score', hidden: true },
    el('div', { class: 'tap-score-inner' }, tapScoreLabel, tapScoreDigits));
  const head = el('div', { class: 'reader-head' }, header, matchClock.node, tapScoreBar);
  const root = el('div', { class: 'reader', tabindex: '-1' }, head, toasts, page, bgm);
  if (story.meta.stage) {
    const label = cutLog.disclosure.querySelector('summary');
    const name = () => { label.textContent = cutLog.disclosure.open ? '닫기' : '지난 글'; };
    cutLog.disclosure.addEventListener('toggle', name);
    name();
    root.append(cutLog.disclosure);
  }

  /** 한 글자씩 나오는 중이면 끝까지 보여 주는 함수 */
  let typing = null;
  function startTyping(node, block) {
    typing?.();
    const { pace } = story.meta.stage;
    if (!pace || settings.reduceMotion || block.fx || block.spoiler || ['typewriter', 'typewriterSound'].includes(block.format?.anim)) return;
    // 글이 다 들어간 다음에 가려요 (그리기 함수가 붙인 뒤에 글을 채우기도 해요)
    queueMicrotask(() => {
      if (!node.isConnected) return;
      const finish = typeOut(node, pace, () => { if (typing === finish) typing = null; });
      typing = finish;
    });
  }

  /** 한 화면 모드에서 지금 상자에 쌓이는 중인 지문 */
  let pile = null;
  let textCut = null; // 바로 앞에 보여 준 글상자 (선택지가 그 아래에 이어 붙어요)
  function textUnit(block, text) {
    const length = String(text ?? '').length;
    const stacks = canStack(block, text);
    if (stacks && pile && pile.chars + length <= STAGE_STACKS[story.meta.stage.stack].chars) {
      pile.chars += length;
      return pile.unit;
    }
    const unit = cutLog.newUnit();
    textCut = unit;
    pile = stacks ? { unit, chars: length } : null;
    return unit;
  }
  /** 높이를 정한 글상자가 꽉 차면, 방금 온 문장부터 새 상자로 */
  function splitPile(node) {
    const unit = cutLog.split(node);
    textCut = unit;
    if (pile) pile = { unit, chars: node.textContent.length };
  }
  /** 블록 하나가 들어갈 자리. 이어지는 지문은 같은 상자에 쌓아요 */
  const named = Object.values(story.scenes).some((scene) => scene.blocks.some((b) => (b.type === 'narration' && b.who) || b.type === 'dialogue'));
  /** 한 화면 모드에서 보여 줄 모양: 대사에 이름표, 넘치는 지문은 상자 크기에 맞춰 여러 장으로 */
  function stageBlock(block) {
    if (!stageOn()) return block;
    const next = stageSpeech(block, (id) => character(id).name);
    const { lines } = story.meta.stage;
    if (!lines || next.type !== 'narration' || !isStageText(next) || next.spoiler || next.fx) return next;
    const probe = el('p', { class: `b-narration ${formatClass(next.format)}`.trim() });
    const plain = el('p', { class: 'b-narration', text: '가' });
    const sheet = el('div', { class: 'log stage-probe', 'aria-hidden': 'true', 'data-kind': 'text' }, probe, plain);
    page.append(sheet);
    const room = plain.offsetHeight * lines + 1;
    const fill = (part) => fillText(part, { names, vars: state.vars, facts: readerFacts() });
    const text = paginate(next.text, (part) => { probe.textContent = fill(part); return probe.offsetHeight <= room; });
    sheet.remove();
    return text === next.text ? next : { ...next, text };
  }
  function unitFor(block) {
    if (!stageOn()) return cutLog.newUnit();
    if (!needsReadingBeat(block)) return cutLog.newUnit();
    if (!isStageText(block)) {
      const host = block.type === 'choice' && textCut !== null && cutLog.isShown(textCut) ? textCut : cutLog.newUnit();
      pile = null;
      textCut = null;
      return host;
    }
    return textUnit(block, String(block.text ?? '').split('\n')[0]);
  }

  /** 「앞 서류를 띄워 둔 채」: 방금 본 서류의 사본을 글상자 위쪽에 남겨 둬요 */
  let heldSheet = null;
  function dropSheet() {
    heldSheet?.remove();
    heldSheet = null;
  }
  function holdSheet(block) {
    if (!isStageText(block) || block.over !== true) return dropSheet();
    if (heldSheet || !log.dataset.kind || log.dataset.kind === 'text') return;
    const sheets = [...log.children].filter((node) => !node.classList.contains('scene-title')).map((node) => node.cloneNode(true));
    if (!sheets.length) return;
    heldSheet = el('div', { class: 'stage-held', 'aria-hidden': 'true' }, el('div', { class: 'log', 'data-kind': 'card' }, sheets));
    for (const fold of heldSheet.querySelectorAll('details')) fold.open = true;
    for (const node of heldSheet.querySelectorAll('[id]')) node.removeAttribute('id');
    for (const node of heldSheet.querySelectorAll('button, a, input, select, textarea, summary, [tabindex]')) node.setAttribute('tabindex', '-1');
    root.append(heldSheet);
  }
  /** 서류가 글상자에 가리지 않게: 남는 자리에 맞춰 조금 줄이고, 그래도 길면 아래쪽(합계·비고)이 보이게 */
  function fitSheet() {
    if (!heldSheet?.isConnected) return;
    const sheet = /** @type {HTMLElement} */ (heldSheet.firstElementChild);
    const box = log.getBoundingClientRect();
    const frame = root.getBoundingClientRect();
    const top = head.getBoundingClientRect().bottom - frame.top;
    const room = box.top - frame.top - top - (named ? 34 : 8);
    if (room < 120) { heldSheet.style.setProperty('--held-top', `${top}px`); heldSheet.style.setProperty('--held-height', `${Math.max(120, frame.height - top - 80)}px`); return; }
    heldSheet.style.setProperty('--held-top', `${top}px`);
    heldSheet.style.setProperty('--held-height', `${room}px`);
    heldSheet.style.setProperty('--held-zoom', '1');
    const tall = sheet.offsetHeight + 20;
    heldSheet.style.setProperty('--held-zoom', String(Math.max(0.7, Math.min(1, room / tall)).toFixed(3)));
    heldSheet.scrollTop = heldSheet.scrollHeight;
  }
  const onResize = () => fitSheet();
  globalThis.addEventListener?.('resize', onResize);
  disposals.add(() => globalThis.removeEventListener?.('resize', onResize));

  let stageLayer = null;
  let stageKey = '';
  let preloaded = false;
  /** 장면이 바뀔 때 빈 화면이 비치지 않게 이 작품이 쓰는 기본 사진을 미리 받아 둬요 */
  function preloadPhotos(on) {
    if (!on || preloaded) return;
    preloaded = true;
    const places = [story.meta.stage.place, ...Object.values(story.scenes).flatMap((scene) => scene.blocks.map((b) => (b.type === 'stage' ? b.place : '')))];
    for (const src of new Set(places.map((place) => photoUrl(place ?? '')))) if (src) new Image().src = src;
  }
  /** 배경 사진(그림)과 글상자 자리를 지금 상태에 맞춤 */
  function paintStage() {
    const on = stageOn();
    root.classList.toggle('stage', on);
    if (!on) delete root.dataset.stageInk;
    root.classList.toggle('stage-preview', on && Boolean(scroller));
    const view = stageView(story.meta.stage, state.stage, state.place);
    if (on) {
      const { ink, halo, vars } = boxLook(story.meta.stage);
      for (const [name, value] of Object.entries({ ...vars, '--stage-y': String(view.y), '--stage-rest': String(100 - view.y) })) root.style.setProperty(name, value);
      Object.assign(log.dataset, { ink, align: story.meta.stage.align });
      root.dataset.stageInk = ink;
      root.classList.toggle('speech-dim', story.meta.speech === 'dim');
      log.toggleAttribute('data-halo', halo);
      log.toggleAttribute('data-fixed', story.meta.stage.lines > 0);
      log.toggleAttribute('data-named', named);
    }
    const photo = on && view.image ? story.assets?.[view.image] : null;
    preloadPhotos(on);
    const src = photo ? photo.data : on ? photoUrl(view.place ?? '') : '';
    const key = photo ? view.image : on && view.place ? view.place : '';
    const tune = () => { // 이 배경만 따로 정한 어둡기·흐리기. 사라지는 앞 배경은 자기 값 그대로
      const { dim, blur } = view;
      const { vars } = boxLook({ ...story.meta.stage, ...(dim === undefined ? {} : { dim }), ...(blur === undefined ? {} : { blur }) });
      for (const name of ['--stage-light', '--stage-blur']) stageLayer?.style.setProperty(name, vars[name]);
    };
    if (key === stageKey) { if (on) tune(); return; }
    stageKey = key;
    const old = stageLayer;
    stageLayer = src ? el('img', { class: 'stage-bg', src, alt: '', 'aria-hidden': 'true', draggable: 'false' })
      : key ? el('div', { class: `stage-bg place-bg in-preview place-${key}`, 'aria-hidden': 'true' }) : null;
    if (stageLayer) { tune(); root.prepend(stageLayer); }
    if (!old) return;
    if (settings.reduceMotion) old.remove();
    else {
      old.classList.add('leaving');
      setTimeout(() => old.remove(), 800);
    }
  }

  function paintMatchClock(animate = false, liveMs = null) {
    const cue = readMatchClock(state.matchClock);
    root.classList.toggle('has-matchclock', Boolean(cue));
    if (cue && Number.isFinite(liveMs)) cue.ms = liveMs;
    matchClock.show(cue, { animate, live: liveMs !== null });
  }

  let tapScoreHide = 0;
  function paintTapScore(cue = readTapScore(state.tapScore), changed = false) {
    clearTimeout(tapScoreHide);
    tapScoreHide = 0;
    const shown = Boolean(cue && !settings.readAll && !destroyed);
    root.classList.toggle('has-tapscore', shown);
    tapScoreBar.hidden = !shown;
    tapScoreBar.classList.remove('tap-score-step', 'tap-score-goal');
    if (!shown) return;
    tapScoreLabel.textContent = fillText(cue.label, { names, vars: state.vars });
    tapScoreDigits.textContent = `${cue.home} : ${cue.away}`;
    const goal = cue.home === cue.target;
    tapScoreBar.classList.toggle('tap-score-goal', goal);
    if (changed && !settings.reduceMotion && !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      tapScoreDigits.getBoundingClientRect();
      tapScoreBar.classList.add('tap-score-step');
    }
    if (goal) tapScoreHide = setTimeout(() => paintTapScore(null), 720);
  }

  function bumpTapScore() {
    if (settings.readAll || destroyed || finished) return;
    const next = advanceTapScore(state.tapScore);
    if (!next) return;
    state = { ...state };
    if (next.home >= next.target) delete state.tapScore;
    else state.tapScore = next;
    paintTapScore(next, true);
  }

  function refreshOneCut() {
    clearSfxWord(root, true);
    root.classList.toggle('onecut', oneCut());
    cutLog.setMode(oneCut());
    if (story.meta.stage) {
      // 스크롤로 바꿀 때는 원본 서류가 이미 본문에 돌아왔어요.
      // 한 화면에서만 쓰는 복제 소품이 남으면 본문 위를 가려요.
      if (!stageOn()) {
        dropSheet();
        log.removeAttribute('data-hush');
        pile = null;
        textCut = null;
      }
      paintStage();
      setPlace(state.place);
    }
    refreshMessengerCuts(page);
  }
  refreshOneCut();

  // ── 위쪽 바 자동 숨김: 아래로 읽어 내려가면 0.3초 동안 스르륵 숨고, 화면을 탭하거나 위로 올리면 다시 나옴 ──
  let lastY = scrollY();
  let keepBarsUntil = 0;
  function showBars(ms = 0) {
    root.classList.remove('bars-hidden');
    keepBarsUntil = Date.now() + ms;
  }
  function onScroll() {
    const y = scrollY();
    if (y > lastY + 6 && y > 80 && Date.now() > keepBarsUntil) root.classList.add('bars-hidden');
    else if (y < lastY - 6 || y <= 80) root.classList.remove('bars-hidden');
    lastY = y;
  }
  scrollBox.addEventListener('scroll', onScroll, { passive: true });
  header.addEventListener('focusin', () => showBars(2400));

  // ── 문장을 길게 누르면(0.55초) 인용 카드 ──
  const QUOTABLE = '.b-narration, .m-bubble, .b-dialogue p, .d-text';
  let pressTimer = 0;
  let pressAt = null;
  let swallowClick = false;
  page.addEventListener('pointerdown', (e) => {
    const target = onQuote && e.target instanceof Element ? e.target.closest(QUOTABLE) : null;
    if (!target || target.closest('.b-spoiler:not(.revealed), .typing, .hesitate')) return;
    pressAt = { x: e.clientX, y: e.clientY };
    clearTimeout(pressTimer);
    pressTimer = setTimeout(() => {
      const text = (target.textContent ?? '').trim();
      if (!text) return;
      swallowClick = true;
      setTimeout(() => { swallowClick = false; }, 700);
      onQuote(text);
    }, 550);
  });
  page.addEventListener('pointermove', (e) => {
    if (pressAt && Math.hypot(e.clientX - pressAt.x, e.clientY - pressAt.y) > 10) clearTimeout(pressTimer);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) page.addEventListener(type, () => clearTimeout(pressTimer));

  // 모바일의 터치 활성화는 pointerup부터 유효해요. 키보드·보조기기의 실제 버튼 활성화도 지원합니다.
  const awaken = (event) => {
    if (!event.isTrusted) return;
    hasReaderGesture = true;
    if (!settings.sfxMuted && !settings.reduceMotion) sfx.unlockAudio(event);
    syncRain();
  };
  root.addEventListener('pointerup', awaken, true);
  attachReaderTap(root, {
    awaken,
    consume() {
      // 길게 눌러 인용 카드를 연 직후의 탭은 '다음'으로 치지 않아요.
      if (!swallowClick) return false;
      swallowClick = false;
      return true;
    },
    tap,
  });

  function onKey(event) {
    if (!root.isConnected) return;
    if (document.querySelector('.sheet-backdrop')) return; // 메뉴가 열려 있으면 무시
    if (!event.defaultPrevented && (event.key === 'Enter' || event.key === ' ') &&
        !event.target.closest('button, a, input, textarea, select, summary, [contenteditable], .doc-sheet-scroll, .onecut-history')) {
      event.preventDefault();
      awaken(event);
      tap();
    }
  }
  document.addEventListener('keydown', onKey);

  function tap() {
    if (typing) { typing(); return; } // 나오는 중이면 먼저 문장을 끝까지
    clearEcho();
    clearCuts(root);
    clearCinematic(root);
    if (root.classList.contains('bars-hidden')) showBars(2500); // 숨은 바를 꺼내고 잠깐 그대로 둠
    clearTimeout(autoTimer);
    if (busy) {
      stopThriller();
      fastForward();
    }
    else if (pending.length) showPending(true);
    else advance(true);
  }

  function dismissAsides() {
    if (settings.readAll) return;
    for (const node of log.querySelectorAll('.fmt-delivery-aside:not(.monologue-dismissed)')) {
      node.classList.add('monologue-dismissed');
    }
  }

  /** 남겨 둔 다음 줄 하나 보여 주기 */
  function showPending(fromTap = false) {
    clearSfxWord(root);
    dismissAsides();
    const next = pending.shift();
    if (next && fromTap === true && state.tapScore) {
      bumpTapScore();
      onProgress?.(state);
    }
    try {
      next?.();
    } finally {
      updateHint();
      scheduleAuto();
    }
  }

  // ── 자동 진행: 탭하지 않아도 정한 시간마다 다음 블록 (선택지에서는 멈춤) ──
  let autoTimer = null;
  function scheduleAuto() {
    clearTimeout(autoTimer);
    const delay = AUTO_DELAYS[settings.auto];
    if (!delay || finished || waitingChoice !== null || !root.isConnected) return;
    autoTimer = setTimeout(() => {
      if (!root.isConnected) return;
      if (cutLog.reviewing() || document.querySelector('.sheet-backdrop')) return scheduleAuto(); // 메뉴를 보는 중에는 기다림
      if (busy) return;
      if (pending.length) showPending();
      else advance();
    }, delay);
  }

  // ── 시간 연출 ──
  function wait(ms) {
    if (fast || settings.reduceMotion) return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        wakers.delete(done);
        resolve();
      };
      const timer = setTimeout(done, ms);
      wakers.add(done);
    });
  }
  /** 블록 안에서 시간이 걸리는 연출(전화 통화 등). 그동안 탭하면 빨리감기 */
  async function animate(fn) {
    busy = true;
    fast = false;
    hint.hidden = false;
    try {
      await fn();
    } finally {
      busy = false;
      fast = false;
      updateHint();
    }
  }

  function fastForward() {
    fast = true;
    for (const wake of [...wakers]) wake();
  }

  function scroll() {
    if (quietScroll) return;
    if (stageOn()) {
      page.scrollTo({ top: page.scrollHeight, behavior: settings.reduceMotion ? 'auto' : 'smooth' });
      return;
    }
    const last = log.lastElementChild;
    if (!last) return;
    // 마지막 블록의 아래쪽이 '탭하면 계속' 안내에 가리지 않게 스크롤
    const bottom = scroller ? scroller.getBoundingClientRect().bottom : window.innerHeight;
    const phone = root.querySelector('.clock-dock');
    const clearBottom = phone ? phone.offsetHeight : Math.max(66, hint.offsetHeight + 24);
    const overflow = last.getBoundingClientRect().bottom - (bottom - clearBottom);
    if (overflow > 0) scrollBox.scrollBy({ top: overflow, behavior: settings.reduceMotion ? 'auto' : 'smooth' });
  }

  function character(id) {
    if (id === 'me') return { name: names['이름'] ?? '나', messengerName: names['이름'] ?? '나', color: 'var(--color-accent-strong)' };
    return story.characters[id] ?? { name: id ?? '???', messengerName: id ?? '???', color: 'var(--color-character-fallback)' };
  }

  // 화면 밖 독자의 사실: {지금시각} {요일} {읽은시간} (+ main.js가 주는 {엔딩수}). 기기·알림을 건드리지 않고 시계만 읽어요
  const openedAt = Date.now();
  function readerFacts() {
    const now = new Date();
    const minutes = Math.max(1, Math.round((Date.now() - openedAt) / 60000));
    return {
      지금시각: now.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' }),
      요일: now.toLocaleDateString('ko-KR', { weekday: 'long' }),
      읽은시간: `${minutes}분`,
      ...(extraFacts?.() ?? {}),
    };
  }

  function rainAllowed() {
    return !destroyed && !finished && hasReaderGesture && !document.hidden &&
      !settings.sfxMuted && !settings.reduceMotion && !settings.readAll;
  }

  // 작품 전체 흩날림: 읽는 화면에서만 (미리보기 칸·연출 끄기·모두 보기에서는 쉬어요)
  const ambientFx = story.meta.ambient ? createAmbient(story.meta.ambient) : null;
  function syncAmbient() {
    ambientFx?.sync(!destroyed && !scroller && !settings.reduceMotion && !settings.readAll &&
      !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  }

  function syncRain() {
    if (!rainAllowed() || !rainRequested) {
      rain?.stop();
      rain = null;
    } else if (!rain) rain = sfx.startRain({ allowed: () => rainAllowed() && rainRequested });
  }

  function setRain(mode) {
    rainRequested = mode === 'rain';
    syncRain();
  }

  function startRadio() {
    if (destroyed || finished || !hasReaderGesture || document.hidden || settings.sfxMuted || settings.reduceMotion) return null;
    if (radio?.active) return radio;
    const noise = sfx.radio();
    if (!noise) return null;
    const handle = {
      get active() { return radio === handle; },
      set(level) { if (radio === handle) noise.set(level); },
      stop() {
        if (radio !== handle) return;
        radio = null;
        noise.stop();
      },
    };
    radio = handle;
    return handle;
  }

  const onVisibility = () => {
    syncRain();
    if (document.hidden) {
      stopThriller();
      radio?.stop();
      crowd?.silence();
    }
  };
  document.addEventListener('visibilitychange', onVisibility);

  function clearEcho() {
    clearTimeout(echoTimer);
    echoOverlay?.remove();
    echoOverlay = null;
  }

  function stopThriller() {
    for (const effect of activeThrillers.splice(0)) effect.stop();
  }

  function thrillerSound(id, options, layer = false) {
    const allowed = () => !destroyed && hasReaderGesture && !settings.sfxMuted && !settings.reduceMotion && !settings.readAll && !document.hidden && !fast;
    if (!allowed()) return;
    if (!layer) stopThriller();
    const effect = sfx.playEffect(id, { ...options, allowed });
    if (!effect) return;
    // Cue + paragraph may share a beat (e.g. a shutter followed by its impact).
    if (activeThrillers.length >= 2) activeThrillers.shift().stop();
    activeThrillers.push(effect);
  }

  function startCrowd() {
    crowd?.stop();
    let audio = null;
    let stopped = false;
    const allowed = () => !stopped && !destroyed && hasReaderGesture && !document.hidden &&
      !settings.sfxMuted && !settings.reduceMotion && !settings.readAll && !document.hidden && !fast;
    const silence = () => {
      audio?.stop();
      audio = null;
    };
    const handle = {
      setLevel(ratio) {
        if (!allowed()) { silence(); return; }
        if (!audio && ratio > 0) audio = sfx.startCheerCrowd({ allowed });
        audio?.setLevel(ratio);
      },
      silence,
      stop() {
        silence();
        stopped = true;
        if (crowd === handle) crowd = null;
      },
    };
    crowd = handle;
    return handle;
  }

  function makeContext(extra = {}, block = null, unit = cutLog.newUnit()) {
    let reportedBlock = false;
    const append = (node, group = unit) => {
      const freshCut = stageOn() && !cutLog.isShown(group);
      if (stageOn() && (freshCut || !log.dataset.kind)) {
        holdSheet(block);
        const who = isStageText(block) ? block.who : '';
        log.toggleAttribute('data-spoken', Boolean(who) || isSpoken(block?.text));
        log.removeAttribute('data-hush');
        log.toggleAttribute('data-grow', block?.type === 'choice');
        if (who) cutLog.append(el('span', { class: 'stage-name', text: who === 'me' ? character('me').name : fillText(who, { names, vars: state.vars, facts: readerFacts() }) }), group);
      } else if (stageOn() && block?.type === 'choice') log.toggleAttribute('data-grow', true);
      cutLog.append(node, group);
      if (stageOn() && node.parentElement === log && (freshCut || !log.dataset.kind)) page.dataset.kind = log.dataset.kind = stageKind(block);
      if (freshCut && heldSheet) fitSheet();
      if (!freshCut && log.hasAttribute('data-fixed') && isStageText(block) && log.scrollHeight > log.clientHeight + 1) splitPile(node);
      if (!reportedBlock && !extra.instant && !destroyed && extra.readerLocation) {
        reportedBlock = true;
        onBlockShown?.(extra.readerLocation);
      }
      if (!extra.instant) applyCutFocus(root, node);
      extra.trackNode?.(node);
      playOnce();
      if (stageOn() && !extra.instant && isStageText(block)) startTyping(node, block);
      if (freshCut) page.scrollTop = 0; // 긴 문서는 첫 줄부터
      else if (!extra.instant && !extra.skipAutoscroll) scroll();
    };
    const name = sfx.blockSound(block);
    const staggeredKnock = name === 'knock' && block.type === 'narration' && !block.spoiler && !settings.reduceMotion && !fast && knockBeats(block.text);
    let sounded = false;
    const playOnce = () => {
      if (sounded || extra.instant || staggeredKnock || !name) return;
      sounded = true;
      thrillerSound(name, { repeat: block.sfxRepeat }, extra.layerSound);
    };
    return {
      story,
      documentDate,
      commentAfterNextWork: serial !== 'standalone' && !inlineFinishComment && actions.finishedComment
        && isFinalAuthoredLink(story.scenes[state.sceneId]?.blocks, block)
        ? () => { inlineFinishComment = true; return actions.finishedComment(); } : null,
      names,
      vars: state.vars,
      instant: false,
      reduceMotion: settings.reduceMotion,
      noTimer: settings.reduceMotion || settings.noTimer,
      readAll: Boolean(settings.readAll),
      onDispose: (fn) => { disposals.add(fn); return () => disposals.delete(fn); },
      text: (s) => fillText(s, { names, vars: state.vars, facts: readerFacts() }),
      markedText: (s) => fillText(s, { names, vars: state.vars, mark: true, facts: readerFacts() }), // 지문·대사: 이름 자리에 밑줄
      append,
      splitCuts: stageOn(),
      appendCutLine: (node) => append(node, stageOn() && block ? textUnit(block, node.textContent) : cutLog.newUnit()),
      oneCut,
      scroll,
      replayCheckpoint: state.replayCheckpoint,
      quiet: () => quietScroll, // 한 번에 다 보기 중: 블록이 스스로 화면을 옮기지 않게
      wait,
      // 한 줄씩 읽기: 이 일을 다음 탭으로 미룸 (한 번에 다 보기·불러오기에서는 없음)
      later: settings.readAll ? null : (fn) => pending.push(fn),
      character,
      onEnding,
      actions,
      endingRate,
      seenCount,
      stage: root,
      insideScroller: Boolean(scroller),
      authorPreview,
      cinematicScroller: scroller,
      thrillerSound: (id, options) => { if (!extra.instant) thrillerSound(id, options, extra.layerSound); },
      prepareHighfiveContact: () => {
        if (!extra.instant && !settings.sfxMuted && !settings.reduceMotion) {
          sfx.prefetchSceneSounds({ blocks: [{ type: 'highfive' }] });
        }
      },
      playStoryVnReject: (event) => {
        if (extra.instant || destroyed || finished || document.hidden || settings.sfxMuted ||
            settings.reduceMotion || settings.readAll || !event?.isTrusted) return;
        awaken(event);
        sfx.storyVnRejectBeep();
      },
      playDesktopClick: (event) => {
        const allowed = () => !extra.instant && !destroyed && !document.hidden && !settings.sfxMuted && !settings.reduceMotion;
        if (!event?.isTrusted || !allowed()) return;
        awaken(event);
        sfx.playEffect('click', { allowed, immediate: true });
      },
      awakenDeskCall: (event) => {
        if (!authorPreview && !extra.instant && !settings.sfxMuted && !settings.reduceMotion && event?.isTrusted) awaken(event);
      },
      deskCallCue: (name, localAllowed) => {
        const allowed = () => !authorPreview && !extra.instant && !destroyed && !finished && hasReaderGesture &&
          !document.hidden && !settings.sfxMuted && !settings.reduceMotion && !settings.readAll && localAllowed();
        return allowed() ? sfx.playEffect(name, { allowed, immediate: true }) : null;
      },
      deskCallSound: (key, localAllowed) => {
        const allowed = () => !authorPreview && !extra.instant && !destroyed && !finished && hasReaderGesture &&
          !document.hidden && !settings.sfxMuted && !settings.reduceMotion && !settings.readAll && localAllowed();
        return allowed() ? sfx.playDeskCallTransient(key) : null;
      },
      playHighfiveContact: (event) => {
        if (extra.instant || !event?.isTrusted || document.hidden || settings.sfxMuted || settings.reduceMotion) return;
        // The alternative button stops bubbling. Unlock using the actual success
        // event here, including pointer-up and keyboard button activation.
        awaken(event);
        thrillerSound('highfive-clap', undefined, true);
      },
      playOnce,
      animate,
      skipping: () => fast, // 탭해서 빨리감기 중인지 (타이핑 효과는 바로 끝내요)
      startCheerCrowd: () => extra.instant ? null : startCrowd(),
      startRadio: () => extra.instant ? null : startRadio(),
      isSoundMuted: () => settings.sfxMuted === true,
      typingTick: () => {
        if (!extra.instant && !destroyed && !finished && hasReaderGesture && !document.hidden && !fast &&
            !settings.sfxMuted && !settings.reduceMotion && !settings.readAll &&
            !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) sfx.proseTypingTick();
      },
      sound: () => (extra.instant || settings.sfxMuted || settings.reduceMotion ? null : sfx),
      cutAmbient: () => { if (!extra.instant) setRain('cut'); },
      setPlace,
      hush: () => { if (stageOn()) { pile = null; textCut = null; log.toggleAttribute('data-hush', true); } },
      setStage: () => { pile = null; paintStage(); },
      armEcho: (text) => { if (!extra.instant) echoText = text; },
      lastChoice: () => lastChoice,
      calls: () => (Array.isArray(state.calls) ? state.calls : []), // 통화 기록 (휴대폰 통화 앱)
      items: () => (Array.isArray(state.items) ? state.items : []), // 모은 증거·단서 (추리 보드)
      journal: (book) => state.journals?.[book] ?? null, // 같은 이름 일지의 지난 장 ([일지])
      posterShare,
      endingExtras, // 엔딩 아래에 붙일 것 (엔딩 카드·여운 키워드·응원 쪽지 등, main.js가 줌)
      vibrate: (pattern) => { // 짧은 진동 (독자가 끄면 조용, 지원 안 하는 휴대폰은 무시)
        if (settings.vibrateOff) return;
        try { navigator.vibrate?.(pattern); } catch { /* 무시 */ }
      },
      ...extra,
    };
  }

  /**
   * 장소 배경 ([배경: 체육관]): 본문 뒤에 아주 연한 그림 한 장. 장면이 바뀌어도 다음 [배경]까지 남아요.
   * 바뀔 때는 새 그림이 0.8초 동안 겹쳐 나타나고 예전 그림은 사라져요 (움직임 줄이기면 바로 바뀜)
   */
  let placeLayer = null;
  function setPlace(place) {
    if (stageOn()) paintStage();
    const name = stageOn() ? '' : PLACE_MOODS.includes(place) && place !== 'paper' ? place : '';
    if ((root.dataset.place ?? '') === name) return;
    if (name) root.dataset.place = name;
    else delete root.dataset.place;
    const old = placeLayer;
    placeLayer = name ? el('div', { class: `place-bg place-${name}${scroller ? ' in-preview' : ''}`, 'aria-hidden': 'true' }) : null;
    if (placeLayer) root.prepend(placeLayer);
    if (!old) return;
    if (settings.reduceMotion) old.remove();
    else {
      old.classList.add('leaving');
      setTimeout(() => old.remove(), 800);
    }
  }

  let sceneDark = false;
  function paintSceneDark() {
    const active = showSceneDark(sceneDark, settings);
    root.toggleAttribute('data-scene-dark', active);
    onSceneDark?.(active);
  }

  function drawSceneTitle(restoreAmbience = false) {
    pile = null;
    if (!restoreAmbience) paintTapScore(null);
    sceneDark = restoreAmbience && sceneDarkFromTrail(story.scenes[state.sceneId]?.blocks, state.trail);
    paintSceneDark();
    if (!settings.sfxMuted && !settings.reduceMotion) sfx.prefetchSceneSounds(story.scenes[state.sceneId]);
    prefetchSfxWords(story.scenes[state.sceneId]);
    if (!settings.reduceMotion && !glWarm && storyWantsGl(story, isGlBlock)) { glWarm = true; warmGl(); }
    crowd?.stop();
    stopYouTubeMusic(root);
    const scene = story.scenes[state.sceneId];
    let ambience = story.meta.backgroundSound ?? 'cut';
    if (restoreAmbience) {
      for (const entry of state.trail) {
        const block = scene?.blocks[entry.index];
        if (block?.type === 'ambient') ambience = block.mode;
      }
    }
    setRain(ambience);
    const echo = echoText;
    echoText = '';
    clearEcho();
    // 노출 전후 본문은 그대로고, 남는 문장은 포인터를 가로채지 않는 잠깐의 겹침이에요.
    if (echo && !settings.reduceMotion && !settings.readAll && !fast) {
      echoOverlay = el('div', { class: `scene-echo${scroller ? ' as-preview' : ''}`, 'aria-hidden': 'true' }, el('p', { text: echo }));
      if (scroller) {
        echoOverlay.style.setProperty('--scene-echo-top', `${scroller.scrollTop}px`);
        echoOverlay.style.setProperty('--scene-echo-height', `${scroller.clientHeight}px`);
      }
      root.append(echoOverlay);
      echoTimer = setTimeout(clearEcho, 1150);
    }
    delete root.dataset.mood; // 장면이 바뀌면 분위기는 원래대로
    for (const card of root.querySelectorAll('.b-call.open')) closeCallCard(card); // 장면이 바뀌면 통화도 끝
    const title = story.scenes[state.sceneId]?.title;
    topTitle.textContent = title ? fillText(title, { names, vars: state.vars }) : story.meta.title;
    const heading = sceneHeading(title ? topTitle.textContent : '', episodes.indexOf(state.sceneId), episodes.length, actions?.publishedEpisodeNo);
    if (heading) {
      cutLog.append(el('h2', { class: 'scene-title', text: heading }), cutLog.newUnit());
    }
  }

  function showNotice(text, unit = cutLog.newUnit()) {
    cutLog.append(el('p', { class: 'notice', text }), unit);
    scroll();
  }

  function finish(message) {
    finished = true;
    sceneDark = false;
    paintSceneDark();
    matchClock.show(null);
    root.classList.remove('has-matchclock');
    paintTapScore(null);
    setRain('cut');
    updateHint();
    if (message) {
      const unit = cutLog.newUnit();
      showNotice(message, unit);
      cutLog.append(el('div', { class: 'e-actions' },
        actions.stuck ? el('button', { class: 'btn primary', type: 'button', text: '작가에게 알리기 (막힌 곳)', onclick: () => actions.stuck() }) : null,
        el('button', { class: 'btn', type: 'button', text: '처음부터 다시 하기', onclick: actions.restart }),
        el('button', { class: 'btn ghost', type: 'button', text: '타이틀로', onclick: actions.title }),
      ), unit);
    }
  }

  function finishEpisode(nextGame) {
    finish();
    stopThriller();
    stopYouTubeMusic(root);
    const near = actions.episodeNeighbors?.(state.sceneId) ?? null;
    const follow = nextGame ? el('button', { class: 'btn primary ep-nav-next', type: 'button', text: '다음 화 ›', onclick: (event) => {
      if (destroyed || follow.disabled) return;
      follow.disabled = true;
      if (actions.nextEpisode) return actions.nextEpisode(nextGame, event);
      card.remove();
      state = nextGame;
      finished = false;
      drawSceneTitle();
      advance();
    } }) : actions.nextPublishedEpisode ? el('a', { class: 'btn primary ep-nav-next', href: actions.nextPublishedEpisode.href,
      text: '다음 화 ›' }) : null;
    const prev = near?.prev ? el('a', { class: 'btn ghost ep-nav-prev', href: near.prev.href, text: `‹ ${near.prev.no}화` }) : el('span', { class: 'ep-nav-gap' });
    const card = el('section', { class: 'episode-finish', 'aria-label': '회차 마무리' },
      el('h2', { text: follow || (actions.publishedEpisodeNo && actions.hasAuthoredNext) ? `${actions.publishedEpisodeNo ?? episodes.indexOf(state.sceneId) + 1}화 끝`
        : serial === 'complete' ? '마지막 화까지 읽었어요' : '공개된 회차를 모두 읽었어요' }),
      !follow && !inlineFinishComment && !(actions.publishedEpisodeNo && actions.hasAuthoredNext) && serial === 'ongoing' ? el('p', { class: 'hint', text: '다음 화가 올라오면 여기서 이어 읽을 수 있어요.' }) : null,
      follow && near?.next ? el('p', { class: 'episode-next-title', text: `다음 화 · ${near.next.label}` }) : null,
      el('div', { class: 'episode-finish-actions episode-nav' }, prev,
        actions.openEpisodes ? el('button', { class: 'btn ghost', type: 'button', text: '목록', onclick: () => actions.openEpisodes() })
          : actions.episodeList ? el('a', { class: 'btn ghost', href: actions.episodeList, text: '목록' })
          : el('button', { class: 'btn ghost', type: 'button', text: '타이틀로', onclick: actions.title }),
        follow ?? el('span', { class: 'ep-nav-gap' })),
      !inlineFinishComment ? actions.finishedComment?.() : null,
    );
    const unit = cutLog.newUnit();
    const note = follow ? null : afterwordNote(story, (value) => fillText(value, { names, vars: state.vars, facts: readerFacts() }));
    if (note) cutLog.append(note, unit);
    cutLog.append(card, unit);
    scroll();
  }

  const FOCUSABLE = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex="0"]';
  function focusCandidates() {
    return [...root.querySelectorAll(FOCUSABLE)];
  }

  function focusNewControl(previousControls) {
    if (!previousControls || (document.activeElement !== hint && document.activeElement !== document.body)) return;
    const active = focusCandidates().find((node) =>
      !previousControls.has(node) && node.getClientRects().length > 0 && !node.closest('[hidden], [aria-hidden="true"]'));
    (active ?? log).focus({ preventScroll: true });
  }

  function updateHint() {
    hint.hidden = finished || waitingChoice !== null;
  }

  // ── 진행 ──
  async function advance(fromTap = false) {
    if (busy || finished || waitingChoice !== null) return;
    if (pending.length) return showPending(fromTap);
    // The tap that first reveals the display isn't a point, nor are automatic advances.
    let countTap = fromTap === true && Boolean(state.tapScore);
    const countBeat = (...blocks) => {
      if (!countTap || !blocks.some((b) => b.type !== 'ending' && !isPausing(b) && needsReadingBeat(b))) return;
      countTap = false;
      bumpTapScore();
    };
    dismissAsides();
    clearSfxWord(root);
    busy = true;
    fast = false;
    const all = Boolean(settings.readAll);
    let sceneJumps = 0;
    let drawn = 0;
    let layerSound = false;
    const previousControls = document.activeElement === hint ? new Set(focusCandidates()) : null;
    try {
      while (true) {
        if (all) fast = true; // 한 번에 다 보기: 타이핑·말풍선 연출은 기다리지 않고 바로
        if (all && drawn > 0) quietScroll = true;
        const result = step(story, state);
        if (result.kind === 'error') {
          finish(result.message);
          break;
        }
        if (result.kind === 'deadEnd') {
          if (afterwordText(story)) { finish(); drawAfterword(makeContext()); scroll(); break; }
          finish('이야기가 여기서 끊겼어요. (작가가 다음 장면을 아직 연결하지 않았어요)');
          break;
        }
        state = result.game;
        if (result.kind === 'episodeEnd') {
          finishEpisode(result.nextGame);
          break;
        }
        if (result.kind === 'scene') {
          countTap = false;
          if (++sceneJumps > 100) {
            finish('장면이 끝없이 돌고 있어요. 작품 연결을 확인해 주세요.');
            break;
          }
          drawSceneTitle();
          continue;
        }

        if (result.block.type === 'tapscore') {
          countTap = false;
          paintTapScore();
          continue;
        }
        if (result.block.type === 'matchclock') {
          paintMatchClock(result.block.action === 'set');
          continue; // an author cue, not an extra reading tap
        }
        if (result.block.type === 'ambient') {
          setRain(result.block.mode);
          continue;
        }
        if (result.block.type === 'effect' && ['scene-dark', 'scene-mode-reset'].includes(result.block.effect)) {
          sceneDark = result.block.effect === 'scene-dark';
          paintSceneDark();
          continue;
        }
        const draw = drawerFor(result.block);
        if (!draw) continue; // 모르는 블록(미래 버전 기능)은 건너뜀

        const next = story.scenes[state.sceneId]?.blocks[result.index + 1];
        const blocks = story.scenes[state.sceneId]?.blocks;
        if (pairedWithPrevious(blocks, result.index + 1) && DRAWERS[next.type] && evaluate(next.if, state.vars)) {
          countBeat(result.block, next);
          pile = null;
          const held = await drawPair(result, next, layerSound);
          if (held || destroyed) break;
          if (!needsReadingBeat(result.block) && !needsReadingBeat(next)) {
            layerSound ||= Boolean(sfx.blockSound(result.block) || sfx.blockSound(next));
            continue;
          }
          layerSound = false;
          drawn += 1;
          if (all && drawn < 500) continue;
          break;
        }

        const unit = resumedPair?.index === result.index ? resumedPair.unit : unitFor(stageBlock(result.block));
        resumedPair = null;
        if (isPausing(result.block)) {
          const blockIndex = result.index;
          const sceneId = state.sceneId;
          const turn = {};
          choiceView = turn;
          const linkedClock = linkMatchClock(result.block) && Boolean(readMatchClock(state.matchClock));
          const count = draw(result.block, makeContext({
            readerLocation: onBlockShown && { sceneId, index: blockIndex },
            matchClock: linkedClock ? (ms) => { if (choiceView === turn) paintMatchClock(false, ms); } : null,
            layerSound,
            phoneNext: linkedPopupRoom(result.block, next) && evaluate(next.if, state.vars),
            onChoose: (optionIndex, extra) => {
              if (choiceView === turn) pick(blockIndex, optionIndex, extra);
            },
            // 잠금장치: 틀린 횟수 (game에 저장 → 새로고침해도 이어짐)
            tries: () => triesOf(state, blockIndex),
            addTry: () => {
              if (choiceView !== turn) return triesOf(state, blockIndex);
              state = recordTry(state, blockIndex);
              onProgress?.(state);
              return triesOf(state, blockIndex);
            },
            // 제한 시간: 시작 시각·흐른 시간을 game에 (자동 저장 → 새로고침·탭 전환에도 이어짐)
            timer: () => timerOf(state, blockIndex),
            setTimer: (t, save = true) => {
              if (choiceView !== turn || state.sceneId !== sceneId) return;
              state = setTimer(state, blockIndex, t);
              if (save) onProgress?.(state);
            },
            timerOff: Boolean(settings.noTimer || (linkedClock && settings.reduceMotion)), // 독자가 '시간 제한 끄기'를 켰으면 시간이 흐르지 않음
            wasPicked: (optionIndex) => Boolean(picked?.has(`${sceneId}|${blockIndex}|${optionIndex}`)),
          }, result.block, unit));
          if (count === 0) finish('고를 수 있는 선택지가 없어요. (작가가 조건을 확인해야 해요)');
          else waitingChoice = blockIndex;
          break;
        }

        countBeat(result.block);
        await draw(styleSpeech(stageBlock(result.block), story.meta.speech), makeContext({ layerSound, phonePrelude: popupPrelude(blocks, result.index),
          readerLocation: onBlockShown && needsReadingBeat(result.block) && { sceneId: state.sceneId, index: result.index },
        }, result.block, unit));
        if (result.changes?.length) showChanges(result.changes); // 단서·아이템에 붙인 변수 바꾸기
        if (result.block.type === 'ending') finish();
        if (result.block.type === 'music' && !result.block.youtubeUrl) setBgm(fillText(result.block.title || '제목 없는 노래', { names, vars: state.vars }));
        if (!needsReadingBeat(result.block)) {
          layerSound ||= Boolean(sfx.blockSound(result.block));
          continue;
        }
        layerSound = false;
        drawn += 1;
        if (all && !finished && drawn < 500) continue; // 한 번에 다 보기: 선택지·엔딩까지 이어서
        break;
      }
    } finally {
      busy = false;
      fast = false;
      quietScroll = false;
      updateHint();
      if (hint.hidden) focusNewControl(previousControls);
      scheduleAuto();
      updateProgress();
      onProgress?.(state);
      flushPair?.();
    }
  }

  function popupPrelude(blocks, index) {
    if (!blocks || index < 1 || !linkedPopupRoom(blocks[index - 1], blocks[index])) return [];
    const entry = state.trail.find(item => item.index === index - 1);
    return phonePopupMessages(blocks[index - 1], entry?.phoneArrived, story.characters);
  }

  function drawerFor(block) {
    if (block.type === 'effect' && ['scene-dark', 'scene-mode-reset'].includes(block.effect)) return null;
    if (soundOnlyNarration(block)) return DRAWERS.sound;
    const draw = DRAWERS[block.type];
    const cinematic = CINEMATIC_BLOCKS.includes(block.type) && cinematicEffect(block.screenFx);
    if (cinematic) return (line, ctx) => {
      const result = draw(line, ctx);
      drawCinematic(cinematic, { ...ctx, playOnce: undefined }, { color: line.screenColor, ms: line.screenMs, strength: line.screenStrength });
      return result;
    };
    if (block.type !== 'narration' || !INLINE_SCREEN_EFFECTS.includes(block.screenFx)) return draw;
    return async (line, ctx) => {
      if (ctx.instant || ctx.reduceMotion || ctx.skipping?.()) return draw(line, ctx);
      // Start with the paragraph, but leave the paragraph's own sound in charge of timing.
      const visual = DRAWERS.effect({ type: 'effect', effect: line.screenFx, blackoutHoldMs: line.blackoutHoldMs, blackoutColor: line.blackoutColor,
        screenColor: line.screenColor, screenMs: line.screenMs, screenGlyph: line.screenGlyph, screenAmount: line.screenAmount, screenScale: line.screenScale, screenStrength: line.screenStrength }, { ...ctx, playOnce: undefined });
      await Promise.all([draw(line, ctx), visual]);
    };
  }

  // Start both renderers before waiting. Story state still advances in manuscript
  // order: a second puzzle solved early cannot skip the first or win a branch race.
  async function drawPair(first, second, layerSound) {
    const unit = cutLog.newUnit();
    const firstPauses = isPausing(first.block);
    const secondPauses = isPausing(second);
    const tail = first.index + 1;
    const pairScene = state.sceneId;
    let tailShown = false;
    const nodes = [];
    const selections = new Map();
    let open = true;
    const onChoose = (index) => (option, extra) => {
      if (!open || destroyed || selections.has(index) || waitingChoice > index) return;
      selections.set(index, [option, extra]);
      if (!busy) flushPair?.();
    };
    let active;
    const flush = () => {
      if (!open || destroyed || busy) return;
      let moved = false;
      if (waitingChoice === first.index && selections.has(first.index)) {
        moved = applyChoice(first.index, ...selections.get(first.index));
        if (moved) {
          for (const node of nodes) node.remove();
          if (second.type === 'sound' || second.sfx) stopThriller();
          active?.();
        } else {
          state = step(story, state).game;
          waitingChoice = secondPauses ? tail : null;
          if (tailShown && (secondPauses || needsReadingBeat(second))) onBlockShown?.({ sceneId: pairScene, index: tail });
          updateProgress();
          onProgress?.(state);
        }
      }
      if (waitingChoice === tail && selections.has(tail)) applyChoice(tail, ...selections.get(tail));
      if (waitingChoice === null) {
        open = false;
        flushPair = null;
        advance();
      }
    };

    if (firstPauses || secondPauses) {
      waitingChoice = firstPauses ? first.index : tail;
      flushPair = flush;
    }
    const start = (block, index, ahead = false) => {
      const cleanup = new Set();
      if (ahead) active = () => {
        for (const dispose of cleanup) { dispose(); disposals.delete(dispose); }
        cleanup.clear();
      };
      const extra = { layerSound: layerSound || (index === tail && Boolean(sfx.blockSound(first.block))), later: null, animate: (fn) => fn(), onChoose: onChoose(index) };
      if (!ahead && onBlockShown && (isPausing(block) || needsReadingBeat(block))) extra.readerLocation = { sceneId: pairScene, index };
      if (ahead) {
        extra.trackNode = (node) => { nodes.push(node); tailShown = true; };
        extra.skipAutoscroll = true; // Keep the first puzzle in view when both cards open.
        extra.onDispose = (fn) => {
          cleanup.add(fn);
          disposals.add(fn);
          return () => { cleanup.delete(fn); disposals.delete(fn); };
        };
      }
      return drawerFor(block)(block, makeContext(extra, block, unit));
    };
    const headDraw = start(first.block, first.index);
    if (!firstPauses) state = step(story, state).game;
    const tailDraw = start(second, tail, firstPauses);
    await Promise.all([headDraw, tailDraw]);
    return firstPauses || secondPauses;
  }

  let lastChoice = null; // 마지막으로 고른 선택지 글 (엔딩 카드용)
  function applyChoice(blockIndex, optionIndex, extra) {
    const block = story.scenes[state.sceneId]?.blocks[blockIndex];
    const option = (block?.options ?? block?.buttons)?.[optionIndex];
    if (option?.text) lastChoice = fillText(option.text, { names, vars: state.vars });
    picked?.add(`${state.sceneId}|${blockIndex}|${optionIndex}`); // 다음에 다시 읽을 때 '전에 골랐어요' 표시
    const checkpoint = captureReplayCheckpoint(story, state, blockIndex);
    const result = choose(story, state, blockIndex, optionIndex, extra);
    if (checkpoint) result.game.replayCheckpoint = checkpoint;
    state = result.game;
    paintMatchClock();
    choiceView = null;
    waitingChoice = null;
    showChanges(result.changes);
    if (result.moved) drawSceneTitle();
    updateHint();
    updateProgress();
    onProgress?.(state);
    return result.moved;
  }

  function pick(blockIndex, optionIndex, extra) {
    applyChoice(blockIndex, optionIndex, extra);
    advance(); // 고른 뒤 바로 다음 내용 하나 보여 주기
  }

  /** "♥ +5" 같은 변화 표시 (숨김 변수는 표시 안 함) */
  function showChanges(changes) {
    for (const c of changes) {
      if (c.hidden || c.type !== 'number' || !c.delta) continue;
      const who = c.character ? story.characters[c.character] : null;
      const sign = c.delta > 0 ? '+' : '−';
      const chip = el('div', { class: `toast${c.delta < 0 ? ' down' : ''}`, vars: who ? { '--c': who.color } : undefined },
        who ? el('span', { class: 't-name', text: who.name }) : el('span', { class: 't-name', text: c.label }),
        el('span', { class: 't-heart', 'aria-hidden': 'true', text: who ? '♥' : '' }),
        `${sign}${Math.abs(c.delta)}`,
      );
      toasts.append(chip);
      setTimeout(() => chip.remove(), 2200);
    }
  }

  /** 새 게임 시작 또는 불러온 게임 다시 그리기 */
  function begin(activation) {
    // Preview buttons live outside the reader. Still require that exact trusted click; never unlock on initial render.
    if (activation?.isTrusted && (activation.type === 'click' ||
      (activation.type === 'submit' && globalThis.navigator?.userActivation?.isActive))) awaken(activation);
    updateProgress();
    syncAmbient();
    drawSceneTitle(true);
    paintMatchClock();
    paintTapScore();
    setPlace(state.place); // 앞 장면에서 깔린 장소 배경 (세이브에 남아 있음)
    const scene = story.scenes[state.sceneId];
    let lastEntry = null;
    let lastUnit;
    for (const entry of state.trail) {
      const block = scene?.blocks[entry.index];
      const draw = block && drawerFor(block);
      if (!draw || (episodes.length && block.type === 'ending')) continue;
      const shared = lastEntry?.index === entry.index - 1 && pairedWithPrevious(scene.blocks, entry.index);
      if (!shared) lastUnit = unitFor(stageBlock(block));
      draw(styleSpeech(stageBlock(block), story.meta.speech), makeContext({ instant: true, chosen: entry.option, opened: entry.opened, phoneArrived: entry.phoneArrived, phonePrelude: popupPrelude(scene.blocks, entry.index), revealed: entry.revealed, storyVnScene: entry.storyVnScene, onEnding: () => false }, block, lastUnit));
      lastEntry = entry;
      if (block.type === 'music' && !block.youtubeUrl) setBgm(fillText(block.title || '제목 없는 노래', { names, vars: state.vars }));
    }
    if (lastEntry?.index === state.index - 1 && pairedWithPrevious(scene.blocks, state.index)) {
      resumedPair = { index: state.index, unit: lastUnit };
    }
    if (state.endingId && !episodes.length) finish();
    else advance();
  }

  return {
    root,
    begin,
    getGame: () => state,
    refreshSceneMode: paintSceneDark,
    refreshSound: () => {
      paintSceneDark();
      if (settings.readAll || (tapScoreBar.hidden && state.tapScore)) paintTapScore();
      if (settings.sfxMuted) stopYouTubeMusic(root);
      if (settings.sfxMuted || settings.reduceMotion || settings.readAll) { stopThriller(); radio?.stop(); crowd?.silence(); }
      if (settings.reduceMotion || settings.readAll) { clearEcho(); clearCuts(root); clearCinematic(root); clearSfxWord(root, true); }
      syncRain();
      syncAmbient();
    },
    refreshOneCut,
    refreshAuto: scheduleAuto, // 읽기 설정에서 자동 진행을 바꿨을 때
    currentSceneTitle: () => story.scenes[state.sceneId]?.title ?? state.sceneId,
    destroy: () => {
      stopYouTubeMusic(root);
      destroyed = true;
      ambientFx?.stop();
      clearTimeout(tapScoreHide);
      sceneDark = false;
      paintSceneDark();
      radio?.stop();
      crowd?.stop();
      typing?.();
      for (const dispose of disposals) dispose();
      disposals.clear();
      clearCuts(root);
      clearCinematic(root);
      clearSfxWord(root, true);
      stopThriller();
      setRain('cut');
      clearEcho();
      document.removeEventListener('visibilitychange', onVisibility);
      clearTimeout(autoTimer);
      fastForward();
      document.removeEventListener('keydown', onKey);
      scrollBox.removeEventListener('scroll', onScroll);
      document.body.classList.remove('no-scroll'); // 팝업·휴대폰이 열린 채로 나가도 스크롤이 풀리게
      root.remove();
    },
  };
}
