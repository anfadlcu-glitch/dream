/**
 * 독자 화면의 시작점. 화면 흐름을 관리합니다.
 *   타이틀 → (소리 고지) → 이름 입력 → 읽기 → 엔딩
 *
 * 다른 작품 열기: 주소 뒤에 ?story=파일이름  (stories/파일이름.json)
 */
import { createStorage } from '../engine/storage.js';
import { prepareStory } from '../engine/story.js';
import { newGame } from '../engine/player.js';
import { resolveNames } from '../engine/names.js';
import { saveToSlot, loadSlot, listSlots, recordEnding, seenEndings } from '../engine/saves.js';
import { createReader } from './renderer.js';
import { el } from './dom.js';
import * as screens from './screens.js';

const app = document.getElementById('app');
const storage = createStorage();
let story = null;
let names = {};
let reader = null;

// ── 설정 (연출 효과 끄기) ──
const systemPrefersReduce = (() => {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
})();
const savedSettings = storage.get('settings', {});
const settings = { reduceMotion: typeof savedSettings.reduceMotion === 'boolean' ? savedSettings.reduceMotion : systemPrefersReduce };
applySettings();

function setReduceMotion(value) {
  settings.reduceMotion = value;
  storage.set('settings', { ...storage.get('settings', {}), reduceMotion: value });
  applySettings();
}
function applySettings() {
  document.body.classList.toggle('reduce-motion', settings.reduceMotion);
}

// ── 화면 전환 ──
function show(node) {
  reader?.destroy();
  reader = null;
  app.replaceChildren(node);
  window.scrollTo(0, 0);
}

function showTitle() {
  const id = story.meta.id;
  show(screens.titleScreen({
    story,
    seen: seenEndings(storage, id),
    persistent: storage.isPersistent(),
    hasSaves: listSlots(storage, id).some(Boolean),
    settings,
    onStart: () => (story.meta.hasSound ? screens.soundNotice(showNames) : showNames()),
    onLoad: () => openSaves('load'),
    onCollection: openCollection,
    onMotion: setReduceMotion,
  }));
}

function showNames() {
  // 이름 칸이 없는 작품(일반 글)은 바로 시작
  if (Object.keys(story.reader.fields).length === 0) {
    names = {};
    startReading(newGame(story));
    return;
  }
  show(screens.nameScreen({
    story,
    lastNames: storage.get('names', {}),
    onBack: showTitle,
    onSubmit: (raw) => {
      storage.set('names', raw); // 다음에 다시 입력 안 해도 되게
      names = resolveNames(story, raw);
      startReading(newGame(story));
    },
  }));
}

function startReading(game) {
  reader?.destroy();
  reader = createReader({
    story,
    names,
    game,
    settings,
    onMenu: openMenu,
    onEnding: (endingId) => recordEnding(storage, story.meta.id, endingId),
    actions: {
      collection: openCollection,
      restart: () => startReading(newGame(story)),
      title: showTitle,
    },
  });
  app.replaceChildren(reader.root);
  window.scrollTo(0, 0);
  reader.begin();
}

// ── 시트 ──
function openMenu() {
  screens.menuSheet({
    settings,
    onSave: () => openSaves('save'),
    onLoad: () => openSaves('load'),
    onCollection: openCollection,
    onRestart: () => startReading(newGame(story)),
    onTitle: showTitle,
    onMotion: setReduceMotion,
  });
}

function openSaves(mode) {
  const id = story.meta.id;
  screens.savesSheet({
    mode,
    slots: listSlots(storage, id),
    onSave: (slot) => {
      if (!reader) return;
      saveToSlot(storage, id, slot, { game: reader.getGame(), names, label: reader.currentSceneTitle() });
      toast(storage.isPersistent() ? `${slot + 1}번 칸에 저장했어요` : `${slot + 1}번 칸에 저장했어요 (창을 닫으면 사라질 수 있어요)`);
    },
    onLoad: (slot) => {
      const data = loadSlot(storage, id, slot);
      if (!data || !story.scenes[data.game.sceneId]) {
        toast('이 기록은 불러올 수 없어요');
        return;
      }
      names = resolveNames(story, data.names ?? {});
      startReading(data.game);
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

// ── 시작 ──
async function boot() {
  const params = new URLSearchParams(location.search);
  const file = params.get('story') ?? 'sample';
  if (!/^[a-zA-Z0-9_-]{1,60}$/.test(file)) {
    showError('작품 주소가 올바르지 않아요');
    return;
  }
  let raw;
  try {
    const res = await fetch(`stories/${file}.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(String(res.status));
    raw = await res.json();
  } catch {
    showError('작품을 불러오지 못했어요', ['주소가 맞는지, 인터넷이 연결되어 있는지 확인해 주세요.']);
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
  document.title = story.meta.title;
  document.body.dataset.theme = story.meta.theme;
  showTitle();
}

boot();
