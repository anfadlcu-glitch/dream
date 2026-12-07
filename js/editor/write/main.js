/**
 * 텍스트 에디터 (write.html) — 기본 에디터
 *
 *   휴대폰: [쓰기] [미리보기] [작품 정보] [발행] 탭
 *   데스크톱(넓은 화면): 왼쪽 쓰기 / 오른쪽 미리보기·정보·발행
 *
 * 저장 (이 브라우저에만, 저장소는 try/catch + 메모리 대체):
 *   write:doc:<id>    { text, meta, reader, assets }   글·작품 정보·이 원고의 사진
 *   write:snaps:<id>  타임머신 최근 5개
 *   write:last        마지막으로 연 글
 *   + 고급 연출 모드·발행이 쓰는 작품 데이터(editor:work:<id>)도 함께 저장
 */
import { createStorage } from '../../engine/storage.js';
import { prepareStory } from '../../engine/story.js?v=heartbeatcue1';
import { matchClockBefore } from '../../engine/matchclock.js';
import { newGame } from '../../engine/player.js?v=album1';
import { resolveNames } from '../../engine/names.js';
import { formatStats } from '../../engine/summary.js';
import { createReader } from '../../reader/renderer.js?v=journaldrops1';
import { previewSettings } from '../preview-effects.js?v=cinema1';
import { el, confirmButton, avatar } from '../../reader/dom.js?v=chatprofile1';
import { lookClasses } from '../../reader/blocks/messenger.js?v=chatbeat1';
import { openSheet } from '../../reader/screens.js';
import { toast, formatDate } from '../ui.js';
import { SAMPLE_TEXT, messengerHeader } from '../parser.js?v=heartbeatcue1';
import { replaceDreamName } from '../dream.js';
import { randomWorkId } from '../model.js?v=album1';
import { saveWork, listWorks, loadWork, replaceWork } from '../works.js?v=chatbeat1';
import { studioEditKey } from '../studio.js?v=cinema1';
import { infoView } from '../views/info.js';
import { publishView } from '../views/publish.js?v=vault1';
import { suggestEffects, applySuggestions } from './suggest.js';
import { darkToggle } from '../../reader/screens.js';
import { setDark } from '../../reader/mode.js';
import { chatLineControls, toggleChatTogether, insertChatReadMarker, buildStory, applyTool, insertAtLineStart, insertScreenTemplate, conditionOptions, pushSnapshot, findRoom, applyRoom, SNAPSHOT_EVERY_MS } from './doc.js?v=heartbeatcue1';
import { openEffectLibrary, wrapCutLine, wrapScreenLine } from './effect-library.js?v=journalpicker1';
import { insertSound } from './sound-edit.js?v=repeat1';
import { applyPreviewLocation, applyPreviewRoute, previewLocation } from './preview-start.js?v=chatbeat1';
import { lineRange, reviewDraft } from './draft-review.js?v=album1';
import { openDraftReview, openSceneDirection } from './draft-panels.js?v=preview2';
import { encodeWriterImage, loadImageAssets } from './image-assets.js?v=album1';
import { avatarForSpeaker, loadAvatarRefs, replaceWriterAvatar, speakerAtCursor } from './avatar-settings.js?v=writeravatar1';
import { openImageLibrary } from './image-library.js?v=writeravatar1';
import { authorEntryView, importWriterJSON, recentWriting, writingEntryRoute } from './author-entry.js?v=organize1';
import { editableStyleLines, openTextStyles, selectedInlineText, styleInlineSelection, styleSelectedLines } from './text-styles.js?v=typingtone1';
import { appendSimpleBranch, simpleLineAction } from './simple-tools.js?v=heartbeatcue1';

const app = document.getElementById('app');
const storage = createStorage();
const docKey = (id) => `write:doc:${id}`;
const snapKey = (id) => `write:snaps:${id}`;

const TABS = [
  { id: 'write', label: '쓰기' },
  { id: 'preview', label: '미리보기' },
  { id: 'info', label: '작품 정보' },
  { id: 'publish', label: '발행' },
];
const WIDE = window.matchMedia('(min-width: 960px)');

const state = {
  id: '',
  /** @type {{ text: string, meta: any, reader: any, avatarRefs?: Record<string, string>, assets: Record<string, {data: string, alt: string}> }} */
  doc: { text: '', meta: {}, reader: null, assets: {} },
  parsed: null,
  tab: 'write',
  side: 'preview', // 넓은 화면의 오른쪽 칸
  speaker: '나',
  moreEffects: false,
  lastSnapAt: 0,
  dirty: false,
  previewStale: true,
  previewAt: null,
  returnToEdit: null,
};
let saveTimer = 0;
let parseTimer = 0;
let previewReader = null;

// ───────── 글 열기·저장 ─────────
function loadDoc(id) {
  const raw = storage.get(docKey(id));
  if (!raw || typeof raw.text !== 'string') return null;
  return {
    text: raw.text,
    autoTitle: typeof raw.autoTitle === 'string' ? raw.autoTitle : undefined,
    meta: raw.meta && typeof raw.meta === 'object' ? raw.meta : {},
    reader: raw.reader && typeof raw.reader === 'object' ? raw.reader : null,
    assets: loadImageAssets(raw.assets),
    avatarRefs: loadAvatarRefs(raw.avatarRefs),
  };
}
function myDocs() {
  return listWorks(storage).filter((w) => storage.get(docKey(w.id)));
}
function openDoc(id) {
  const doc = loadDoc(id);
  if (!doc) return false;
  saveNow();
  state.id = id;
  state.doc = doc;
  state.previewAt = state.returnToEdit = null;
  state.moreEffects = false;
  state.lastSnapAt = Date.now();
  state.previewStale = true;
  storage.set('write:last', id);
  const url = new URL(location.href);
  url.searchParams.set('id', id);
  url.searchParams.delete('entry');
  url.searchParams.delete('mode');
  history.replaceState(null, '', url);
  reparse();
  if (!storage.get(studioEditKey(id))) {
    const previous = loadWork(storage, id);
    if (previous) {
      // 이전 버전에서도 이미 달라진 두 원고가 있으면 자동으로 합치거나 덮지 않아요.
      const comparable = (work) => JSON.stringify(prepareStory(work).story, (_, value) =>
        value && typeof value === 'object' && !Array.isArray(value)
          ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)))
          : value);
      if (comparable(previous) !== comparable(state.parsed.story)) storage.set(studioEditKey(id), true);
    }
  }
  snapshot(); // 열 때 한 칸 (같은 글이면 안 넣음)
  render();
  return true;
}
function newDoc(text = SAMPLE_TEXT) {
  const id = randomWorkId();
  storage.set(docKey(id), { text, meta: {}, reader: null, assets: {} });
  openDoc(id);
  saveNow(true);
}

function reparse() {
  state.parsed = buildStory(state.doc, state.id);
}
function changed() {
  state.dirty = true;
  state.previewStale = true;
  setStatus('저장 중…');
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(saveNow, 400);
}
function saveNow(force = false) {
  clearTimeout(saveTimer);
  if (!state.id || (!state.dirty && !force)) return;
  state.dirty = false;
  if (parseTimer) { clearTimeout(parseTimer); parseTimer = 0; reparse(); }
  const ok = storage.set(docKey(state.id), state.doc);
  const preserveStudio = storage.get(studioEditKey(state.id)) === true;
  const copyOk = preserveStudio || saveWork(storage, state.parsed.story); // 고급 편집본은 명시적으로만 교체해요.
  if (Date.now() - state.lastSnapAt > SNAPSHOT_EVERY_MS) snapshot();
  const persistent = ok && storage.isPersistent();
  setStatus(!persistent ? '⚠ 임시 저장 (이 창을 닫으면 사라질 수 있어요)' : preserveStudio ? '원고 저장됨 · 고급 편집본 유지' : copyOk ? '저장됨 ✓' : '원고 저장됨 · 작품 JSON 사본은 임시 저장');
  return persistent;
}
document.addEventListener('visibilitychange', () => document.hidden && saveNow());
window.addEventListener('pagehide', () => saveNow());

// ───────── 타임머신 ─────────
function snapshot() {
  state.lastSnapAt = Date.now();
  storage.set(snapKey(state.id), pushSnapshot(storage.get(snapKey(state.id), []), state.doc.text, Date.now()));
}
function openTimeMachine() {
  snapshot(); // 지금 글도 한 칸 남겨 둬서, 되돌린 걸 다시 되돌릴 수 있게
  const snaps = storage.get(snapKey(state.id), []);
  openSheet('타임머신', (close) => [
    el('p', { class: 'hint', text: `최근 ${snaps.length}개까지 이 브라우저에 남아 있어요. 3분마다, 그리고 비우기·일괄 치환·되돌리기 직전에 자동으로 남겨요.` }),
    el('ul', { class: 'w-snaps' }, snaps.map((s, i) => el('li', { class: 'w-snap' },
      el('div', { class: 'w-snap-info' },
        el('strong', { text: i === 0 ? `지금 (${formatDate(s.at)})` : formatDate(s.at) }),
        el('small', { class: 'hint', text: `${s.text.replace(/\s/g, '').length.toLocaleString('ko-KR')}자 · ${s.text.split('\n').find((l) => l.trim())?.slice(0, 30) ?? '(빈 글)'}` })),
      i === 0 ? null : el('button', { class: 'btn small', type: 'button', text: '이걸로 되돌리기', onclick: () => {
        close();
        setText(s.text, { snap: true });
        toast('되돌렸어요. 마음에 안 들면 타임머신에서 다시 고를 수 있어요.');
      } }),
    ))),
  ]);
}

/** 글 전체를 바꾸기 (비우기·치환·되돌리기). snap: 바꾸기 전 글을 타임머신에 */
function setText(text, { snap = false } = {}) {
  if (snap) snapshot();
  state.doc.text = text;
  if (refs.text) refs.text.value = text;
  reparse();
  changed();
  refreshWriteInfo();
}

// ───────── 화면 ─────────
const refs = { text: null, status: null, info: null, issues: null, chips: null, cond: null, side: null, title: null, suggest: null, suggestBar: null };
/** 작가가 '무시'한 자동 연출 제안 (이 창을 닫을 때까지) */
const ignored = new Set();

function setStatus(text) {
  if (refs.status) refs.status.textContent = text;
}

function render(activation) {
  document.body.dataset.theme = 'default';
  refs.title = el('span', { class: 'w-title', text: state.doc.meta.title || '제목 없음' });
  refs.status = el('span', { class: 'ed-status', 'aria-live': 'polite', text: storage.isPersistent() ? '저장됨 ✓' : '⚠ 임시 저장 (이 창을 닫으면 사라질 수 있어요)' });
  const top = el('header', { class: 'w-top' },
    el('a', { class: 'icon-btn', href: './', 'aria-label': '사이트 첫 화면으로', text: '‹' }),
    el('button', { class: 'w-titles', type: 'button', 'aria-label': '내 글 목록 열기', onclick: openDocList },
      refs.title, refs.status),
    el('button', { class: 'w-advanced-link', type: 'button', text: '고급 글쓰기', 'aria-haspopup': 'dialog', onclick: openAdvanced }),
  );
  const importJump = el('a', { class: 'line-btn w-json-import', href: 'write.html?mode=json', text: 'JSON 불러오기', onclick: (event) => {
    const saved = saveNow();
    if (saved === false || !storage.isPersistent()) {
      event.preventDefault();
      toast('현재 원고를 이 브라우저에 저장하지 못했어요. 먼저 원고를 복사해 보관해 주세요.');
    }
  } });
  const tabs = el('nav', { class: 'w-tabs', 'aria-label': '에디터 화면' }, TABS.map((t) => el('button', {
    class: `w-tab w-tab-${t.id}`, type: 'button', 'aria-current': isShown(t.id) ? 'page' : null, text: t.label,
    onclick: (event) => go(t.id, event),
  })));
  const tabsShell = el('div', { class: 'w-tabs-shell' }, tabs, importJump);
  refs.side = el('section', { class: 'w-pane w-side' });
  const body = el('div', { class: 'w-body', 'data-tab': state.tab }, writePane(), refs.side);
  app.replaceChildren(el('div', { class: 'editor write' }, el('div', { class: 'w-head' }, top, tabsShell), body));
  renderSide(activation);
}

/** 지금 보이는 칸인지 (넓은 화면에서는 쓰기 + 오른쪽 칸) */
function isShown(id) {
  if (WIDE.matches) return id === 'write' || id === state.side;
  return id === state.tab;
}
function go(id, activation) {
  saveNow();
  if (id !== 'write') state.side = id;
  state.tab = id;
  render(activation);
  if (id === 'write' && state.returnToEdit && refs.text) {
    const { source, start, end, scroll, pageScroll } = state.returnToEdit;
    state.returnToEdit = null;
    if (refs.text.value === source) {
      refs.text.setSelectionRange(start, end);
      refs.text.scrollTop = scroll;
      window.scrollTo(0, pageScroll);
    }
  }
}
WIDE.addEventListener('change', () => state.id && render());

function writePane() {
  const text = el('textarea', {
    class: 'w-text', spellcheck: 'false', autocapitalize: 'off', 'aria-label': '원고',
    placeholder: '본문을 쓰거나 붙여넣어 보세요.',
  });
  text.value = state.doc.text;
  refs.text = text;
  const title = el('input', {
    class: 'w-draft-title', type: 'text', maxlength: 100,
    placeholder: '제목을 써 주세요', autocomplete: 'off',
    value: /^제목 없음$/.test(state.doc.meta.title ?? '') ? '' : state.doc.meta.title ?? '',
  });
  title.addEventListener('input', () => {
    state.doc.autoTitle = undefined;
    state.doc.meta.title = title.value;
    if (refs.title) refs.title.textContent = title.value || '제목 없음';
    changed();
  });
  const selectionStyle = el('button', { class: 'line-btn', type: 'button', 'aria-haspopup': 'dialog',
    text: '고른 글만 꾸미기', hidden: true, onpointerdown: (e) => e.preventDefault(), onclick: editTextStyles });
  const together = el('input', { type: 'checkbox' });
  const readLast = el('button', { class: 'line-btn', type: 'button', text: '여기서 1 없애기',
    onpointerdown: (event) => event.preventDefault(), onclick: () => chatEdit('read') });
  together.addEventListener('change', () => chatEdit('together', together.checked));
  const chatTools = el('div', { class: 'w-row', role: 'group', 'aria-label': '카톡 말풍선 연출', hidden: true },
    el('label', { class: 'w-copy-check' }, together, el('span', { text: '바로 위 메시지와 동시 발송' })),
    readLast);
  const reflectSelection = () => {
    selectionStyle.hidden = !text.value.slice(text.selectionStart, text.selectionEnd).trim();
    const info = state.parsed && state.doc.text === text.value && chatLineControls(state.parsed, text.value, text.selectionStart, text.selectionEnd);
    chatTools.hidden = !info;
    together.checked = info?.checked === true;
    together.disabled = !info?.canGroup && !info?.checked;
    readLast.disabled = !info?.readAtLine;
  };
  refs.reflectSelection = reflectSelection;
  function chatEdit(mode, value) {
    const range = selectionRange();
    reparse();
    const info = chatLineControls(state.parsed, range.original, range.start, range.end);
    if (!edit((t, s, e) => mode === 'read' ? insertChatReadMarker(t, s, e, info) : toggleChatTogether(t, s, e, info, value), range)) {
      reflectSelection();
      return;
    }
    lastEffect = { ...range, id: state.id, after: refs.text.value };
    updateUndo();
    if (mode === 'read') toast('그 지점까지 남아 있던 1이 사라져요.');
  }
  for (const event of ['select', 'selectionchange', 'pointerup', 'keyup']) text.addEventListener(event, reflectSelection);
  text.addEventListener('input', () => {
    reflectSelection();
    updateUndo();
    state.doc.text = text.value;
    changed();
    clearTimeout(parseTimer);
    parseTimer = window.setTimeout(() => { parseTimer = 0; reparse(); refreshWriteInfo(); }, 250);
  });

  const toolButton = (label, css, action, dialog = true) => el('button', {
    class: `w-group ${css}`, type: 'button', text: label, 'aria-haspopup': dialog ? 'dialog' : null,
    onpointerdown: (e) => e.preventDefault(), onclick: action,
  });
  const quick = el('div', { class: 'w-groups w-quickbar', role: 'group', 'aria-label': '현재 줄 도구' },
    toolButton('혼잣말', 'w-line-action', () => editQuickLine('aside'), false),
    toolButton('타자', 'w-line-action', openTypingChoices),
    toolButton('여기서 미리보기', 'w-preview-trigger', previewAtCaret, false),
  );

  const photo = el('button', {
    class: 'w-photo-trigger line-btn', type: 'button', 'aria-haspopup': 'dialog', text: '사진 넣기',
    onpointerdown: (e) => e.preventDefault(),
    onclick: openPhotoPicker,
  });
  refs.chips = el('div', { class: 'w-chips', role: 'group', 'aria-label': '인물 (누르면 그 인물의 말풍선 줄)' });
  refs.cond = el('select', { class: 'w-cond', 'aria-label': '이전 선택 조건 넣기' });
  refs.cond.addEventListener('change', () => {
    const tag = refs.cond.value;
    refs.cond.value = '';
    if (tag) edit((t, s) => insertAtLineStart(t, s, tag));
  });

  refs.suggest = el('button', { class: 'line-btn w-suggest', type: 'button', text: '자동 연출 제안', onclick: openSuggestions });
  refs.suggestBar = el('div', { class: 'w-suggest-bar', role: 'status', hidden: true });
  text.addEventListener('paste', () => setTimeout(() => {
    if (!state.moreEffects || refs.text !== text) return;
    const n = suggestEffects(state.doc.text, { ignore: ignored }).length;
    if (n) showSuggestBar(`붙여 넣은 글에서 어울리는 연출 ${n}곳을 찾았어요.`);
  }, 0));

  const more = el('div', { class: 'w-more' },
    el('button', { class: 'btn small ghost', type: 'button', text: '드림주 일괄 치환', onclick: () => {
      const { text: next, count } = replaceDreamName(state.doc.text);
      if (!count) return toast('바꿀 ㅇㅇ·OOO가 없어요');
      setText(next, { snap: true });
      toast(`${count}곳을 {이름}으로 바꿨어요 (조사 자동). 타임머신으로 되돌릴 수 있어요.`);
    } }),
    el('button', { class: 'btn small ghost', type: 'button', text: '타임머신', onclick: openTimeMachine }),
    confirmButton({ label: '비우기', confirmLabel: '한 번 더 누르면 비워요', className: 'btn small ghost', onConfirm: () => {
      setText('', { snap: true });
      refs.text.focus();
      toast('비웠어요. 샘플은 타임머신에 남아 있어요.');
    } }),
  );

  refs.info = el('p', { class: 'w-count', 'aria-live': 'polite' });
  refs.issues = el('ul', { class: 'w-issues' });
  refs.issueCount = el('summary', { text: '문법 확인' });
  refs.issuePanel = el('details', { class: 'w-write-issues', hidden: true }, refs.issueCount, refs.issues);
  refs.undo = el('button', { class: 'line-btn', type: 'button', text: '연출 삽입 취소', hidden: true, onclick: undoEffect });
  const moreEffects = el('details', { class: 'w-effects-disclosure', open: state.moreEffects === true },
    el('summary', { text: '더 많은 연출과 도구' }),
    refs.tools = el('div', { class: 'w-tools' },
      el('div', { class: 'w-row' },
        toolButton('연출 넣기', 'w-library-trigger', () => openLibrary()),
        toolButton('공지', 'w-notice-trigger', () => openLibrary('notice')),
        photo, toolButton('효과음', 'w-library-trigger', () => openLibrary('sound')),
        toolButton('글 꾸미기', 'w-library-trigger', editTextStyles)),
      el('div', { class: 'w-row' },
        toolButton('작품 구조', 'w-structure-trigger', openStructure),
        toolButton('문법 사전', 'w-library-trigger', openSyntaxHelp)),
      el('details', { class: 'w-inline-setup' }, el('summary', { text: '인물·이전 선택 조건' }),
        el('div', { class: 'w-row' }, refs.cond)),
      refs.suggestBar,
      el('div', { class: 'w-draft-tools' }, refs.suggest, reviewButton()),
      more,
    ));
  moreEffects.addEventListener('toggle', () => { state.moreEffects = moreEffects.open; });
  const pane = el('section', { class: 'w-pane w-write' },
    el('label', { class: 'w-title-field' }, el('span', { text: '제목' }), title),
    el('span', { class: 'w-body-label', text: '본문' }),
    quick,
    el('div', { class: 'w-text-wrap' }, text),
    el('div', { class: 'w-simple-footer' },
      el('p', { class: 'hint', text: '한 줄에 커서를 두면 혼잣말, 타자, 미리보기를 바로 쓸 수 있어요.' }),
      el('div', {}, refs.chips),
      chatTools, selectionStyle, refs.undo,
      refs.info,
      toolButton('선택지 추가', 'w-branch-trigger', openSimpleBranch),
    ),
    refs.issuePanel,
    moreEffects,
  );
  refreshWriteInfo();
  updateUndo();
  return pane;
}

/** 원고 칸의 고른 범위로 바꾸고, 바뀐 뒤 고를 범위를 다시 잡아 줌 */
function edit(fn, range = null) {
  const t = refs.text;
  if (range && (range.textarea !== t || range.original !== t.value)) return false;
  const result = fn(t.value, range?.start ?? t.selectionStart, range?.end ?? t.selectionEnd);
  if (result.text === t.value) return false;
  t.value = result.text;
  t.focus({ preventScroll: true });
  t.setSelectionRange(result.start, result.end);
  state.doc.text = t.value;
  reparse();
  changed();
  refreshWriteInfo();
  updateUndo();
  return true;
}

function openTypingChoices() {
  const range = selectionRange();
  openSheet('타자 연출', (close) => [
    el('button', { class: 'btn', type: 'button', text: '타자 · 무음', onclick: () => { close(); editQuickLine('type', range); } }),
    el('button', { class: 'btn', type: 'button', text: '타자 · 소리', onclick: () => { close(); editQuickLine('typeSound', range); } }),
  ]);
}
function editQuickLine(action, range = selectionRange()) {
  reparse();
  const next = simpleLineAction(state.parsed, range.original, range.start, range.end, action);
  if (next.error) return toast(next.error);
  if (!edit(() => next, range)) return toast('이미 이 줄에 적용돼 있어요.');
  lastEffect = { ...range, id: state.id, after: refs.text.value };
  updateUndo();
}

function openSimpleBranch() {
  const range = selectionRange();
  reparse();
  const prompt = appendSimpleBranch(state.parsed, range.original, null);
  if (prompt.error) {
    return openSheet('선택지 추가', (close) => [
      el('p', { text: prompt.error }),
      el('button', { class: 'btn primary', type: 'button', text: '선택지 도구 열기', onclick: () => { close(); openLibrary('flow'); } }),
    ]);
  }
  openSheet('선택지 추가', (close) => {
    const choices = [1, 2].map((i) => el('input', { type: 'text', maxlength: 70, required: true, placeholder: i === 1 ? '예: 문을 연다' : '예: 뒤로 물러선다' }));
    const error = el('p', { role: 'alert', class: 'form-error', hidden: true });
    const form = el('form', { class: 'w-branch-form' },
      el('p', { class: 'hint', text: '원고 마지막에 선택지 두 개를 놓고, 각각 이어지는 장면을 만들어요. 만들어진 장면의 끝 표시 위에 내용을 쓰면 돼요.' }),
      choices.map((input, i) => el('label', { class: 'field' }, el('span', { class: 'field-label', text: `선택지 ${i + 1}` }), input)),
      error,
      el('button', { class: 'btn primary', type: 'submit', text: '이어지는 장면 만들기' }));
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const result = appendSimpleBranch(state.parsed, range.original, choices.map((choice) => choice.value));
      if (result.error) { error.textContent = result.error; error.hidden = false; return; }
      if (refs.text !== range.textarea || refs.text.value !== range.original) {
        error.textContent = '원고가 바뀌었어요. 선택지 창을 다시 열어 주세요.';
        error.hidden = false;
        return;
      }
      close();
      if (edit(() => result, range)) {
        lastEffect = { ...range, id: state.id, after: refs.text.value };
        updateUndo();
        toast('두 갈래를 만들었어요. 첫 번째 장면의 내용을 써 보세요.');
      }
    });
    return [form];
  });
}

function previewAtCaret(event) {
  const { textarea, start, end, original: source } = selectionRange();
  reparse();
  if (!source.trim() || !previewLocation(state.parsed, source, start)) return toast('먼저 미리볼 문장을 써 주세요.');
  const line = source.slice(0, start).split(/\r\n?|\n/).length;
  const fromLine = lineRange(source, line).start;
  state.previewAt = { source, start: fromLine };
  state.returnToEdit = { source, start, end, scroll: textarea.scrollTop, pageScroll: window.scrollY };
  go('preview', event);
}

function openStructure() {
  const { start, original: source } = selectionRange();
  openSheet('작품 구조', (close) => [
    el('p', { text: '원고를 떠나지 않고 장면과 갈림길을 찾아보세요.' }),
    el('button', { class: 'btn primary', type: 'button', text: '장면·경로 보기', onclick: () => {
      close(); reparse();
      openSceneDirection({ parsed: state.parsed, source, caret: start, onJump: jumpToDraft, onPreview: startPanelPreview });
    } }),
    el('button', { class: 'btn ghost', type: 'button', text: '분기·엔딩 삽입', onclick: () => { close(); openLibrary('flow'); } }),
    el('button', { class: 'btn ghost', type: 'button', text: '블록 편집·백업', onclick: () => { close(); openAdvanced(); } }),
    el('p', { class: 'hint', text: '타자, 소리, 공지, 사진은 이 글쓰기 화면에서 바로 넣을 수 있어요. 기존 스튜디오 편집본은 자동으로 덮어쓰지 않아요.' }),
  ]);
}

let lastEffect = null;
function updateUndo() {
  if (refs.undo) refs.undo.hidden = !(lastEffect && lastEffect.id === state.id && lastEffect.after === refs.text.value);
}
function undoEffect() {
  if (!lastEffect || lastEffect.id !== state.id || lastEffect.after !== refs.text.value) return;
  const { original, start, end } = lastEffect;
  lastEffect = null;
  edit(() => ({ text: original, start, end }));
  toast('방금 넣은 연출을 취소했어요.');
}
function openLibrary(category = 'home') {
  const range = selectionRange();
  const recentKey = 'write:recent-effects';
  const saved = storage.get(recentKey, []);
  const recent = Array.isArray(saved) ? saved.filter((id) => typeof id === 'string').slice(0, 5) : [];
  const lineStart = range.start === 0 ? 0 : range.original.lastIndexOf('\n', range.start - 1) + 1;
  const line = range.original.slice(lineStart).split('\n', 1)[0].trim();
  openEffectLibrary({
    category, recent, picked: Boolean(range.original.slice(range.start, range.end).trim()),
    hasLine: Boolean(line && !/^[#?]|^\/\//.test(line)),
    onUse(item, mode, lines, repeat) {
      if (refs.text !== range.textarea || refs.text.value !== range.original) return toast('원고가 바뀌었어요. 넣을 문장에 커서를 두고 다시 열어 주세요.');
      if (mode === 'type') return editQuickLine(repeat, range);
      if (mode === 'photo' || mode === 'room') {
        refs.text.setSelectionRange(range.start, range.end);
        return mode === 'photo' ? openPhotoPicker() : openRoomSheet();
      }
      const apply = (text, start, end) => {
        if (mode === 'sound') return insertSound(text, start, end, item.label, repeat);
        if (mode === 'blackout') return applyTool(text, start, end, 'blackout', { blackoutHoldMs: repeat });
        if (mode === 'tool') return applyTool(text, start, end, item.tool, { speaker: state.speaker });
        if (mode === 'cut') return wrapCutLine(text, start, end, item.cut);
        if (mode === 'cinematic') return wrapScreenLine(text, start, end, item.cinematic);
        return insertScreenTemplate(text, start, lines);
      };
      if (!edit(apply, range)) return toast('이미 적용되어 있거나 이 줄에는 넣을 수 없어요.');
      lastEffect = { ...range, id: state.id, after: refs.text.value };
      storage.set(recentKey, [item.id, ...recent.filter((id) => id !== item.id)].slice(0, 5));
      updateUndo();
      toast(`${item.label} 연출을 넣었어요.`);
    },
  });
}

/** 원고 파일을 직접 여는 대신 현 기기의 사진을 압축하고, 이미지 ID만 원고에 적어요. */
function openPhotoPicker() {
  const doc = state.doc;
  const range = selectionRange();
  openImageLibrary({
    assets: doc.assets,
    isAssigned: (id) => Object.values(doc.avatarRefs ?? {}).includes(id),
    text: range.original,
    pickedText: range.original.slice(range.start, range.end).trim(),
    onUpdate(assets, tag) {
      if (doc !== state.doc || refs.text?.value !== range.original) return false;
      doc.assets = assets;
      if (tag) edit((text, start) => insertScreenTemplate(text, start, [tag]), { ...range, textarea: refs.text });
      else {
        reparse();
        changed();
        refreshWriteInfo();
      }
      if (saveNow() === false) toast('이 브라우저의 저장 공간이 부족해요. 지금은 임시 저장 상태이므로 창을 닫기 전에 작품 JSON을 백업해 주세요.');
      return true;
    },
  });
}

function editTextStyles() {
  const range = selectionRange();
  reparse();
  const lines = editableStyleLines(state.parsed, range.original, range.start, range.end);
  const scoped = range.start < range.end;
  const ranges = scoped ? selectedInlineText(state.parsed, range.original, range.start, range.end) : [];
  if (scoped ? !ranges.length : !lines.size) return toast('꾸밀 지문이나 대면 대사에 커서를 두거나 문구를 골라 주세요.');
  openTextStyles({ source: range.original, lines, ranges, onApply(changes, options) {
    if (refs.text !== range.textarea || refs.text.value !== range.original) return toast('원고가 바뀌었어요. 꾸밀 줄을 다시 골라 주세요.');
    if (!edit((text, start, end) => scoped
      ? styleInlineSelection(text, start, end, ranges, changes, options)
      : styleSelectedLines(text, start, end, lines, changes, options), range)) return;
    lastEffect = { ...range, id: state.id, after: refs.text.value };
    updateUndo();
  } });
}

function selectionRange() {
  const t = refs.text;
  return { textarea: t, original: t.value, start: t.selectionStart, end: t.selectionEnd };
}

function openWriterAvatar(name) {
  if (!name || name === '나') return toast('프사를 넣을 상대 캐릭터를 먼저 골라 주세요.');
  const doc = state.doc;
  const preview = el('div', { class: 'row-tools' });
  const upload = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/avif', 'aria-label': `${name} 프로필 사진 고르기` });
  const remove = el('button', { type: 'button', class: 'btn ghost small', text: '사진 빼기' });
  const status = el('p', { class: 'hint', role: 'status' });
  const removeHost = el('div');
  const holder = el('div', {},
    preview,
    el('p', { class: 'hint', text: '이 작품의 단톡·개인톡에 같은 사진을 써요. 방별로 사진을 숨길 수 있어요.' }),
    el('label', { class: 'w-photo-file-label' }, el('strong', { text: '사진 고르기' }), upload),
    removeHost, status);
  const show = () => {
    const photo = avatarForSpeaker(doc, name);
    preview.replaceChildren(avatar({ name, color: '#4C7BE5' }, photo), el('strong', { text: name }));
    removeHost.replaceChildren(...(photo ? [remove] : []));
  };
  const apply = (photo) => {
    replaceWriterAvatar(doc, name, photo);
    reparse();
    changed();
    refreshWriteInfo();
    show();
    return saveNow() !== false;
  };
  remove.addEventListener('click', () => {
    if (state.doc !== doc) return;
    status.textContent = apply(null) ? '기본 글자 아이콘으로 돌아갔어요.' : '임시로 바꿨어요. 저장 공간을 확인해 주세요.';
  });
  upload.addEventListener('change', async () => {
    const file = upload.files?.[0];
    if (!file || state.doc !== doc) return;
    upload.disabled = remove.disabled = true;
    status.textContent = '사진을 줄이는 중…';
    try {
      const { data } = await encodeWriterImage(file, { avatar: true });
      if (state.doc !== doc || !holder.isConnected) return;
      status.textContent = apply({ data, alt: `${name} 프로필 사진` }) ? '프사를 저장했어요.' : '임시로 저장했어요. 작품 JSON을 백업해 주세요.';
    } catch (error) {
      status.textContent = error?.message || '사진을 넣지 못했어요.';
    } finally {
      upload.value = '';
      upload.disabled = remove.disabled = false;
    }
  });
  show();
  openSheet(`${name} · 프사 설정`, () => [holder]);
}

/** 글이 바뀔 때마다: 인물 칩, 조건 목록, 글자 수, 문제 목록 */
function refreshWriteInfo() {
  const parsed = state.parsed;
  if (!parsed || !refs.chips) return;
  refs.reflectSelection?.();
  if (!parsed.characters.includes(state.speaker)) state.speaker = '나';
  refs.chips.replaceChildren(...parsed.characters.map((name) => el('button', {
    class: 'line-chip', type: 'button', 'aria-pressed': String(name === state.speaker), text: name === '나' ? '나 (드림주)' : name,
    onpointerdown: (e) => e.preventDefault(),
    onclick: () => {
      if (name !== '나' && state.speaker === name) return openWriterAvatar(name);
      state.speaker = name;
      edit((t, s, e) => (s !== e || t.slice(t.lastIndexOf('\n', s - 1) + 1, s).trim()
        ? applyTool(t, s, e, 'kakao', { speaker: name }) // 쓴 줄이 있으면 그 줄을 이 인물 말풍선으로
        : insertAtLineStart(t, s, `@${name}: `))); // 빈 줄이면 '@이름: '만 넣고 이어 쓰기
      refreshWriteInfo();
    },
  })), ...(parsed.characters.length > 1 ? [el('button', {
    class: 'line-chip', type: 'button', text: '프사 설정',
    onpointerdown: (e) => e.preventDefault(),
    onclick: () => {
      const who = speakerAtCursor(refs.text.value, refs.text.selectionStart, state.parsed.characters, state.speaker);
      if (who !== '나') return openWriterAvatar(who);
      const candidates = state.parsed.characters.filter((name) => name !== '나');
      if (candidates.length === 1) return openWriterAvatar(candidates[0]);
      openSheet('프사 설정할 캐릭터', (close) => candidates.map((name) =>
        el('button', { class: 'btn ghost', text: name, onclick: () => { close(); openWriterAvatar(name); } })));
    },
  })] : []), el('small', { class: 'hint w-chip-hint', text: '새 인물: @이름: · 고른 이름을 다시 누르면 프사 설정' }));

  const options = conditionOptions(parsed);
  refs.cond.replaceChildren(
    el('option', { value: '', text: options.length ? '이전 선택 조건 넣기 ▾' : '이전 선택 조건 (선택지를 먼저 쓰세요)' }),
    ...options.map((o) => el('option', { value: o.tag, text: o.label })),
  );
  refs.cond.disabled = !options.length;

  const scenes = Object.keys(parsed.story.scenes).length;
  refs.info.textContent = `${formatStats(parsed.stats)} · 장면 ${scenes}개 · 인물 ${parsed.characters.length - 1}명`;
  const found = suggestEffects(state.doc.text, { ignore: ignored }).length;
  refs.suggest.textContent = found ? `자동 연출 제안 ${found}개 보기` : '자동 연출 제안 (지금은 없어요)';
  refs.suggest.classList.toggle('has', found > 0);
  if (!found) refs.suggestBar.hidden = true;
  const issues = [...parsed.issues].sort((a, b) => (a.severity === b.severity ? a.line - b.line : a.severity === 'error' ? -1 : 1));
  refs.issuePanel.hidden = !issues.length;
  refs.issueCount.textContent = `문법 확인 ${issues.length}건`;
  refs.issues.replaceChildren(...issues.slice(0, 30).map((i) => el('li', { class: `issue ${i.severity}` },
    el('button', { class: 'w-issue-line', type: 'button', text: `${i.line}줄`, 'aria-label': `${i.line}번째 줄로 가기`, onclick: () => jumpToLine(i.line) }),
    el('span', { text: ` ${i.severity === 'error' ? '⛔' : '⚠'} ${i.message}` }))));
  if (refs.title) refs.title.textContent = state.doc.meta.title || '제목 없음';
}

function jumpToLine(line) {
  const t = refs.text;
  const { start, end } = lineRange(t.value, line);
  t.focus();
  t.setSelectionRange(start, end);
  // 긴 줄이 감기더라도 대략적인 높이를 반영해 선택한 원고가 화면 가까이에 오게 해요.
  const style = getComputedStyle(t);
  const lh = parseFloat(style.lineHeight) || 24;
  const averageGlyph = (parseFloat(style.fontSize) || 16) * 0.74;
  const available = t.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
  const cols = Math.max(12, Math.floor(available / averageGlyph));
  const visualRows = t.value.slice(0, start).split('\n').slice(0, -1)
    .reduce((n, row) => n + Math.max(1, Math.ceil(Array.from(row).length / cols)), 0);
  t.scrollTop = Math.max(0, (visualRows - 2) * lh);
}

function jumpToDraft(line) {
  if (state.tab !== 'write') go('write');
  jumpToLine(line);
}

function reviewButton(extraClass = '') {
  return el('button', {
    class: `line-btn w-review-trigger ${extraClass}`.trim(), type: 'button',
    text: '발행 전 점검', 'aria-haspopup': 'dialog',
    onclick: () => {
      reparse();
      openDraftReview({ result: reviewDraft(state.parsed, state.doc.text), onJump: jumpToDraft });
    },
  });
}

function startPanelPreview(location, event) {
  const { original: source, start: selectedStart, end } = selectionRange();
  const { start } = lineRange(source, location.line);
  state.previewAt = { source, start, fromPanel: location };
  state.returnToEdit = { source, start: selectedStart, end, scroll: refs.text.scrollTop, pageScroll: window.scrollY };
  go('preview', event);
}

// ───────── 자동 연출 제안 ─────────
function showSuggestBar(message) {
  refs.suggestBar.replaceChildren(
    el('span', { text: message }),
    el('button', { class: 'btn small primary', type: 'button', text: '제안 보기', onclick: openSuggestions }),
    el('button', { class: 'btn small ghost', type: 'button', text: '닫기', onclick: () => { refs.suggestBar.hidden = true; } }),
  );
  refs.suggestBar.hidden = false;
}

/** 제안 목록: 바뀌기 전 → 후를 보여 주고, 작가가 골라 적용 */
function openSuggestions() {
  refs.suggestBar.hidden = true;
  const list = suggestEffects(state.doc.text, { ignore: ignored });
  if (!list.length) return toast('지금 글에서는 바꿀 만한 곳을 못 찾았어요');
  const apply = (picked, close) => {
    close();
    setText(applySuggestions(state.doc.text, picked), { snap: true });
    toast(`${picked.length}곳에 연출을 넣었어요. 마음에 안 들면 타임머신으로 되돌려요.`);
    if (suggestEffects(state.doc.text, { ignore: ignored }).length) setTimeout(openSuggestions, 0);
  };
  openSheet(`자동 연출 제안 ${list.length}개`, (close) => [
    el('p', { class: 'hint', text: '글의 모양과 단어를 보고 어울리는 연출을 찾았어요. 하나씩 보고 적용하거나 무시하세요. 적용 전 글은 타임머신에 남아요.' }),
    el('button', { class: 'btn primary', type: 'button', text: `전부 적용 (${list.length}개)`, onclick: () => apply(list, close) }),
    el('ul', { class: 'w-suggest-list' }, list.map((s) => el('li', { class: 'w-sg' },
      el('div', { class: 'w-sg-head' },
        el('strong', { text: s.label }),
        el('small', { class: 'hint', text: s.start === s.end ? `${s.start + 1}줄` : `${s.start + 1}~${s.end + 1}줄` })),
      el('p', { class: 'w-sg-why', text: s.reason }),
      el('pre', { class: 'w-sg-before', 'aria-label': '바꾸기 전', text: s.before.join('\n') }),
      el('pre', { class: 'w-sg-after', 'aria-label': '바꾼 뒤', text: s.after.join('\n') }),
      el('div', { class: 'row-tools' },
        el('button', { class: 'btn small primary', type: 'button', text: '적용', onclick: () => apply([s], close) }),
        el('button', { class: 'btn small ghost', type: 'button', text: '무시', onclick: (e) => {
          ignored.add(s.id);
          e.target.closest('li')?.remove();
          refreshWriteInfo();
        } }),
        el('button', { class: 'btn small ghost', type: 'button', text: '원고에서 보기', onclick: () => { close(); jumpToLine(s.start + 1); } })),
    ))),
  ]);
}

// ───────── 오른쪽 칸 (미리보기·정보·발행) ─────────
const sideCtx = {
  get story() { return state.parsed.story; },
  storage,
  get returnTo() { return `write.html?id=${encodeURIComponent(state.id)}`; },
  changed() {
    // 작품 정보 탭에서 고친 값은 state.doc.meta·reader에 그대로 들어 있어요
    changed();
    if (refs.title) refs.title.textContent = state.doc.meta.title || '제목 없음';
  },
  refresh: () => renderSide(),
  go: (tab) => go(tab === 'check' ? 'write' : tab),
};

function renderSide(activation) {
  previewReader?.destroy();
  previewReader = null;
  const side = WIDE.matches ? state.side : state.tab;
  if (!refs.side || side === 'write') return;
  if (side === 'info') refs.side.replaceChildren(infoView(sideCtx));
  else if (side === 'publish') {
    saveNow();
    refs.side.replaceChildren(
      el('div', { class: 'w-publish-check' }, reviewButton('w-publish-review'),
        el('small', { class: 'hint', text: storage.get(studioEditKey(state.id)) === true
          ? '글쓰기 원고만 발행해요. 고급 편집본은 스튜디오에서 발행할 수 있어요.'
          : '로그인하기 전에 먼저 확인할 수 있어요.' })),
      publishView(sideCtx),
    );
  } else refs.side.replaceChildren(previewPane(activation));
}

function previewPane(activation) {
  const story = prepareStory(structuredClone(state.parsed.story));
  const scenes = story.story ? Object.entries(story.story.scenes) : [];
  const pickedAt = state.previewAt?.source === state.doc.text ? state.previewAt : null;
  const from = el('select', { class: 'w-from', 'aria-label': '어디서부터 볼까요' },
    el('option', { value: '', text: '처음부터' }),
    pickedAt ? el('option', { value: 'selected', text: pickedAt.fromPanel?.route ? '고른 갈래부터' : '고른 문장부터' }) : null,
    ...scenes.map(([id, s]) => el('option', { value: id, text: s.title || id })));
  if (pickedAt) from.value = 'selected';
  const screen = el('div', { class: 'w-preview' });
  const contextHint = el('p', { class: 'hint', hidden: true, text: pickedAt?.fromPanel?.route
    ? `「${pickedAt.fromPanel.name}」 갈래를 고른 직후부터 보여요. 그 선택의 결과만 적용하고 이전 기억·선택 조건은 재현하지 않아요.`
    : '선택한 위치부터 시작해요. 앞에서 한 선택과 기억은 재현하지 않아요.' });
  function resetSelectedPreview() {
    from.querySelector('option[value="selected"]')?.remove();
    from.value = '';
    contextHint.hidden = true;
    screen.replaceChildren(el('p', { class: 'hint', text: '원고가 바뀌었어요. 미리볼 위치를 다시 고르거나 시작할 장면을 골라 주세요.' }));
  }
  const savedSettings = storage.get('settings', {});
  let muted = savedSettings.sfxMuted === true;
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = (event) => {
    previewReader?.destroy();
    previewReader = null;
    reparse();
    const { story: ready, errors } = prepareStory(structuredClone(state.parsed.story));
    if (!ready) {
      screen.replaceChildren(el('p', { class: 'form-error', text: `미리볼 수 없어요: ${errors[0]}` }));
      return;
    }
    let game = newGame(ready);
    if (from.value === 'selected') {
      if (pickedAt?.source !== state.doc.text) return resetSelectedPreview();
      if (pickedAt.fromPanel?.route) {
        const selectedRoute = applyPreviewRoute(ready, game, pickedAt.fromPanel);
        if (!selectedRoute) return resetSelectedPreview();
        game = selectedRoute;
      } else {
        const at = previewLocation(state.parsed, pickedAt.source, pickedAt.start);
        if (!at || !applyPreviewLocation(ready, game, at)) return resetSelectedPreview();
      }
    } else if (from.value && ready.scenes[from.value]) game.sceneId = from.value;
    if (game.index > 0) {
      const clock = matchClockBefore(ready.scenes[game.sceneId]?.blocks, game.index, game.vars);
      if (clock) game.matchClock = clock;
    }
    contextHint.hidden = from.value !== 'selected';
    screen.dataset.theme = ready.meta.theme ?? 'default';
    previewReader = createReader({
      story: ready,
      names: resolveNames(ready, {}),
      game,
      settings: previewSettings(savedSettings, reduced(), muted),
      scroller: screen,
      onMenu: () => openSheet('미리보기', (close) => [
        el('button', { class: 'btn primary', type: 'button', text: '↺ 처음부터 다시', onclick: (event) => { close(); from.value = ''; start(event); } }),
      ]),
      onEnding: () => false,
      actions: { collection: () => toast('미리보기는 엔딩 도감에 기록되지 않아요'), restart: start, title: start },
    });
    screen.replaceChildren(previewReader.root);
    screen.scrollTop = 0;
    state.previewStale = false;
    previewReader.begin(event);
  };
  const soundButton = el('button', {
    class: 'btn small ghost', type: 'button',
    disabled: Boolean(savedSettings.reduceMotion) || reduced(),
    text: Boolean(savedSettings.reduceMotion) || reduced() ? '연출 줄이기 켜짐' : muted ? '소리 켜고 다시 보기' : '소리 끄기',
    onclick: (event) => {
      muted = !muted;
      soundButton.textContent = muted ? '소리 켜고 다시 보기' : '소리 끄기';
      start(event);
    },
  });
  const bar = el('div', { class: 'w-preview-bar' },
    from,
    el('button', { class: 'btn small primary', type: 'button', text: '↻ 지금 글로 다시 보기', onclick: start }),
    soundButton,
    state.returnToEdit ? el('button', { class: 'btn small ghost', type: 'button', text: '편집 위치로 돌아가기', onclick: () => go('write') }) : null,
  );
  from.addEventListener('change', start);
  queueMicrotask(() => start(activation));
  return el('div', { class: 'w-preview-wrap' }, bar, contextHint, screen,
    el('p', { class: 'hint', text: '효과 확인용으로 한 단계씩 재생해요. 세이브·엔딩 도감에는 기록되지 않아요.' }));
}

// ───────── 시트들 ─────────
function openDocList() {
  saveNow();
  const docs = myDocs();
  openSheet('내 글', (close) => [
    el('a', { class: 'btn', href: 'write.html?mode=json', text: 'JSON 불러오기' }),
    el('button', { class: 'btn primary', type: 'button', text: '+ 새 글 쓰기 (샘플로 시작)', onclick: () => { close(); newDoc(); } }),
    el('ul', { class: 'w-doclist' }, docs.map((w) => el('li', {},
      el('button', { class: `btn w-doc${w.id === state.id ? ' current' : ''}`, type: 'button', onclick: () => { close(); openDoc(w.id); } },
        el('strong', { text: w.title || '제목 없음' }), el('small', { class: 'hint', text: formatDate(w.updatedAt) })),
    ))),
    el('p', { class: 'hint', text: '글은 이 브라우저에만 저장돼요. 다른 기기에서 이어 쓰려면 발행하거나 고급 연출 모드의 백업을 써 주세요.' }),
    darkToggle(storage.get('settings', {}), ({ dark }) => setDark(storage, dark)),
  ]);
}

function openAdvanced() {
  const id = state.id;
  const saved = saveNow();
  if (!loadWork(storage, id)) saveNow(true);
  if (saved === false || !storage.isPersistent() || !loadWork(storage, id)) {
    toast('원고를 저장하지 못했어요. 이 화면에서 원고를 복사해 보관해 주세요.');
    return;
  }
  const preserved = storage.get(studioEditKey(id)) === true;
  const href = `editor.html?id=${encodeURIComponent(id)}`;
  openSheet('고급 연출 스튜디오', (close) => [
    el('p', { text: '지금 보고 있는 작품을 장면과 블록 단위로 편집할 수 있어요.' }),
    el('p', { class: 'hint', text: preserved
      ? '글쓰기 원고와 고급 편집본을 따로 보관 중이에요. 어느 쪽을 열어도 다른 원고를 자동으로 덮어쓰지 않아요.'
      : '스튜디오에서 편집을 시작하면 고급 편집본과 글쓰기 원고를 구분해 저장해요.' }),
    el('a', { class: 'btn primary', href, text: '이 작품의 스튜디오 열기' }),
    preserved ? confirmButton({
      label: '글쓰기 원고로 고급 편집본 교체', confirmLabel: '이전 편집본을 백업하고 교체',
      className: 'btn ghost', onConfirm: () => {
        if (state.id !== id) return;
        reparse();
        saveNow();
        const result = replaceWork(storage, loadWork(storage, id), state.parsed.story);
        if (!result.story) return toast(result.errors[0] ?? '고급 편집본을 바꾸지 못했어요.');
        storage.remove(studioEditKey(id));
        close();
        toast('고급 편집본을 교체했어요. 스튜디오의 백업·교체에서 이전 편집본을 복구할 수 있어요.');
      },
    }) : null,
  ].filter(Boolean));
}

/** [카톡] 설정 창의 고를 거리 (글에 쓰이는 낱말과 같은 이름) */
const ROOM_CHOICES = [
  ['theme', '말풍선 색', [['', '기본'], ['yellow', '노랑'], ['green', '초록'], ['blue', '파랑'], ['purple', '보라'], ['pink', '분홍'], ['mono', '흑백'], ['dark', '어두운 방']]],
  ['font', '글꼴', [['', '기본'], ['round', '둥근 글꼴'], ['hand', '손글씨']]],
  ['bg', '방 배경', [['', '기본'], ['sky', '하늘'], ['gray', '회색'], ['white', '흰색'], ['dark', '어두운']]],
  ['size', '글씨 크기', [['s', '작게'], ['', '보통'], ['l', '크게']]],
];
const ROOM_SWITCHES = [
  ['read', false, '숫자 1 숨기기', '내 말풍선 옆 1을 아예 안 보여요'],
  ['time', true, '보낸 시간 보이기', '말풍선 옆에 오후 3:12 같은 시간'],
  ['avatar', false, '프로필 사진 숨기기', '이 방에서만 상대 프사를 숨겨요. 캐릭터에 등록한 사진은 남아요.'],
];

/**
 * [카톡] 버튼: 커서가 대화방 안이면 그 방 꾸미기, 아니면 새 대화방
 * 고른 값은 글에 '[카톡: 은우, 초록, 손글씨]' 한 줄로만 들어가요 (작가가 CSS를 쓰는 일은 없음)
 */
function openRoomSheet() {
  const t = refs.text;
  const at = t.selectionStart;
  const found = findRoom(t.value, at);
  const spec = { room: found?.room ?? '', look: { ...(found?.look ?? {}) } };
  const speaker = state.speaker;

  const preview = el('div', { class: 'w-room-preview', 'aria-hidden': 'true' });
  const drawPreview = () => {
    const look = spec.look;
    const other = { name: speaker === '나' ? '은우' : speaker, color: '#4C7BE5' };
    const row = (mine, text, extra) => el('div', { class: `m-row${mine ? ' mine' : ''}`, vars: mine ? undefined : { '--c': other.color } },
      !mine && look.avatar !== false ? avatar(other, avatarForSpeaker(state.doc, other.name)) : null,
      el('div', { class: 'm-col' },
        !mine ? el('span', { class: 'm-name', text: other.name }) : null,
        el('div', { class: 'm-line' }, el('span', { class: 'm-bubble', text }),
          el('span', { class: 'm-meta' }, ...[extra, look.time ? el('span', { class: 'm-time', text: '오후 3:12' }) : null].filter(Boolean)))));
    preview.replaceChildren(el('section', { class: `b-messenger ${lookClasses(look)}`.trim() },
      el('header', { class: 'm-head', text: spec.room || '메신저' }),
      el('div', { class: 'm-list' },
        row(false, '자?', null),
        row(true, '아니 아직', look.read === false ? null : el('span', { class: 'unread', text: '1' }))),
    ));
    line.textContent = messengerHeader(spec);
  };

  const line = el('code', { class: 'w-room-line' });
  const name = el('input', { class: 'w-room-name', type: 'text', maxlength: '30', value: spec.room, placeholder: '예: 은우 / 단톡방 (비우면 메신저)', 'aria-label': '방 이름' });
  name.addEventListener('input', () => { spec.room = name.value; drawPreview(); });

  const groups = ROOM_CHOICES.map(([key, label, options]) => {
    const buttons = options.map(([value, text]) => el('button', {
      class: 'line-chip', type: 'button', text, 'aria-pressed': String((spec.look[key] ?? '') === value),
      onclick: (e) => {
        for (const b of buttons) b.setAttribute('aria-pressed', String(b === e.currentTarget));
        if (value) spec.look[key] = value; else delete spec.look[key];
        drawPreview();
      },
    }));
    return el('div', { class: 'w-room-group', role: 'group', 'aria-label': label }, el('span', { class: 'seg-label', text: label }), el('div', { class: 'w-room-chips' }, buttons));
  });
  const switches = ROOM_SWITCHES.map(([key, on, title, desc]) => {
    const input = el('input', { type: 'checkbox', role: 'switch' });
    input.checked = spec.look[key] === on;
    input.addEventListener('change', () => { if (input.checked) spec.look[key] = on; else delete spec.look[key]; drawPreview(); });
    return el('label', { class: 'toggle' }, el('span', {}, el('strong', { text: title }), el('small', { text: desc })), input);
  });

  openSheet(found ? '이 대화방 꾸미기' : '새 대화방', (close) => [
    preview,
    el('label', { class: 'w-room-field' }, el('span', { class: 'seg-label', text: '방 이름' }), name),
    ...groups,
    ...switches,
    el('p', { class: 'hint', text: '말풍선마다 1이 사라지는 시간은 글에 직접: @나: 자?(3초 뒤 읽음)' }),
    el('p', { class: 'w-room-out' }, el('span', { class: 'hint', text: '글에 들어갈 줄 ' }), line),
    el('button', { class: 'btn primary', type: 'button', text: found ? '이 방에 적용' : `대화방 넣기 (${speaker === '나' ? '나' : speaker} 말풍선)`, onclick: () => {
      close();
      edit((text, s, e) => applyRoom(text, s, e, spec, speaker));
    } }),
  ]);
  drawPreview();
}

const SYNTAX = [
  ['# 장면이름', '새 장면'],
  ['그냥 쓴 줄', '지문 (빈 줄로 문단 나눔)'],
  ['[대화: 은우] 대사 / [대화: 나] 대사', '대화방 없는 대면 대사. 상대는 왼쪽, 나는 오른쪽. 한 줄에 한 사람씩 써요.'],
  ['@은우: 대사 / @나: 대사', '카톡 말풍선 (나는 오른쪽). 붙어 있는 @줄은 한 대화방'],
  ['[카톡] 또는 [메신저]', '새 대화방 (기본 모양). 같은 글에서 방을 여러 개 만들 때'],
  ['[카톡: 은우, 초록, 손글씨, 하늘 배경]', '방 이름 + 꾸미기. 말풍선 색: 노랑·초록·파랑·보라·분홍·흑백·어두운 방 / 글꼴: 고딕·둥근 글꼴·손글씨 / 배경: 하늘·회색·흰·어두운 배경 / 작은·큰 글씨 / 1 숨김 · 시간 보임 · 프로필 숨김. [카톡] 버튼으로 골라도 돼요'],
  ['[동시 발송] @이름: 대사', '바로 위 메시지와 한꺼번에 보여요. 여러 줄을 연속해 묶을 수 있어요.'],
  ['[마지막 읽음]', '같은 방에서 내 메시지 옆 1이 답장에도 남다가 이 줄에서 사라져요. 이 방의 개별 읽음 타이머 대신 적용돼요.'],
  ['@나: 자?(3초 뒤 읽음)', '이 말풍선 옆 1이 3초 뒤 사라짐 (내 말풍선만)'],
  ['[느림] [빠름] [망설임]', '다음 말풍선 속도 / 썼다 지웠다'],
  ['[시스템] 내용 / [경고] 내용', '시스템창 / 붉은 경고창'],
  ['[스포] 내용', '눌러야 보이는 글'],
  ['[타자] 내용', '소리 없이 한 글자씩 보여요'],
  ['[타자: 소리] 내용', '한 글자씩 나타나면서 짧게 토도독 소리가 나요'],
  ['[피] 내용', '붉게 꾹 찍히며 글자 아래로 핏방울이 흘러내려요'],
  ['[창문] 내용', '김 서린 유리창에 손가락으로 쓴 손글씨가 문질러지듯 떠올라요'],
  ['[사진: 기본] img-… | 본문 설명', '사진 넣기에서 고른 파일은 이 기기에서 압축돼요. 기본·조각·흐림·서리·가림 효과를 고를 수 있어요. 발행과 작품 JSON에 사용한 사진이 포함되지만, 원고 글만 복사하면 사진 파일은 따라가지 않아요.'],
  ['[기록비교: 제목]\n  이전사진: img-…\n  이후사진: img-…', '사진 보관함에서 ID를 복사해 이전사진·이후사진에 쓸 수 있어요. 이전·이후 기록과 단서도 함께 써 주세요.'],
  ['[전환: 문틈] / [전환: 눈뜨기] / [전환: 잔상] / [전환: 정적]', '전환 다음 줄에 전환 뒤에 띄울 문장을 쓰세요. [전환: 날짜] 사고 당일 23:40처럼 날짜 전환에는 표시할 말도 적어요.'],
  ['[종이뒷면] 앞 | 뒤 / [눌린글씨] 겉 | 글씨 / [김닦기] 겉 | 내용', '종이 뒤집기·눌린 글씨 읽기·김 닦기. | 앞은 처음부터 보이고, 뒤는 독자의 동작으로 드러나요.'],
  ['[읽음기다림: 3초] 먼저 가.', '읽음 표시를 기다리는 순간에 쓸 수 있어요.'],
  ['[소리: 노크] 똑. 똑. 똑.', '효과음 이름을 골라 빈 줄이나 문장 앞에 써요. 소리를 켠 독자가 탭으로 진행할 때 재생돼요.'],
  ['[소리: 유리 긁기]', '연출 넣기 → 소리에서 미리 듣고 넣을 수 있어요.'],
  ['[배경: 체육관]', '본문 뒤에 아주 연한 장소 배경. 체육관·교실·버스·빗속·카페·밤하늘·복도 / [배경: 기본]이면 원래 종이. 다음 [배경]까지 장면이 바뀌어도 남아요'],
  ['[배경음: 빗소리] / [배경음: 끊기]', '빗소리를 시작하거나 현재 배경음을 끊어요. [배경음: 끊기] @여진: 먼저 가.처럼 쓰면 그 말풍선이 도착할 때 끊어요.'],
  ['[여운] 먼저 가.', '다음 장면으로 넘어가기 전 남겨 둘 한 줄. # 장면 제목 바로 앞에 넣어 보세요.'],
  ['[기록비교: 당일과 오늘]', '다음 줄에 2칸 들여 쓰고 이전: 이름 | 설명, 이후: 이름 | 설명, 단서: 발견한 점을 적어요. 이전사진: / 이후사진:은 선택이에요. 종이·단서 → 두 기록 비교에서 예시를 넣을 수 있어요.'],
  ['[공지: 기본] 내용', '별도 [공지] 버튼에서 기본·푸시·경고·토스트·위젯·시계·재난·퀘스트 연출을 골라 넣을 수 있어요. 기존 [공지]와 [공지: 낡은, 제목] 안내문은 그대로예요.'],
  ['[알림: 카톡] 최종수 | 우산 없냐? | 17:05', '대화방을 열지 않는 카톡 알림. 시간은 생략해도 돼요.'],
  ['[시계: 01:14 | 12월 5일 토요일 | 배터리 3%]', '이야기 속 폰 시계. 시간만 적어도 돼요. 탭해 켜고, 다시 탭하거나 아래로 밀어 닫아요.'],
  ['[암전: 2초] 문장 / [흔들림] 문장', '암전은 완전히 검어진 뒤 유지 시간 0~10초 (시간을 빼면 기존 기본값). 흔들림은 문장이 나오는 순간 시작'],
  ['[크게] 문장 / [작게] 문장', '1.35배 굵게 강조 / 0.85배 작고 흐리게 (속삭임)'],
  ['[글자바뀜: 처음 문장 | 바뀔 문장]', '처음 문장이 2초 뒤(탭하면 바로) 지지직 하며 바뀐 문장으로 고정'],
  ['[안내문: 제목] / [벽보: 제목] / [공지: 제목]', '아래 줄(빈 줄 전까지)이 안내문 카드. 1. 2. 번호 목록, *별표* 글과 「절대」「주의:」 줄은 붉은 잉크. [안내문: 낡은, 제목]은 바랜 종이'],
  ['[기억: 해원을_믿음, 신뢰 +2]', '독자에게 안 보이는 기억 저장. 이름만 쓰면 예(켜짐), = 아니오 / = 3 / +1 / -1 은 숫자. 선택지 아래 2칸 들여 쓰면 그걸 고른 독자만'],
  ['[조건: 해원을_믿음] 글', '그 기억이 있는 독자에게만. 글 없이 쓰면 빈 줄 전까지 모두. AND·OR·NOT(그리고·또는·아님), 신뢰 >= 3 같은 숫자 비교, ( ) 묶기'],
  ['[아니면] 글', '바로 위 [조건]이 안 맞는 독자에게만'],
  ['[잠금장치: 사물함]', '번호 자물쇠 퍼즐. 설명: · 정답: (여러 개 가능) · 힌트: (차례로 하나씩) · 최대시도: 3 · 성공: #장면 · 실패: #장면 · 획득: 아이템 · 가리기: 예 · 모양: 다이얼 (숫자 바퀴를 돌려서 맞춤, 정답은 같은 자리 수 숫자만). 정답은 글자 그대로 저장되지 않아요. 풀면 「사물함_열림」, 틀린 횟수는 「사물함_오답」 기억'],
  ['[침묵: 10초, 해원]', '바로 아래 ? 선택지를 안 고르고 시간이 지나면 침묵. 재촉: 5초 | 글 · 시간초과: #장면 · 기억: … · 버튼: 예(침묵 단추 보이기) · 자동: 아니오(시간 대신 단추만). 침묵횟수·침묵_해원 기억이 1씩 늘어요'],
  ['[침묵했다면] 글', '바로 위 [침묵]에서 아무 말도 안 한 독자에게만'],
  ['[전화: 해원] … [전화종료]', '전화 화면. 바로 아래 번호: · 거절: #장면(또는 불가) · 기억: … · 거절기억: … · 상태: 발신. 그 아래 @해원: 대사, @나: 대사, 그냥 글은 통화 속 지문, ? 선택지는 통화 화면 안 질문. 받으면 「전화_해원_받음」, 거절하면 「전화_해원_거절」 기억'],
  ['[잡음] [끊김] [정적: 3초]', '통화 중 지지직 / 신호가 잠깐 끊김 / 상대가 말을 잇지 못함. [전화종료: 끊김]은 뚝 끊기며 끝'],
  ['[전화: 해원, 이어서]', '다른 장면에서 받기 없이 통화를 이어 감'],
  ['[증거수집: 해원의 사진]', '증거 카드. 설명: · 이미지: (사진 설명) · 분류: 사진/문서/물건/기록/증언 · 위치:. 모으면 「증거_해원의_사진」, 「증거수」가 1 늘어요. 메뉴 → 추리 보드'],
  ['[추리조합: 이름]', '추리 보드에서 증거를 실로 이어야 넘어가요. 필요한증거: A, B · 결론: · 성공: #장면 · 실패: 글 또는 #장면 · 힌트: (두 번 틀리면) · 최대시도: 3. 맞히면 「추리_이름」 기억'],
  ['[타이머: 폭탄해제]', '바로 아래 ? 선택지나 [잠금장치]에 제한 시간. 시간: 30초 / 1분 30초 · 시간초과: #장면 · 완료: #장면 · 경고: 10초(붉게) · 진행: 실시간/일시정지 · 시작: 자동/직접 · 기억: … · 초과기억: …. 「타이머_폭탄해제_성공」/「_초과」 기억. 실시간은 새로고침·탭 전환에도 실제 시간대로 흘러요'],
  ['[글리치] (강도: 약함/보통/강함 · 시간: 2)', '화면 전체가 지지직. [글리치: 강함] 문장 → 그 문장만, *별표* 글자는 천천히 깜빡. 빠른 번쩍임 없음, 연출 줄이기면 멈춤'],
  ['[화면변조] 기존: … / 변경: …', '이미 화면에 나온 문장을 찾아 지지직 하며 바꿈 (없으면 새로 보여 줌)'],
  ['[이름바뀜: 해원 | 너, 3초]', '화면에 나온 이름이 잠깐 다른 이름으로 바뀌었다가 돌아옴'],
  ['[독자호명] 글', '주변이 어두워지고 독자에게 직접 말하는 붉은 글 (빈 줄 전까지 여러 줄)'],
  ['[시스템] (아래 여러 줄)', '이야기 속 시스템창. 실제 휴대폰·OS 알림처럼 보이지 않아요'],
  ['[검열삭제: 이름] 겉 글 | 비밀 글', '검은 매직 줄을 손가락으로 60% 넘게 문질러야 비밀 글이 보여요. 이름을 쓰면 다 지웠을 때 「검열_이름」 기억. 문장 속 [[검열: 비밀]]도 돼요'],
  ['[주파수: 98.5]', '라디오 다이얼. 범위: 88.0 ~ 108.0 · 성공대사: … · 성공: #장면 · 오차: 0.3 · 기억: …. 가까울수록 잡음이 걷히고, 맞춘 채 1초면 성공대사가 손글씨로. 「주파수_98_5」 기억'],
  ['[손전등]', '어둠 속을 손가락 불빛으로 비추기. 단서: … · 금기: … · 금기이동: #장면 · 설명: · 성공: #장면 · 기억: …. 단서를 찾으면 「단서_…」, 금기를 0.8초 비추면 「금기_…」 기억 + 금기이동'],
  ['[조각퍼즐: 찢어진 약도]', '돌아간 종이 4조각을 탭해서 바로 세우기. 내용: … · 성공: #장면 · 기억: …. 맞추면 「퍼즐_찢어진_약도」 기억'],
  ['[사진첩: 제목] (아래 여러 줄)', '표지를 펼치고 한 장씩 넘기는 앨범. 사진: img-… | 메모 / 사진: 사진 없이 장면 글 / 마지막: 빈 장의 글 (최대 8장, 빈 줄까지)'],
  ['[젖은 시야] 글 / [젖은 시야: 3] 글', '눈물로 화면 가장자리가 뿌옇게 번져요. 독자가 화면을 탭할 때마다 눈을 깜빡여 조금씩 걷히고, 숫자만큼 깜빡이면 넘어가요 (기본 2번)'],
  ['[과호흡] 글 / [과호흡: 강함] 글', '가장자리가 어두워지고 숨이 점점 가빠짐 (*별표* 낱말만 미세하게 떨림). 독자가 [길게 눌러 숨 고르기]를 1.5초 해야 넘어가요'],
  ['{지금시각} {요일} {읽은시간} {엔딩수} {$변수}', '읽는 사람의 지금 시각·요일, 이 작품을 연 뒤 지난 시간, 본 엔딩 수, 기억(변수) 값'],
  ['? 선택지  (다음 줄 2칸 들여쓰기 = 반응)', '선택지'],
  ['? 선택지 -> #장면', '그 장면으로 이동'],
  ['[선택했다면: 선택지 문장] 글', '그걸 고른 독자에게만'],
  ['[접힌쪽지: 오른쪽] 겉면 제목 | 안쪽 내용', '그 방향으로 끌어야 펼쳐지는 쪽지 (위·아래·왼쪽·오른쪽)'],
  ['[구겨진종이] 편지 내용', '탭·문지르기로 펴는 종이'],
  ['[비밀잉크: uv] 겉글 | 비밀 글', 'UV 빛(uv)이나 시약으로 비춰야 보이는 글. 오래 본 독자는 기억의 조각'],
  ['[봤다면: 비밀 글] 글', '비밀 잉크를 본 독자에게만'],
  ['[익명게시판] / [학교게시판] / [커뮤게시판] / [팬게시판]', '게시판 화면. 아래 2칸 들여쓴 줄: 제목: · 본문: · 공감: · 익명1: 댓글 · ㄴ글쓴이: 대댓글. [새로고침] 아래 댓글은 독자가 새로고침을 누르면 올라와요 ([새로고침: 자동 5초]는 저절로)'],
  ['[댓글 쓰기] / [댓글 등록 후: 2초]', '게시판 안에 들여써요. 독자가 직접 쓰고, 등록 뒤 새 댓글이 올라와요. 익명1 #1: 내용 → ㄴ [1] 익명2: 답글. ㄴ [내댓글]은 독자가 쓴 댓글에 붙어요.'],
  ['[포스트잇: 이름]', '코르크판 포스트잇. 노랑: · 분홍: · 하늘: · 연두: · 보라: 메모 (색 없이 쓰면 노랑, [포스트잇: 분홍]이면 분홍). 한 장이면 크게 한 장'],
  ['노랑(글꼴=문예 명조, 잉크=연필, 기울기=왼쪽, 표지=2004년): 메모', '포스트잇 안에서 메모 한 장의 모양만 바꿔요. 정렬=왼쪽/가운데/오른쪽도 쓸 수 있어요.'],
  ['[중고거래: 앱 이름]', '중고거래 채팅. 물건: 이름 | 가격 | 동네 · 상태: 판매중/예약중/거래완료 · @은우: 대화 · 약속: 시간·장소'],
  ['[DM: 계정]', 'DM 화면. @은우: 대화 · [사진: 설명] · 하트 · 읽음'],
  ['[스토리: 계정 · 2시간]', '화면 전체 스토리. 사진: · 배경: 비/밤/노을/바다/눈/카페/꽃 · 음악: · 위치: · 글: · 태그: 나 · [다음 장] · 투표: 질문 | 보기1 | 보기2 (투표는 선택지처럼 [선택했다면: 보기1])'],
  ['[배달: 앱 이름]', '배달 현황. 가게: · 메뉴: 이름 | 개수 | 가격 · 배달팁: · 요청: · 라이더: · 도착: (독자가 새로고침을 누르면 단계가 넘어가요)'],
  ['[타임아웃] / [시합 종료]', '서로 다른 휘슬과 경기 안내를 띄워요. 뒤에 보여 줄 글을 붙일 수 있어요.'],
  ['[유튜브노래: URL | 시작초 | 끝초 | 곡제목]', '이어폰 나눠 끼기 카드에서 독자가 누르면 재생해요.'],
  ['[테이핑: 검지] 끝난 뒤 보여 줄 문장', '손이 올라오면 탭으로 감아요. 손목·검지·중지·약지·새끼손가락을 고를 수 있어요.'],
  ['[리시브: 1800] 안내', '원이 겹칠 때 눌러요. 아래에 완벽:, 좋음:, 놓침: 반응과 이동·기억을 적을 수 있어요.'],
  ['[하이파이브: 상대 이름] 안내', '손바닥을 위로 쓸어 올려요. 아래에 대사:, 기억:을 붙일 수 있어요.'],
  ['[응원게이지: 6 | 15] 안내', '초와 목표 탭 수를 적어요. 빠르게 눌러 응원을 채우고, 성공·실패 반응을 나눠요.'],
  ['[눈맞춤: 3] 안내', '3초 홀드가 성공, 그 전에 놓으면 실패예요. 아래에 성공:, 실패:, 성공이동:, 실패이동: 등을 들여 쓸 수 있어요.'],
  ['[창문그림: 반쪽 하트] 안내', '버스 창문 오른쪽에 선을 이어 그려요. 성공:, 성공기억:을 붙일 수 있어요.'],
  ['[작전타임: 15 | 순서]', '순서 또는 움직임. 아래에 아이템: 수건 | 물병 | 얼음팩. 시간이 지나도 호감도는 깎이지 않아요.'],
  ['[공잡기: 2200] 안내', '2200밀리초 동안 다가오는 공을 탭해요. 아래에 성공:, 실패:, 성공이동:, 실패이동:을 붙일 수 있어요.'],
  ['[MVP수첩: 기록지 제목]', '아래에 기록:, 질문:, 후보: 이름을 들여 써요. 후보마다 -> #장면이나 다음 줄에 후보 기억:을 붙일 수 있어요.'],
  ['[매니저 노트: 연습 일지] 첫 장 | 둘째 장', '노트 장을 | 로 나눠 쓰면 독자가 직접 넘겨요. 최대 8장.'],
  ['[일지: 연습 노트 | 4월 12일]\n오늘 쓸 내용 (빈 줄 전까지)', '독자가 탭하면 연필 소리와 함께 손글씨로 써져요. 같은 이름의 일지를 다음에 또 쓰면, 지난 장을 넘긴 뒤 새 장을 써요. 세 번째 칸에 「위」를 쓰면 위로 넘겨요. 내용 아래 「낙서: 흘림 | 글」을 쓰면 넘기기 전 지난 장에 다른 글씨체 낙서가 보여요 (흘림·동글·꾹꾹·빨간펜). 「눈물: 2」는 쓰는 도중 눈물이 떨어져 글씨가 번지고, ~~지운 말~~은 쓰고 나서 줄이 그어져요.'],
  ['[점수판: 우리 팀 | 상대 팀] 24:24 -> 25', '우리 팀 숫자를 탭하면 1점씩 올라가고, 목표 점수에서 자동 진행해요.'],
  ['[점수판: 우리 팀 | 상대 팀] 23:23 | 24:23', '팀 이름과 점수를 순서대로 적으면 점수판을 직접 넘겨요. 최대 8장.'],
  ['[엔딩: 제목]', '엔딩'],
  ['// 메모', '작가만 보는 메모'],
  ['ㅇㅇ는 / {이름:는}', '독자 이름 + 조사 자동'],
];
function openSyntaxHelp() {
  openSheet('문법 사전', () => [
    el('dl', { class: 'w-syntax' }, SYNTAX.flatMap(([code, desc]) => [el('dt', {}, el('code', { text: code })), el('dd', { text: desc })])),
  ]);
}

// ───────── 시작 ─────────
function showWritingEntry(missing = false, importOpen = false) {
  const recent = recentWriting(storage.get('write:last'), myDocs(), (id) => Boolean(loadDoc(id)));
  app.replaceChildren(authorEntryView({
    recent,
    missing,
    importOpen,
    onNew: () => newDoc(''),
    onExample: () => newDoc(),
    onContinue: (id) => { if (!openDoc(id)) showWritingEntry(true); },
    onImport: (source) => importWriterJSON(storage, source),
    onImported: (id) => { location.assign(`editor.html?id=${encodeURIComponent(id)}`); },
  }));
  window.scrollTo(0, 0);
}

const entry = writingEntryRoute(location.search);
if (!(entry.id && openDoc(entry.id))) showWritingEntry(entry.missing || Boolean(entry.id), entry.importOpen);
