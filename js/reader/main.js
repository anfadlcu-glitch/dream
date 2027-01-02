/**
 * 독자 화면의 시작점. 화면 흐름을 관리합니다.
 *   타이틀 → (첫 소리/이름 설정) → 읽기 → 엔딩
 *
 * 작품 여는 방법 두 가지
 *   read.html?id=작품번호     서버에 올라간 작품 (비공개면 비밀번호를 물어봄)
 *   read.html?story=파일이름  stories/파일이름.json (예제·테스트용)
 * 뒤에 붙이는 것 (작품 상세 화면에서 바로 읽기)
 *   &start=1     타이틀 화면 없이 바로 시작
 *   &ep=장면ID   그 회차(장면)부터 시작 (일반 연재)
 *   ?story=sample&demo=1  홈 체험: 이미 공개된 샘플, 이름 입력 없이 읽기
 */
import { createStorage } from '../engine/storage.js';
import { prepareStory, evidenceList } from '../engine/story.js?v=stg20';
import { newGame } from '../engine/player.js?v=stg20';
import { restoreReplayCheckpoint } from '../engine/replay.js?v=stg20';
import { notebookEntries } from './notebook.js';
import { resolveNames, fillText } from '../engine/names.js';
import { ITEM_LABELS } from './blocks/item.js?v=stg20';
import { openBoard } from './board.js?v=stg20';
import { saveToSlot, loadSlot, listSlots, recordEnding, seenEndings , autoSave, loadAuto, clearAuto, canLoadSavedPosition, UNAVAILABLE_READING_POSITION } from '../engine/saves.js?v=series1';
import { createReader } from './renderer.js?v=stg20';
import { finishedCommentLink, anonymousCommentsAllowed } from '../platform/anonymous-comments.js?v=anoncomment1';
import { el } from './dom.js';
import * as screens from './screens.js?v=opening1';
import { hasReaderSound, soundPreference, readerNameSetup, rememberReaderNames, requiresOpeningName, openingNameStory } from './entry-preferences.js?v=opening1';
import { mountTypographyDock } from './typography-dock.js?v=stepper1';
import { readerTextSizePx, normalizeTextInk } from './typography-options.js?v=stepper1';
import { plainNameBody, plainNameNeeded, plainEpisodes, proseEpisodeKey, resumeProseEpisode, proseVersion, prosePositionKey, savedProsePosition } from '../engine/plain-prose.js?v=plainname2';
import { proseArticle } from './plain-prose.js?v=proseserial1';
import { ensureReaderFont, normalizeReaderFont } from './font-options.js';
import * as online from '../platform/reader-online.js?v=st1';
import { getMe, reportStuck as sendStuck } from '../platform/api.js?v=st1';
import { drawQuoteCard, showCardSheet } from './card-image.js';
import { endingExtras, safeLinks } from '../platform/ending-extras.js?v=aw1';
import { pickShareableRules, rulesShareControl } from '../platform/rules-share.js';
import { SITE_NAME } from '../platform/config.js';
import { applyMode, normalizeReadingMode } from './mode.js?v=reading1';
import { prefetchSceneSounds, unlockAudio, startRain } from './sfx.js?v=gun1';
import { recordRecent } from '../platform/recent.js';
import { isPublishedSequel, publishedEpisodeEntry, loadSeries } from '../platform/published-series.js?v=epresume1';
import { markEpisodeRead, readEpisodeIds, episodeLabel } from '../engine/episode-reads.js?v=ep1';
import { episodeSection } from '../platform/episode-list.js?v=epresume1';
import { episodeList } from '../engine/summary.js?v=dv3';
import { isNextWorkLink } from './blocks/link.js?v=stg20';
import { installmentMode } from '../engine/series.js?v=proseserial1';

const app = document.getElementById('app');
const storage = createStorage();
let story = null;
let sceneIsDark = false;
let workMode = null; // 이 작품에서 독자가 직접 고른 화면 (사이트 설정과 달라요)
let names = {};
let reader = null;
let plainAmbience = null;
let removeTypographyDock = null;
let readingEpoch = 0; // 이전 리더의 늦은 저장이 새 진행을 덮지 않게 해요.
let work = null; // 서버 작품일 때만 (id, 작가 닉네임, 표지 등)
let nextPublishedEpisode = null;
let publishedEpisodeNo = null;
let hasAuthoredNext = false;
let linkedEpisodes = null; // 따로 올린 회차 묶음 { rows, scope, complete }

// ── 회차 이동 (연재) ──
function episodeUrl(id) {
  const url = new URL(location.href);
  url.searchParams.delete('continue');
  url.searchParams.delete('start');
  url.searchParams.set('ep', id);
  return url.href;
}

/** 지금 작품의 회차 목록: 따로 올린 회차 / 한 작품 안 회차(장면) / 줄글 연재 */
function readerEpisodes() {
  if (linkedEpisodes) {
    const entries = new Map(linkedEpisodes.rows.map(row => [row.id, publishedEpisodeEntry(storage, row.id)]));
    return { rows: linkedEpisodes.rows, scope: linkedEpisodes.scope, complete: linkedEpisodes.complete,
      resumeIds: new Set([...entries].filter(([, entry]) => entry.resume).map(([key]) => key)),
      href: (row) => entries.get(row.id).href };
  }
  if (!story) return null;
  const prose = plainEpisodes(story);
  if (prose) {
    if (!story.meta.installmentMode) return null;
    return { rows: prose.map(ep => ({ id: ep.id, no: ep.no, title: ep.title, chars: ep.text.length })), scope: story.meta.id,
      complete: story.meta.installmentMode === 'complete', href: (row) => episodeUrl(row.id) };
  }
  if (installmentMode(story) === 'standalone') return null;
  return { rows: episodeList(story), scope: story.meta.id, complete: installmentMode(story) === 'complete', href: (row) => episodeUrl(row.id) };
}

/** 이전 화 · 다음 화 (회차 끝 단추용) */
function episodeNeighbors(currentId) {
  const eps = readerEpisodes();
  const index = eps ? eps.rows.findIndex(row => row.id === currentId) : -1;
  if (index < 0) return null;
  const pick = (row) => row ? { no: row.no, label: episodeLabel(row), href: eps.href(row) } : null;
  return { prev: pick(eps.rows[index - 1]), next: pick(eps.rows[index + 1]) };
}

function openEpisodeSheet(currentId) {
  const eps = readerEpisodes();
  if (!eps) return;
  screens.openSheet('회차 목록', episodeSection({ rows: eps.rows, serial: true, completed: eps.complete,
    readIds: readEpisodeIds(storage, eps.scope), currentId, resumeIds: eps.resumeIds, hrefFor: eps.href }));
}
let me = null; // 로그인 정보 (신고 버튼용)
let meReady = Promise.resolve({ user: null, profile: null }); // 엔딩 화면용 (늦게 도착할 수 있음)

// ── 설정 (연출 효과 끄기) ──
const systemPrefersReduce = (() => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
})();
const savedSettings = storage.get('settings', {}) ?? {};
let preferredSound = soundPreference(savedSettings);
const settings = {
  reduceMotion: typeof savedSettings.reduceMotion === 'boolean' ? savedSettings.reduceMotion : systemPrefersReduce,
  textSizePx: readerTextSizePx(savedSettings.textSizePx, savedSettings.textSize),
  textInk: normalizeTextInk(savedSettings.textInk),
  leading: savedSettings.leading ?? 'normal',
  font: normalizeReaderFont(savedSettings.font),
  noTimer: savedSettings.noTimer === true, // 시간 제한 선택지를 기다려 주기
  sfxMuted: preferredSound !== 'on', // 소리를 켜기로 고르기 전에는 무음
  vibrateOff: savedSettings.vibrateOff === true, // 경고 시스템창 진동 끄기
  dark: savedSettings.dark === true, // 어두운 화면
  auto: ['slow', 'normal', 'fast'].includes(savedSettings.auto) ? savedSettings.auto : 'off', // 자동 진행
  readAll: savedSettings.readAll === true, // 한 번에 다 보기 (기본은 탭할 때마다 한 줄씩)
  oneCut: savedSettings.oneCut === true, // 독자가 켜면 지나온 장면은 접어 둡니다.
};
const readingModeKey = () => `reading-mode:${story.meta.id}`;
const effectiveDark = () => workMode ? workMode === 'dark' : settings.dark;
applySettings();

function setReduceMotion(value) {
  settings.reduceMotion = value;
  storage.set('settings', { ...storage.get('settings', {}), reduceMotion: value });
  applySettings();
  reader?.refreshSound();
}
function applySettings() {
  document.body.classList.toggle('reduce-motion', settings.reduceMotion);
  document.body.style.setProperty('--read-size', settings.textSizePx + 'px');
  document.body.dataset.textInk = settings.textInk;
  document.body.dataset.leading = settings.leading;
  document.body.dataset.font = settings.font;
  ensureReaderFont(settings.font);
  applyMode(sceneIsDark || effectiveDark());
}

function changeText(changes) {
  // 기존 읽기 설정에서 화면 모드를 직접 바꾸면, 이 작품의 임시 선택보다 새 설정을 우선해요.
  if ('dark' in changes && workMode) {
    workMode = null;
    if (story) storage.remove(readingModeKey());
  }
  Object.assign(settings, changes);
  if ('sfxMuted' in changes) preferredSound = soundPreference(settings);
  storage.set('settings', { ...storage.get('settings', {}), ...changes });
  applySettings();
  if ('auto' in changes) reader?.refreshAuto();
  if ('oneCut' in changes || 'readAll' in changes) reader?.refreshOneCut?.();
  if ('sfxMuted' in changes || 'readAll' in changes) { reader?.refreshSound(); plainAmbience?.sync(); }
}

// 게임이나 다른 작품에서 바꾼 설정을 복원한 읽기 화면에도 반영해요.
function refreshSoundPreference() {
  const before = preferredSound;
  preferredSound = soundPreference(storage.get('settings', {}));
  const muted = preferredSound !== 'on';
  if (muted !== settings.sfxMuted) {
    settings.sfxMuted = muted;
    reader?.refreshSound();
    plainAmbience?.sync();
  }
  return preferredSound !== before;
}
window.addEventListener('pageshow', (event) => {
  if (event.persisted && refreshSoundPreference() && story &&
      app.querySelector('.title-screen') && !document.querySelector('.sheet-backdrop')) showTitle();
});

// ── 전에 고른 선택지 기록 (작품마다, 이 브라우저에만) ──
function pickedStore(storyId) {
  const key = `picked:${storyId}`;
  const set = new Set(storage.get(key, []));
  return {
    has: (k) => set.has(k),
    add: (k) => {
      if (set.has(k)) return;
      set.add(k);
      storage.set(key, [...set].slice(-2000)); // 너무 커지지 않게
    },
  };
}
const openText = () => screens.textSettingsSheet({ settings: { ...settings, dark: effectiveDark() }, onChange: changeText });

// ── 화면 전환 ──
function show(node) {
  readingEpoch += 1;
  removeTypographyDock?.();
  removeTypographyDock = null;
  reader?.destroy();
  reader = null;
  plainAmbience?.destroy();
  plainAmbience = null;
  app.replaceChildren(node);
  window.scrollTo(0, 0);
}

function showTitle({ fromContinue = false } = {}) {
  const id = story.meta.id;
  const saved = loadAuto(storage, id, story);
  const stale = !saved && loadAuto(storage, id);
  show(screens.titleScreen({
    story,
    seen: seenEndings(storage, id),
    persistent: storage.isPersistent(),
    hasSaves: listSlots(storage, id).some(Boolean),
    settings,
    // 새로고침·창을 닫았다 와도 읽던 자리에서 (자동 저장)
    onContinue: saved ? continueReading : null,
    resumeNotice: stale ? UNAVAILABLE_READING_POSITION
      : fromContinue && !saved ? '이 브라우저에 이어 읽을 기록이 없어요.' : null,
    onStart: (event) => beginReading(null, event),
    onName: hasNameFields() ? openNameSettings : null,
    soundChoice: hasReaderSound(story) ? { state: preferredSound, onClick: changeTitleSound } : null,
    onLoad: () => openSaves('load'),
    onCollection: openCollection,
    onMotion: setReduceMotion,
    onText: openText,
    top: work ? online.titleTop(work) : null,
    eyebrow: installmentMode(story) !== 'standalone' ? '연재 소설' : work ? online.eyebrowText(work) : undefined,
    cover: work ? online.titleCover(work, { hideAi: Boolean(storage.get('filters', {}).hideAi) }) : null,
    bottom: work ? online.titleBottom(work, me) : null,
  }));
}

function chooseSoundThen(next, activation = null) {
  refreshSoundPreference();
  if (preferredSound !== null) return next(activation);
  return screens.soundNotice((enable, event) => {
    changeText({ sfxMuted: !enable });
    if (enable && !settings.reduceMotion) unlockAudio(event);
    next(event);
  });
}

function changeTitleSound() {
  refreshSoundPreference();
  if (preferredSound === null) return chooseSoundThen(() => showTitle());
  changeText({ sfxMuted: preferredSound === 'on' });
  showTitle();
}

/** 이름을 고른 뒤 기존 소리 및 화면 권장 설정을 적용해요. */
function beginReading(fromScene = null, activation = null) {
  if (work) {
    online.countPlayOnce(storage, work.id);
    recordRecent(storage, work); // 첫 화면 '이어 읽던 작품'에 보이게
  }
  const start = (resolved, event) => {
    const launch = (activation) => {
      names = resolved;
      // 이름 입력에서 돌아가면 기존 진행을 지우지 않아요.
      clearAuto(storage, story.meta.id);
      startReading(firstGame(fromScene), activation);
    };
    const next = (activation) => {
      const recommended = normalizeReadingMode(story.meta.readingMode);
      if (!recommended) return launch(activation);
      return screens.readingModeNotice(recommended, effectiveDark() === (recommended === 'dark'), (chosen, choiceEvent) => {
        if (chosen) {
          workMode = recommended;
          storage.set(readingModeKey(), workMode);
          applySettings();
        }
        launch(choiceEvent);
      });
    };
    return hasReaderSound(story) ? chooseSoundThen(next, event) : next(event);
  };
  return showOpeningName(fromScene, start, showTitle, activation);
}

/** 자동 저장된 자리에서 이어 읽기 (이름도 그때 것으로) */
function continueReading(activation = null) {
  const saved = loadAuto(storage, story.meta.id, story);
  if (!saved) return showTitle({ fromContinue: true });
  if (work) recordRecent(storage, work);
  const resume = (event) => {
    names = readerNameSetup(story, storage.get('names', {}), saved.names).resolved;
    startReading(saved.game, event);
  };
  return hasReaderSound(story) ? chooseSoundThen(resume, activation) : resume(activation);
}

function firstGame(fromScene) {
  const game = newGame(story);
  return fromScene && story.scenes[fromScene] ? { ...game, sceneId: fromScene } : game;
}

const hasNameFields = () => Object.keys(story.reader.fields).length > 0;

function showOpeningName(fromScene, start, onBack, activation = null, forceName = false) {
  const serial = story.meta.plainProse ? Boolean(story.meta.installmentMode) : installmentMode(story) !== 'standalone';
  const required = forceName || requiresOpeningName({ serial, scene: fromScene, firstScene: story.start, publishedSequel: isPublishedSequel(work?.id, work) });
  const nameStory = required ? openingNameStory(story) : story;
  const pick = readerNameSetup(nameStory, storage.get('names', {}));
  if (!required) return start(pick.resolved, activation);
  const keys = Object.keys(nameStory.reader.fields);
  const requiredKey = keys.includes('이름') ? '이름' : keys[0];
  show(screens.nameScreen({
    story: nameStory,
    lastNames: pick.lastNames,
    requiredKey,
    onBack,
    onSubmit: (raw, event) => start(rememberReaderNames(storage, nameStory, raw), event),
  }));
}

function openNameSettings() {
  if (!hasNameFields()) return;
  const game = reader?.getGame();
  const saved = game ? null : loadAuto(storage, story.meta.id, story);
  const { lastNames } = readerNameSetup(story, storage.get('names', {}));
  const editing = game ? { ...lastNames, ...names } : { ...lastNames, ...saved?.names };
  const back = (event) => game ? startReading(game, event) : showTitle();
  show(screens.nameScreen({
    story, lastNames: editing, edit: true,
    onBack: back,
    onSubmit: (raw, event) => {
      names = rememberReaderNames(storage, story, raw);
      const checkpoint = game ?? saved?.game;
      if (checkpoint) autoSave(storage, story.meta.id, { game: checkpoint, names, story });
      back(event);
      toast('이 브라우저에 이름을 저장했어요.');
    },
  }));
}

function startReading(game, activation = null) {
  const epoch = ++readingEpoch;
  removeTypographyDock?.();
  reader?.destroy();
  const shareableRules = pickShareableRules(work, story);
  reader = createReader({
    story,
    names,
    game,
    settings,
    onSceneDark: (active) => {
      sceneIsDark = active;
      if (active) document.documentElement.setAttribute('data-scene-dark', '');
      else document.documentElement.removeAttribute('data-scene-dark');
      applyMode(sceneIsDark || effectiveDark());
    },
    onMenu: openMenu,
    onSave: () => openSaves('save'),
    onNotebook: openNotebook,
    onEnding: (endingId) => epoch === readingEpoch && recordEnding(storage, story.meta.id, endingId),
    seenCount: () => new Set(seenEndings(storage, story.meta.id).filter((id) => Object.hasOwn(story.endings, id))).size,
    endingRate: work ? (endingId, isNew) => online.endingRateText(work.id, endingId, isNew) : null,
    picked: pickedStore(story.meta.id),
    onQuote: openQuote,
    posterShare: shareableRules ? (block) => block === shareableRules.poster ? rulesShareControl(shareableRules) : null : null,
    endingExtras: (info) => endingExtras({ ...info, story, work, names, shareableRules, me: () => meReady }),
    onProgress: (g) => {
      if (epoch !== readingEpoch) return;
      autoSave(storage, story.meta.id, { game: g, names, story });
      if (!linkedEpisodes && installmentMode(story) !== 'standalone') markEpisodeRead(storage, story.meta.id, g.sceneId);
    },
    facts: () => ({ 엔딩수: seenEndings(storage, story.meta.id).length }),
    actions: {
      collection: openCollection,
      nextEpisode: startReading,
      nextPublishedEpisode,
      publishedEpisodeNo,
      hasAuthoredNext,
      episodeNeighbors: (sceneId) => episodeNeighbors(linkedEpisodes ? work.id : sceneId),
      linkedEpisode: linkedEpisodes ? () => {
        const near = episodeNeighbors(work.id);
        return near && { ...near, next: hasAuthoredNext ? null : near.next, list: `work.html?id=${encodeURIComponent(work.id)}#episodes` };
      } : null,
      openEpisodes: readerEpisodes()?.rows.length > 1 ? () => openEpisodeSheet(linkedEpisodes ? work.id : reader?.getGame()?.sceneId) : null,
      finishedComment: anonymousCommentsAllowed(work) ? makeCommentLink : null,
      episodeList: work ? `work.html?id=${encodeURIComponent(work.id)}#episodes` : null,
      restart: () => restartReading(),
      replay: replayFromLastChoice,
      title: showTitle,
      stuck: work ? reportStuck : null,
    },
  });
  app.replaceChildren(reader.root);
  window.scrollTo(0, 0);
  removeTypographyDock = mountTypographyDock({ root: reader.root, settings, onChange: changeText });
  reader.begin(activation);
}

/** 엔딩은 도감에 남기고, 본문 진행만 직전 의미 있는 선택지 앞에서 다시 엽니다. */
function replayFromLastChoice(checkpoint) {
  if (!reader || !story) return;
  const restored = restoreReplayCheckpoint(story, checkpoint);
  if (!restored) {
    toast('이 작품의 갈림길이 달라져 다시 열 수 없어요.');
    return;
  }
  startReading(restored);
}

/** 처음부터 다시: 자동 저장을 지우고 새 게임 */
function restartReading() {
  clearAuto(storage, story.meta.id);
  startReading(newGame(story));
}

// ── 시트 ──
function openMenu() {
  screens.menuSheet({
    settings,
    onSave: () => openSaves('save'),
    onLoad: () => openSaves('load'),
    onCollection: installmentMode(story) === 'standalone' ? openCollection : null,
    onRestart: () => restartReading(),
    onTitle: showTitle,
    onMotion: setReduceMotion,
    onText: openText,
    onName: hasNameFields() ? openNameSettings : null,
    onNotebook: hasItemBlocks() ? openNotebook : null,
    onBoard: evidenceList(story).length ? openEvidenceBoard : null,
    onStuck: work ? reportStuck : null,
  });
}

// ── 인용 카드 (문장을 길게 눌렀을 때) ──
async function openQuote(text) {
  try {
    const card = await drawQuoteCard({ quote: text.slice(0, 400), title: story.meta.title, author: story.meta.author, site: SITE_NAME });
    await showCardSheet(card, { title: '인용 카드', fileName: `${story.meta.title.slice(0, 30)}-인용.png` });
  } catch (e) {
    toast(e.message || '이미지를 만들지 못했어요');
  }
}

// ── 1초 막힘 제보: 지금 장면·위치만 작가에게 (로그인 필요 없음, 같은 곳은 한 번만) ──
const stuckSent = new Set();
function reportStuck() {
  const game = reader?.getGame();
  if (!game || !work) return;
  const at = Math.max(0, game.index - 1); // 마지막으로 보인 블록
  const key = `${game.sceneId}:${at}`;
  if (stuckSent.has(key)) return toast('이미 알렸어요. 고마워요!');
  stuckSent.add(key);
  sendStuck(work.id, game.sceneId, at)
    .then(() => toast('작가에게 막힌 곳을 알렸어요. 고마워요!'))
    .catch(() => { stuckSent.delete(key); toast('알리지 못했어요. 인터넷 연결을 확인해 주세요.'); });
}

// ── 수첩 (단서·아이템 블록이 있는 작품에서만 메뉴에 보임) ──
function hasItemBlocks() {
  return Object.values(story.scenes).some((s) => s.blocks.some((b) => b.type === 'item' || (b.type === 'ink' && String(b.memory ?? '').trim()) || (b.type === 'phone' && (b.apps ?? []).some((a) => a.memory)) || (b.type === 'desktop' && (b.files ?? []).some((f) => f.memory))));
}
function openNotebook() {
  const game = reader?.getGame();
  const items = notebookEntries(story, game, ITEM_LABELS, (s) => fillText(s, { names, vars: game?.vars ?? {} }));
  screens.notebookSheet({ items, labels: ITEM_LABELS });
}

// ── 추리 보드 (증거가 있는 작품에서만 메뉴에 보임). 여기서는 보기만, 잇기는 이야기 속 🧩 추리 카드에서 ──
function openEvidenceBoard() {
  const game = reader?.getGame();
  openBoard({ story, items: game?.items ?? [], text: (s) => fillText(s, { names, vars: game?.vars ?? {} }) });
}

function openSaves(mode) {
  const id = story.meta.id;
  screens.savesSheet({
    mode,
    slots: listSlots(storage, id),
    onSave: (slot) => {
      if (!reader) return;
      saveToSlot(storage, id, slot, { game: reader.getGame(), names, label: reader.currentSceneTitle(), story });
      toast(storage.isPersistent() ? `${slot + 1}번 칸에 저장했어요` : `${slot + 1}번 칸에 저장했어요 (창을 닫으면 사라질 수 있어요)`);
    },
    onLoad: (slot) => {
      const data = loadSlot(storage, id, slot);
      if (!canLoadSavedPosition(story, data)) {
        toast('이 저장 기록의 위치를 지금 원고에서 찾을 수 없어요.');
        return;
      }
      const resume = (event) => {
        names = resolveNames(story, data.names ?? {});
        startReading(data.game, event);
      };
      if (hasReaderSound(story)) chooseSoundThen(resume);
      else resume();
    },
  });
}

function openCollection() {
  screens.collectionSheet({ story, seen: seenEndings(storage, story.meta.id) });
}

function toast(text) {
  document.querySelectorAll('.app-toast').forEach((n) => n.remove());
  const t = el('div', { class: 'app-toast', role: 'status', text });
  document.body.append(t);
  setTimeout(() => t.remove(), 2500);
}

function showError(title, details = []) {
  app.replaceChildren(el('div', { class: 'screen error-screen' },
    el('h1', { class: 'screen-title', text: title }),
    details.length ? el('ul', {}, details.map((d) => el('li', { text: d }))) : null,
  ));
}

/** 회차 끝 단추: ‹ 이전 화 · 목록 · 다음 화 › */
function episodeNav({ prev = null, list = null, next = null }) {
  return el('div', { class: 'episode-finish-actions episode-nav' },
    prev ? el('a', { class: 'btn ghost ep-nav-prev', href: prev.href, text: `‹ ${prev.no}화` }) : el('span', { class: 'ep-nav-gap' }),
    list ? el('a', { class: 'btn ghost', href: list, text: '목록' }) : null,
    next ? el('a', { class: 'btn primary ep-nav-next', href: next.href, text: `다음 화 ›` }) : el('span', { class: 'ep-nav-gap' }));
}

function makeCommentLink() {
  return finishedCommentLink(work);
}

function showPlainPost(body, resume, episode = null, next = null, prevEpisode = null, plainName = null) {
  const details = work ? `work.html?id=${encodeURIComponent(work.id)}` : './';
  const readEpisode = ep => {
    const url = new URL(location.href);
    url.searchParams.delete('continue');
    url.searchParams.delete('start');
    url.searchParams.set('ep', ep.id);
    return url.href;
  };
  const hasRain = story.meta.backgroundSound === 'rain';
  const rainToggle = el('button', { class: 'btn ghost', type: 'button', onclick: (event) => {
    changeText({ sfxMuted: !settings.sfxMuted });
    plainAmbience?.activate(event);
  } });
  const book = el('main', { class: 'plain-prose-reader' },
    el('nav', { class: 'plain-prose-nav', 'aria-label': '읽기 메뉴' },
      el('a', { class: 'btn ghost', href: details, text: '‹ 작품 정보' }),
      (episode || linkedEpisodes) && readerEpisodes()?.rows.length > 1 ? el('button', { class: 'btn ghost', type: 'button', text: '회차', onclick: () => openEpisodeSheet(linkedEpisodes ? work.id : episode.id) }) : null,
      hasRain ? rainToggle : null,
      el('button', { class: 'btn ghost', type: 'button', text: '읽기 설정', onclick: () =>
        screens.textSettingsSheet({ settings: { ...settings, dark: effectiveDark() }, onChange: changeText, scrollOnly: true }) })),
    proseArticle({ title: episode ? (episode.title ? `${episode.no}화 · ${episode.title}` : `${episode.no}화`) : story.meta.title, author: story.meta.author, body: plainNameBody(story, body, plainName) }),
    episode ? el('footer', { class: 'episode-finish' },
      el('h2', { text: next ? `${episode.no}화 끝` : story.meta.installmentMode === 'complete' ? '마지막 화까지 읽었어요' : '공개된 회차를 모두 읽었어요' }),
      next ? el('p', { class: 'episode-next-title', text: `다음 화 · ${episodeLabel(next)}` }) : null,
      episodeNav({
        prev: prevEpisode ? { href: readEpisode(prevEpisode), no: prevEpisode.no } : null,
        list: work ? details + '#episodes' : null,
        next: next ? { href: readEpisode(next), no: next.no } : null,
      }), makeCommentLink()) : null,
    !episode && linkedEpisodes ? (() => {
      const near = episodeNeighbors(work.id);
      return el('footer', { class: 'episode-finish' },
        el('h2', { text: near?.next ? `${publishedEpisodeNo}화 끝` : linkedEpisodes.complete ? '마지막 화까지 읽었어요' : '공개된 회차를 모두 읽었어요' }),
        near?.next ? el('p', { class: 'episode-next-title', text: `다음 화 · ${near.next.label}` }) : null,
        episodeNav({ prev: near?.prev, list: details + '#episodes', next: hasAuthoredNext ? null : near?.next }));
    })() : null,
    work ? el('footer', { class: 'plain-prose-footer' },
      !episode ? (makeCommentLink() ?? el('a', { class: 'btn ghost', href: details, text: '작품 정보' })) : null,
      safeLinks(work.links).map((link) => el('a', { class: 'btn ghost', href: link.url,
        target: '_blank', rel: 'noopener noreferrer nofollow ugc', text: link.label }))) : null);
  const present = (activation) => {
    if (work) {
      online.countPlayOnce(storage, work.id);
      recordRecent(storage, work);
    }
    const workId = story.meta.id;
    const id = episode ? proseEpisodeKey(workId, episode.id) : workId;
    if (episode) {
      storage.set('plain-last:' + workId, episode.id);
      markEpisodeRead(storage, workId, episode.id);
    }
    const version = proseVersion(body);
    const key = prosePositionKey(id);
    const ratio = resume ? (savedProsePosition(storage, id, body) ||
      (episode?.no === 1 ? savedProsePosition(storage, workId, body) : 0)) : 0;
    const extent = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    history.scrollRestoration = 'manual';
    show(book);
    if (hasRain) {
      let rain = null;
      let activated = false;
      const allowed = () => activated && !settings.sfxMuted && !document.hidden && book.isConnected;
      const stop = () => { rain?.stop(); rain = null; };
      const sync = () => {
        rainToggle.textContent = settings.sfxMuted ? '빗소리 켜기' : '빗소리 끄기';
        if (!allowed()) stop();
        else rain ??= startRain({ allowed });
      };
      const activate = (event) => {
        if (!settings.sfxMuted && unlockAudio(event)) activated = true;
        sync();
      };
      book.addEventListener('click', activate, { capture: true });
      document.addEventListener('visibilitychange', sync);
      window.addEventListener('pagehide', stop);
      window.addEventListener('pageshow', sync);
      plainAmbience = { activate, sync, destroy() {
        stop();
        book.removeEventListener('click', activate, true);
        document.removeEventListener('visibilitychange', sync);
        window.removeEventListener('pagehide', stop);
        window.removeEventListener('pageshow', sync);
      } };
      activate(activation);
    }
    if (!resume) storage.remove(key);
    if (ratio > 0) window.scrollTo(0, Math.round(extent() * ratio));
    removeTypographyDock = mountTypographyDock({ root: book, settings, onChange: changeText });
    let timer;
    let moved = false;
    const persist = () => {
      clearTimeout(timer);
      if (!moved || !book.isConnected || !extent()) return;
      const current = Math.max(0, Math.min(1, window.scrollY / extent()));
      if (current > 0) storage.set(key, { version, ratio: current });
      else storage.remove(key);
    };
    window.addEventListener('scroll', () => {
      moved = true;
      clearTimeout(timer);
      timer = setTimeout(persist, 200);
    }, { passive: true });
    window.addEventListener('pagehide', persist);
  };
  const choice = !resume && !workMode ? normalizeReadingMode(story.meta.readingMode) : null;
  const enter = (event) => {
    if (!choice) return present(event);
    return screens.readingModeNotice(choice, effectiveDark() === (choice === 'dark'), (accepted, modeEvent) => {
      if (accepted) {
        workMode = choice;
        storage.set(readingModeKey(), choice);
        applySettings();
      }
      present(modeEvent);
    });
  };
  const warnSound = hasRain && preferredSound === null;
  const start = (event) => hasRain ? chooseSoundThen(enter, event) : enter(event);
  if (warnSound || choice) {
    show(el('div', { class: 'screen' },
      work ? online.titleTop(work) : null,
      el('h1', { class: 'screen-title', text: story.meta.title }),
      el('button', { class: 'btn primary big', type: 'button', text: '읽기 시작', onclick: start })));
    start();
  } else present();
}

// ── 시작 ──
async function loadRaw(params) {
  const id = params.get('id');
  if (id !== null) {
    if (!online.isWorkId(id)) throw new Error('작품 주소가 올바르지 않아요');
    work = await online.fetchWork(app, id);
    meReady = getMe().catch(() => ({ user: null, profile: null }));
    meReady.then((m) => { me = m; });
    hasAuthoredNext = Object.values(work.story?.scenes ?? {}).some(scene =>
      scene.blocks?.some(block => block.type === 'link' && isNextWorkLink(block.href, String(block.label ?? ''))));
    // 회차 묶음: 같은 작가가 공개한 회차만 (남의 작품·비공개 회차는 빠져요)
    const series = await loadSeries(work).catch(() => null);
    if (series && series.rows.length > 1) {
      publishedEpisodeNo = series.no;
      linkedEpisodes = { rows: series.rows, scope: series.scope, complete: series.complete };
      markEpisodeRead(storage, series.scope, work.id);
      const index = series.rows.findIndex(row => row.id === work.id);
      const next = series.rows[index + 1];
      if (next && !hasAuthoredNext) nextPublishedEpisode = { href: publishedEpisodeEntry(storage, next.id).href, no: next.no };
    }
    return work.story;
  }
  const file = params.get('story') ?? 'sample';
  if (!/^[a-zA-Z0-9_-]{1,60}$/.test(file)) throw new Error('작품 주소가 올바르지 않아요');
  const res = await fetch(`stories/${file}.json`, { cache: 'no-cache' });
  if (!res.ok) throw new Error('작품을 불러오지 못했어요');
  return res.json();
}

async function boot() {
  const params = new URLSearchParams(location.search);
  let raw;
  try {
    raw = await loadRaw(params);
  } catch (e) {
    showError(e.message.startsWith('작품') ? e.message : '작품을 불러오지 못했어요', ['주소가 맞는지, 인터넷이 연결되어 있는지 확인해 주세요.']);
    return;
  }
  const result = prepareStory(raw);
  // 작가용 경고는 개발자 도구(콘솔)에만 표시
  for (const w of result.warnings) console.warn('[작품 검사]', w);
  if (!result.story) {
    showError('작품 파일에 문제가 있어요', result.errors);
    return;
  }
  story = result.story;
  if (!settings.sfxMuted && !settings.reduceMotion) prefetchSceneSounds(story.scenes[story.start]);
  if (work) {
    // 저장·도감이 다른 작품과 섞이지 않게 서버 번호를 씀. 작가 이름은 사이트 닉네임으로 (사칭 방지)
    story.meta.id = `w-${work.id}`;
    story.meta.author = work.author?.nickname ?? '';
  }
  workMode = normalizeReadingMode(storage.get(readingModeKey()));
  applyMode(effectiveDark());
  document.title = story.meta.title;
  document.body.dataset.theme = story.meta.theme;
  const prose = plainEpisodes(story);
  if (prose) {
    const resume = params.has('continue');
    const ep = story.meta.installmentMode ? (prose.find(item => item.id === params.get('ep'))
      ?? (resume ? resumeProseEpisode(storage, story.meta.id, prose) : null) ?? prose[0]) : null;
    const rememberedName = storage.get('names', {})?.['이름'];
    const open = (picked = {}) => showPlainPost((ep ?? prose[0]).text, resume, ep, ep ? prose[ep.no] ?? null : null, ep ? prose[ep.no - 2] ?? null : null, picked['이름'] ?? rememberedName);
    const needsTemplateName = plainNameNeeded(story, (ep ?? prose[0]).text, rememberedName);
    if (resume && !needsTemplateName && (savedProsePosition(storage, ep ? proseEpisodeKey(story.meta.id, ep.id) : story.meta.id, (ep ?? prose[0]).text) > 0)) open();
    else {
      const back = () => work ? location.assign(`work.html?id=${encodeURIComponent(work.id)}`) : location.assign('./');
      showOpeningName(ep?.id ?? null, open, back, null, needsTemplateName);
    }
    return;
  }
  const ep = params.get('ep');
  if (params.has('continue')) {
    // 입구(홈)에서는 최신 원고를 모르므로 리더에서 저장 위치를 다시 확인해요.
    if (loadAuto(storage, story.meta.id, story)) {
      showTitle();
      continueReading();
    } else showTitle({ fromContinue: true });
    return;
  }
  if (!work && params.get('story') === 'sample' && params.get('demo') === '1') {
    const saved = loadAuto(storage, story.meta.id, story);
    if (saved && !saved.game.endingId) { continueReading(); return; }
    names = resolveNames(story, storage.get('names', {}));
    startReading(newGame(story));
    return;
  }
  if (ep !== null || params.has('start')) {
    // 작품 상세에서 [첫 화부터 읽기]·회차를 누르고 온 경우: 타이틀 화면을 건너뜀
    showTitle();
    beginReading(ep !== null && Object.hasOwn(story.scenes, ep) ? ep : null);
    return;
  }
  showTitle();
}

boot();
