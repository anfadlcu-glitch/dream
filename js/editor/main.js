/**
 * 작가 에디터의 시작점
 *
 * 화면: 내 작품 목록 → 작품 편집(탭: 장면/캐릭터/엔딩/작품 정보/변수/검사/발행/백업) → 미리보기
 * 고칠 때마다 자동 저장 (이 브라우저에만)
 */
import { createStorage } from '../engine/storage.js';
import { prepareStory } from '../engine/story.js?v=20261206-1';
import { newGame } from '../engine/player.js';
import { resolveNames } from '../engine/names.js';
import { createReader } from '../reader/renderer.js';
import { el } from '../reader/dom.js';
import { openSheet } from '../reader/screens.js';
import { toast } from './ui.js';
import { createEmptyStory, randomWorkId } from './model.js';
import { genrePicker } from './views/genre.js';
import { saveWork, loadWork, importWork, replaceWork } from './works.js?v=20261206-1';
import { homeView } from './views/home.js';
import { scenesView } from './views/scenes.js';
import { charactersView } from './views/characters.js';
import { endingsView } from './views/endings.js';
import { infoView } from './views/info.js';
import { variablesView } from './views/variables.js';
import { checkView } from './views/check.js';
import { backupView } from './views/backup.js?v=20261206-1';
import { publishView } from './views/publish.js?v=20261206-1';
import { openPreviewSheet } from './views/preview.js';

const TABS = [
  { id: 'scenes', label: '장면', view: scenesView },
  { id: 'characters', label: '캐릭터', view: charactersView },
  { id: 'endings', label: '엔딩', view: endingsView },
  { id: 'info', label: '작품 정보', view: infoView },
  { id: 'variables', label: '변수 (고급)', view: variablesView },
  { id: 'check', label: '검사', view: checkView },
  { id: 'publish', label: '발행', view: publishView },
  { id: 'backup', label: '백업', view: backupView },
];

const app = document.getElementById('app');
const storage = createStorage();
const state = { story: null, tab: 'scenes', sceneId: null };
let saveTimer = null;
let previewReader = null;
let statusEl = null;
let titleEl = null;
let contentEl = null;

// ── 자동 저장 ──
function changed() {
  if (titleEl) titleEl.textContent = state.story.meta.title || '제목 없음';
  setStatus('저장 중…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 400);
}
function saveNow() {
  clearTimeout(saveTimer);
  saveTimer = null;
  if (!state.story) return;
  const ok = saveWork(storage, state.story);
  setStatus(ok ? '저장됨 ✓' : '⚠ 임시 저장 (백업 필요)');
}
function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}
// 휴대폰에서 앱을 전환하거나 창을 닫을 때 바로 저장
document.addEventListener('visibilitychange', () => document.hidden && saveTimer && saveNow());
window.addEventListener('pagehide', () => saveTimer && saveNow());

// ── 뷰에 넘겨주는 도구 모음 ──
const ctx = {
  get story() { return state.story; },
  state,
  storage,
  changed,
  replaceDraft(raw) {
    const result = replaceWork(storage, state.story, raw);
    if (!result.story) return result;
    clearTimeout(saveTimer);
    saveTimer = null;
    state.story = result.story;
    state.sceneId = result.story.start;
    ctx.go('backup');
    return result;
  },
  /** 지금 탭을 다시 그림. focus: 다시 그린 뒤 커서를 둘 곳 */
  refresh({ focus } = {}) {
    const y = window.scrollY;
    renderTab();
    window.scrollTo(0, y);
    if (focus) {
      const target = contentEl.querySelector(focus);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'center' });
    }
  },
  go(tab, sceneId) {
    state.tab = tab;
    if (sceneId) state.sceneId = sceneId;
    renderEditor();
    window.scrollTo(0, 0);
  },
  openPreview: (opts) => openPreviewSheet(ctx, opts),
  startPreview,
};

// ── 화면 ──
function showHome() {
  if (saveTimer) saveNow();
  state.story = null;
  statusEl = titleEl = contentEl = null;
  app.replaceChildren(homeView({
    storage,
    onOpen: (id) => (id ? openWork(id) : showHome()),
    onNew: () => {
      // 먼저 장르를 고르고 → 그 장르에 맞는 테마·추천 블록으로 시작
      app.replaceChildren(genrePicker({
        onPick: (genre) => {
          const story = createEmptyStory(undefined, genre);
          saveWork(storage, story);
          openWork(story.meta.id);
        },
        onBack: showHome,
      }));
      window.scrollTo(0, 0);
    },
    onSample: async () => {
      try {
        const res = await fetch('stories/sample.json', { cache: 'no-cache' });
        const raw = await res.json();
        raw.meta = { ...raw.meta, id: randomWorkId(), title: `${raw.meta?.title ?? '샘플'} (연습용)` };
        const { story } = importWork(storage, raw);
        openWork(story.meta.id);
      } catch {
        toast('샘플을 불러오지 못했어요');
      }
    },
    onImport: (text) => {
      let raw;
      try {
        raw = JSON.parse(text);
      } catch {
        toast('JSON 형식이 아니에요. 백업 파일이 맞는지 확인해 주세요.');
        return;
      }
      const result = importWork(storage, raw);
      if (!result.story) {
        toast(`불러올 수 없어요: ${result.errors[0]}`);
        return;
      }
      toast(result.copied ? '같은 작품이 있어서 사본으로 불러왔어요' : '불러왔어요');
      openWork(result.story.meta.id);
    },
  }));
  window.scrollTo(0, 0);
}

function openWork(id) {
  const raw = loadWork(storage, id);
  const result = raw && prepareStory(raw);
  if (!result?.story) {
    toast('작품을 열 수 없어요');
    showHome();
    return;
  }
  state.story = result.story;
  state.tab = 'scenes';
  state.sceneId = result.story.start;
  renderEditor();
  window.scrollTo(0, 0);
}

function renderEditor() {
  document.body.dataset.theme = 'default';
  titleEl = el('span', { class: 'ed-title', text: state.story.meta.title || '제목 없음' });
  statusEl = el('span', { class: 'ed-status', 'aria-live': 'polite', text: storage.isPersistent() ? '저장됨 ✓' : '⚠ 임시 저장 (백업 필요)' });
  const top = el('header', { class: 'ed-top' },
    el('button', { class: 'icon-btn', type: 'button', 'aria-label': '내 작품 목록으로', text: '←', onclick: showHome }),
    el('div', { class: 'ed-titles' }, titleEl, statusEl),
    el('button', { class: 'btn small primary', type: 'button', text: '▶ 미리보기', onclick: () => openPreviewSheet(ctx) }),
  );
  const tabs = el('nav', { class: 'ed-tabs', 'aria-label': '편집 메뉴' },
    TABS.map((t) => el('button', {
      class: `tab${t.id === state.tab ? ' active' : ''}`, type: 'button', 'aria-current': t.id === state.tab ? 'page' : null,
      text: t.label, onclick: () => ctx.go(t.id),
    })),
  );
  contentEl = el('main', { class: 'ed-content' });
  app.replaceChildren(el('div', { class: 'editor' }, top, tabs, contentEl));
  renderTab();
  tabs.querySelector('.active')?.scrollIntoView({ inline: 'center', block: 'nearest' });
}

function renderTab() {
  const tab = TABS.find((t) => t.id === state.tab) ?? TABS[0];
  contentEl.replaceChildren(tab.view(ctx));
}

// ── 미리보기 ──
function startPreview({ sceneId, vars }) {
  if (saveTimer) saveNow();
  const { story, errors } = prepareStory(state.story);
  if (!story) {
    toast(`미리보기를 열 수 없어요: ${errors[0]}`);
    return;
  }
  const game = newGame(story);
  if (sceneId && story.scenes[sceneId]) game.sceneId = sceneId;
  game.vars = { ...game.vars, ...vars };

  const close = () => {
    previewReader?.destroy();
    previewReader = null;
    renderEditor();
  };
  const restart = () => {
    previewReader?.destroy();
    startPreview({ sceneId, vars });
  };
  const settings = { reduceMotion: Boolean(storage.get('settings', {}).reduceMotion) };
  previewReader = createReader({
    story,
    names: resolveNames(story, {}),
    game,
    settings,
    onMenu: () => openSheet('미리보기 메뉴', (closeSheet) => [
      el('button', { class: 'btn', type: 'button', text: '↺ 같은 조건으로 다시', onclick: () => { closeSheet(); restart(); } }),
      el('button', { class: 'btn primary', type: 'button', text: '✎ 에디터로 돌아가기', onclick: () => { closeSheet(); close(); } }),
    ]),
    onEnding: () => false,
    actions: {
      collection: () => toast('미리보기에서는 엔딩 도감에 기록되지 않아요'),
      restart,
      title: close,
    },
  });
  document.body.dataset.theme = story.meta.theme;
  app.replaceChildren(
    el('div', { class: 'preview-banner' },
      el('span', { text: '🔍 미리보기 중' }),
      el('button', { class: 'btn small', type: 'button', text: '✎ 에디터로', onclick: close }),
    ),
    previewReader.root,
  );
  window.scrollTo(0, 0);
  previewReader.begin();
}

showHome();
