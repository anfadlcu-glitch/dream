import { previewDragControl } from './write/preview-scroll.js?v=2';
import { draftFromPlain } from '../engine/plain-prose.js?v=proseserial1';
/**
 * 작가 에디터의 시작점
 *
 * 화면: 내 작품 목록 → 작품 편집(탭: 장면/캐릭터/엔딩/작품 정보/변수/검사/발행/백업) → 미리보기
 * 고칠 때마다 자동 저장 (이 브라우저에만)
 */
import { createStorage } from '../engine/storage.js';
import { prepareStory } from '../engine/story.js?v=arrivals1';
import { resolveNames } from '../engine/names.js';
import { createReader } from '../reader/renderer.js?v=scroll2';
import { previewSettings } from './preview-effects.js?v=cinema1';
import { el } from '../reader/dom.js';
import { openSheet } from '../reader/screens.js';
import { toast } from './ui.js';
import { createEmptyStory, randomWorkId } from './model.js?v=p3g';
import { genrePicker } from './views/genre.js';
import { saveWork, loadWork, importWork, replaceWork } from './works.js?v=p3g';
import { homeView } from './views/home.js?v=import2';
import { scenesView } from './views/scenes.js?v=arrivals1';
import { charactersView } from './views/characters.js?v=charphoto2';
import { endingsView } from './views/endings.js';
import { infoView } from './views/info.js?v=gl3';
import { variablesView } from './views/variables.js';
import { checkView } from './views/check.js?v=proseserial1';
import { backupView } from './views/backup.js?v=restore1';
import { draftReadingStory } from '../engine/series.js?v=proseserial1';
import { publishView } from './views/publish.js?v=serialguide1';
import { openPreviewSheet } from './views/preview.js?v=studio1';
import { STUDIO_STEPS, stepFor, keepStudioPosition, blockSummary, studioPreview, studioEditKey, studioPositionKey } from './studio.js?v=p3g';

const TABS = [
  { id: 'scenes', label: '장면', view: scenesView },
  { id: 'characters', label: '캐릭터', view: charactersView },
  { id: 'endings', label: '엔딩', view: endingsView },
  { id: 'info', label: '작품 정보', view: infoView },
  { id: 'variables', label: '변수·기억', view: variablesView },
  { id: 'check', label: '흐름 점검', view: checkView },
  { id: 'publish', label: '발행', view: publishView },
  { id: 'backup', label: '백업·교체', view: backupView },
];

const app = document.getElementById('app');
const storage = createStorage();
const state = { story: null, tab: 'scenes', sceneId: null, blockIndex: -1, sceneSearch: '' };
let saveTimer = null;
let previewReader = null;
let statusEl = null;
let titleEl = null;
let contentEl = null;
let previewReturn = null;

// ── 자동 저장 ──
function changed() {
  const protection = studioEditKey(state.story.meta.id);
  if (!storage.get(protection)) storage.set(protection, true);
  if (titleEl) titleEl.textContent = state.story.meta.title || '제목 없음';
  const current = contentEl?.querySelector('.studio-block-row.is-current .studio-block-excerpt');
  const block = state.story.scenes[state.sceneId]?.blocks[state.blockIndex];
  if (current && block) {
    const summary = blockSummary(block, state.story);
    current.textContent = summary.excerpt || summary.meta || '내용 없음';
  }
  const sceneName = [...(contentEl?.querySelectorAll('[data-scene-choice]') ?? [])]
    .find((button) => button.dataset.sceneChoice === state.sceneId)?.querySelector('strong');
  if (sceneName) sceneName.textContent = state.story.scenes[state.sceneId]?.title || '제목 없음';
  setStatus('저장 중…');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 400);
}
function saveNow() {
  clearTimeout(saveTimer);
  saveTimer = null;
  if (!state.story) return;
  const ok = saveWork(storage, state.story);
  storage.set(studioEditKey(state.story.meta.id), true);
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
    state.blockIndex = -1;
    storage.set(studioEditKey(state.story.meta.id), true);
    ctx.go('backup');
    return result;
  },
  focusStudio(selector, { scroll = false } = {}) {
    const target = contentEl?.querySelector(selector);
    target?.focus({ preventScroll: true });
    if (scroll) revealInViewport(target);
  },
  /** 인라인 입력이 붙는 블록만 다시 그림. 나머지 원고의 스크롤은 유지해요. */
  refresh({ focus } = {}) {
    const y = window.scrollY;
    renderTab();
    window.scrollTo(0, y);
    if (focus) ctx.focusStudio(focus, { scroll: true });
  },
  selectBlock(index, { outline = index, edit = false } = {}) {
    state.blockIndex = index;
    rememberPosition();
    ctx.refresh();
    if (edit) {
      const selector = `[data-block="${index}"] :is(textarea, input:not([type=checkbox]), select)`;
      if (contentEl.querySelector(selector)) return ctx.focusStudio(selector, { scroll: true });
    }
    ctx.focusStudio(`[data-outline="${outline}"] .studio-block-toggle`, { scroll: true });
  },
  go(tab, sceneId) {
    state.tab = tab;
    if (sceneId && sceneId !== state.sceneId) { state.sceneId = sceneId; state.blockIndex = -1; }
    Object.assign(state, keepStudioPosition(state.story, state));
    rememberPosition();
    renderEditor();
    window.scrollTo(0, 0);
  },
  openPreview: (opts) => openPreviewSheet(ctx, opts),
  startPreview,
};

function rememberPosition() {
  if (!state.story) return;
  const { tab, sceneId, blockIndex } = state;
  storage.set(studioPositionKey(state.story.meta.id), { tab, sceneId, blockIndex });
}

function revealInViewport(node) {
  if (!node) return;
  const bounds = node.getBoundingClientRect();
  const floor = document.querySelector('.studio-header')?.getBoundingClientRect().bottom ?? 0;
  if (bounds.top < floor + 8 || bounds.bottom > window.innerHeight - 16) node.scrollIntoView({ block: 'center' });
}

function draftUrl(id) {
  const url = new URL(location.href);
  if (id) url.searchParams.set('id', id);
  else url.searchParams.delete('id');
  history.replaceState(null, '', url);
}

// ── 화면 ──
function showHome() {
  if (saveTimer) saveNow();
  state.story = null;
  app.classList.remove('studio-app');
  draftUrl(null);
  statusEl = titleEl = contentEl = null;
  app.replaceChildren(homeView({
    storage,
    importOpen: new URLSearchParams(location.search).get('mode') === 'json',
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
  const plain = draftFromPlain(result.story);
  if (plain) {
    const key = `write:doc:${id}`;
    const current = storage.get(key);
    if ((current?.plain === true && typeof current.text === 'string') || (!current && storage.set(key, plain) && storage.isPersistent())) {
      location.assign(`write.html?id=${encodeURIComponent(id)}`);
      return;
    }
    toast('일반 글 원고를 열 수 없어요. 이 브라우저의 저장 공간을 확인해 주세요.');
    showHome();
    return;
  }
  state.story = result.story;
  state.sceneSearch = '';
  Object.assign(state, keepStudioPosition(result.story, storage.get(studioPositionKey(id), {})));
  draftUrl(id);
  renderEditor();
  window.scrollTo(0, 0);
}

function renderEditor() {
  document.body.dataset.theme = 'default';
  app.classList.add('studio-app');
  const activeStep = stepFor(state.tab);
  const title = state.story.meta.title || '제목 없음';
  titleEl = el('span', { class: 'ed-title', text: title });
  statusEl = el('span', { class: 'ed-status', 'aria-live': 'polite', text: storage.isPersistent() ? '이 기기에 저장됨' : '임시 저장 · 백업 필요' });
  const top = el('div', { class: 'studio-top' },
    el('button', { class: 'btn small ghost studio-library-back', type: 'button', 'aria-label': '내 작품 목록으로', text: '‹ 내 작품', onclick: showHome }),
    el('div', { class: 'ed-titles' },
      el('span', { class: 'studio-brand', text: 'DREAM 작가 스튜디오' }), titleEl, statusEl),
    el('button', { class: 'btn small primary studio-preview-primary', type: 'button', text: '미리보기', 'aria-label': '현재 편집 위치부터 미리보기',
      onclick: (event) => startPreview({ sceneId: state.sceneId, blockIndex: state.tab === 'scenes' ? state.blockIndex : -1, forceBlock: true }, event) }),
  );
  const mobileSteps = el('nav', { class: 'studio-steps-mobile', 'aria-label': '편집 단계' },
    STUDIO_STEPS.map((step, index) => el('button', {
      type: 'button', class: 'studio-mobile-step', 'aria-current': activeStep.id === step.id ? 'step' : null,
      onclick: () => { if (activeStep.id !== step.id) ctx.go(step.tabs[0]); },
    }, el('span', { 'aria-hidden': 'true', text: index + 1 }), step.label)));
  const mobileTabs = el('nav', { class: 'studio-tabs-mobile', 'aria-label': '현재 단계의 도구' },
    activeStep.tabs.map((id) => tabButton(id)));
  const nav = el('aside', { class: 'studio-workflow' },
    el('p', { class: 'studio-kicker', text: '편집 순서' }),
    el('nav', { 'aria-label': '작가 스튜디오 메뉴' }, STUDIO_STEPS.map((step, index) => el('section', { class: 'studio-step' },
      el('h2', {}, el('small', { text: `0${index + 1}` }), step.label),
      step.tabs.map((id) => tabButton(id))))),
    el('button', { class: 'btn small ghost', type: 'button', text: '미리보기 설정', onclick: () => openPreviewSheet(ctx, { sceneId: state.sceneId, blockIndex: state.blockIndex }) }),
    el('p', { class: 'hint', text: '원고를 고쳐도 발행을 다시 하기 전에는 독자 화면이 그대로예요.' }),
  );
  function tabButton(id) {
    const tab = TABS.find((entry) => entry.id === id);
    return el('button', {
      class: 'studio-tab', type: 'button', 'aria-current': id === state.tab ? 'page' : null,
      text: tab.label, onclick: () => ctx.go(id),
    });
  }
  contentEl = el('div', { class: 'ed-content studio-content' });
  const current = TABS.find((tab) => tab.id === state.tab) ?? TABS[0];
  const canvas = el('main', { class: 'studio-canvas' },
    el('div', { class: 'studio-canvas-heading' },
      el('div', {}, el('p', { class: 'studio-kicker', text: activeStep.label }),
        el('h1', { text: current.label }), el('p', { class: 'hint', text: activeStep.intro })),
      el('button', { class: 'btn ghost small studio-preview-settings-mobile', type: 'button', text: '미리보기 설정',
        onclick: () => openPreviewSheet(ctx, { sceneId: state.sceneId, blockIndex: state.blockIndex }) }),
    ),
    contentEl);
  app.replaceChildren(el('div', { class: 'editor editor-studio' },
    el('header', { class: 'studio-header' }, top, mobileSteps, mobileTabs),
    el('div', { class: 'studio-grid' }, nav, canvas)));
  renderTab();
}

function renderTab() {
  const tab = TABS.find((t) => t.id === state.tab) ?? TABS[0];
  contentEl.replaceChildren(tab.view(ctx));
}

// ── 미리보기 ──
function startPreview(options = {}, activation, mute) {
  if (saveTimer) saveNow();
  const prepared = prepareStory(draftReadingStory(state.story, storage));
  if (!prepared.story) {
    toast(`미리보기를 열 수 없어요: ${prepared.errors[0]}`);
    return;
  }
  if (!previewReturn) previewReturn = { y: window.scrollY, index: state.blockIndex };
  const { story, game, label } = studioPreview(prepared.story, options);
  const close = () => {
    previewReader?.destroy();
    previewReader = null;
    const back = previewReturn;
    previewReturn = null;
    renderEditor();
    window.scrollTo(0, back?.y ?? 0);
    if (back && back.index >= 0 && state.tab === 'scenes') {
      ctx.focusStudio(`[data-outline="${back.index}"] .studio-block-toggle`);
    } else app.querySelector('.studio-preview-primary')?.focus({ preventScroll: true });
  };
  previewReader?.destroy();
  const saved = storage.get('settings', {});
  const settings = previewSettings(saved, window.matchMedia('(prefers-reduced-motion: reduce)').matches, mute);
  const restart = (event) => startPreview(options, event, settings.sfxMuted);
  previewReader = createReader({
    story, names: resolveNames(story, {}), game, settings, authorPreview: true,
    onMenu: () => openSheet('미리보기 메뉴', (closeSheet) => [
      el('button', { class: 'btn', type: 'button', text: '같은 위치·조건으로 다시', onclick: (event) => { closeSheet(); restart(event); } }),
      el('button', { class: 'btn primary', type: 'button', text: '편집 위치로 돌아가기', onclick: () => { closeSheet(); close(); } }),
    ]),
    onEnding: () => false,
    actions: { collection: () => toast('미리보기에서는 엔딩 도감에 기록되지 않아요'), restart, title: close },
  });
  const viewport = el('div', { class:'studio-preview-content' }, previewReader.root);
  const dragControl = previewDragControl(viewport);
  document.body.dataset.theme = story.meta.theme;
  app.classList.remove('studio-app');
  app.replaceChildren(
    el('div', { class: 'preview-banner studio-preview-banner' },
      el('div', {}, el('span', { text: `미리보기 · ${label}` }),
        options.blockIndex >= 0 ? el('small', { text: '이전 장면에서 쌓인 기억은 적용하지 않아요.' }) : null),
      el('div', { class: 'row-tools' },
        dragControl,
        el('button', { class: 'btn small', type: 'button', text: settings.reduceMotion ? '연출 줄이기 켜짐' : settings.sfxMuted ? '소리 켜고 다시 보기' : '소리 끄기',
          disabled: settings.reduceMotion, onclick: (event) => startPreview(options, event, !settings.sfxMuted) }),
        el('button', { class: 'btn small', type: 'button', text: '편집으로', onclick: close })),
    ),
    viewport,
  );
  window.scrollTo(0, 0);
  previewReader.begin(activation);
}

const requested = new URLSearchParams(location.search).get('id');
if (requested && /^[a-zA-Z0-9_-]{1,60}$/.test(requested)) openWork(requested);
else showHome();
