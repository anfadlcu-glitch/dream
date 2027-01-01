import { insertStructuredSource, structuredDraft, structuredReport, writerDraft } from './structured-draft.js?v=stg20';
import { savedBlockSheet, savedWriterPane } from './structured-pane.js?v=stg20';
import { charactersView } from '../views/characters.js?v=stg20';
import { endingsView } from '../views/endings.js?v=stg20';
import { variablesView } from '../views/variables.js?v=stg20';
import { checkView } from '../views/check.js?v=stg20';
import { writeStoryVnSource } from '../../engine/story-vn.js?v=2';
import { mountStoryVnEditor } from './story-vn-editor.js?v=2';
import { storyVnImageOptions } from './story-vn-images.js?v=1';
import { mountDocumentSheetEditor } from '../document-sheet-editor.js?v=font1';
import { writeDocumentSheetSource } from '../../engine/document-sheet.js?v=font1';
import { mountDiscordVoiceEditor } from '../views/discord-voice.js?v=ppr1';
import { writeDiscordVoiceSource } from '../../engine/discord-voice.js?v=cv2';
import { editPhonePopup } from './phone-arrivals-editor.js?v=handoff1';
import { openTicketComposer } from './ticket-editor.js?v=fxs3';
import { previewDragControl } from './preview-scroll.js?v=2';
import { draftFromPlain, plainEpisodes } from '../../engine/plain-prose.js?v=proseserial1';
import { proseArticle } from '../../reader/plain-prose.js?v=proseserial1';
import { openBoxPicker } from './box-picker.js?v=1';
import { writeBoxSource } from '../../engine/narration-box.js?v=2';
import { paintNarrationBox } from '../../reader/narration-box.js?v=2';
/**
 * 텍스트 에디터 (write.html) — 기본 에디터
 *
 *   휴대폰: 한 번에 한 화면, 상단 버튼과 더보기에서 이동
 *   데스크톱(넓은 화면): 왼쪽 쓰기 / 오른쪽 미리보기·정보·발행
 *
 * 저장 (이 브라우저에만, 저장소는 try/catch + 메모리 대체):
 *   write:doc:<id>    { text, meta, reader, assets }   글·작품 정보·이 원고의 사진
 *   write:snaps:<id>  타임머신 최근 5개
 *   write:last        마지막으로 연 글
 *   + 고급 연출 모드·발행이 쓰는 작품 데이터(editor:work:<id>)도 함께 저장
 */
import { createStorage } from '../../engine/storage.js';
import { prepareStory } from '../../engine/story.js?v=stg20';
import { tapScoreBefore } from '../../engine/tapscore.js';
import { matchClockBefore } from '../../engine/matchclock.js';
import { newGame } from '../../engine/player.js?v=stg20';
import { resolveNames } from '../../engine/names.js';
import { formatStats } from '../../engine/summary.js?v=sheet1';
import { createReader } from '../../reader/renderer.js?v=stg20';
import { previewSettings } from '../preview-effects.js?v=sw1';
import { el, confirmButton, avatar } from '../../reader/dom.js?v=chatprofile1';
import { applyPaint } from '../../reader/block-paint.js?v=ppr1';
import { lookClasses } from '../../reader/blocks/messenger.js?v=stg20';
import { openSheet } from '../../reader/screens.js';
import { openWriterBackup } from './writer-backup.js';
import { toast, formatDate } from '../ui.js';
import { SAMPLE_TEXT, messengerHeader } from '../parser.js?v=stg20';
import { replaceDreamName } from '../dream.js';
import { randomWorkId } from '../model.js?v=stg20';
import { saveWork, listWorks, loadWork } from '../works.js?v=stg20';
import { studioEditKey } from '../studio.js?v=stg20';
import { infoView } from '../views/info.js?v=stg20';
import { addBackdrop, backdropsView, pickBackdrop } from '../views/backdrops.js?v=4';
import { openBackdropSheet } from '../views/stage-image.js?v=8';
import { backdropSource, hasBackdrop } from '../backdrops.js?v=4';
import { usedImageIds } from '../../engine/image-assets.js?v=stg20';
import { draftReadingStory } from '../../engine/series.js?v=proseserial1';
import { publishView } from '../views/publish.js?v=plaincomment1';
import * as publicationApi from '../../platform/api.js?v=st1';
import { publicationLink, openOwnedPublicationDraft, isArchivedPublicationDraft } from '../publication-management.js?v=stg20';
import { suggestEffects, applySuggestions } from './suggest.js';
import { darkToggle } from '../../reader/screens.js';
import { setDark } from '../../reader/mode.js';
import { chatLineControls, toggleChatTogether, insertChatReadMarker, buildStory, applyTool, insertAtLineStart, insertScreenTemplate, conditionOptions, pushSnapshot, findRoom, applyRoom, SNAPSHOT_EVERY_MS } from './doc.js?v=stg20';
import { openEffectLibrary, wrapCutLine, wrapScreenLine, wrapSfxWordLine, wrapEffectLine } from './effect-library.js?v=stg20';
import { fxOptionsTail } from '../../engine/effect-options.js?v=fxs3';
import { blackoutTag as blackoutTagFor } from '../../engine/blackout.js?v=fxs3';
import { insertSound } from './sound-edit.js?v=repeat1';
import { writerPreviewDestination } from './preview-return.js?v=stg20';
import { applyPreviewBlock, applyPreviewLocation, applyPreviewRoute, previewLocation } from './preview-start.js?v=stg20';
import { lineRange, reviewDraft } from './draft-review.js?v=stg20';
import { openDraftReview, openSceneDirection } from './draft-panels.js?v=stg20';
import { encodeWriterImage, imageIsUsed, loadImageAssets } from './image-assets.js?v=album1';
import { avatarForSpeaker, loadAvatarRefs, replaceWriterAvatar, speakerAtCursor, messengerAvatarNames } from './avatar-settings.js?v=chatavatar1';
import { nextStage } from '../../engine/stage.js?v=8';
import { openImageLibrary } from './image-library.js?v=stg20';
import { authorEntryView, importWriterJSON, recentWriting, writingEntryRoute } from './author-entry.js?v=stg20';
import { editableStyleLines, openStylePicker, openTextStyles, selectedInlineText, styleInlineSelection, styleNewLines, styleSelectedLines } from './text-styles.js?v=box1';
import { appendSimpleBranch, simpleLineAction } from './simple-tools.js?v=stg20';

import { boardUnits, changeBoardOrder, removeBoardUnit, changeBoardSource, changeBoardBox, insertBoardBlock, bubbleFields, updateBubble } from './block-board.js?v=stg20';
import { drawBoard } from './block-board-view.js?v=stg20';
import { visualBlockTitle, openVisualAfterInsert } from './visual-blocks.js?v=stg20';
import { commerceVisualFields } from './commerce-visual.js?v=stg20';
import { alertVisualFields } from './alert-visual.js?v=stg20';
import { depositVisualFields } from './deposit-visual.js?v=alv1';
import { liveVisualFields } from './live-visual.js?v=ppr1';
import { boardVisualFields } from './board-visual.js?v=stg20';
import { kakaoVisualFields } from './kakao-visual.js?v=stg20';
import { guildVisualFields } from './guild-visual.js?v=ppr1';
import { dmVisualFields } from './dm-visual.js?v=ppr1';
import { paperboardVisualFields } from './paperboard-visual.js?v=ppr1';
import { passportVisualFields } from './passport-visual.js?v=pve1';
import { xVisualFields } from './x-visual.js?v=ppr1';
import { questVisualFields } from './quest-visual.js?v=stg20';
import { sfxWordVisualFields } from './sfx-word-visual.js?v=sw1';
import { fxVisualFields } from './fx-visual.js?v=pnt1';
import { disasterVisualFields, cutVisualFields } from './cinema-visual.js?v=stg20';
import { callVisualFields } from './call-visual.js?v=ppr1';
import { choiceVisualFields } from './choice-visual.js?v=chv4';
import { inkVisualFields } from './ink-visual.js?v=ink1';
import { wireVisualFields } from './wire-visual.js?v=stg20';
import { deviceVisualFields } from './device-visual.js?v=ppr1';
import { systemVisualFields } from './system-visual.js?v=ppr1';
import { addChatMinutes, chatMinuteStepper } from './chat-time.js?v=1';

import { authorStyleChoices } from '../../engine/text-style-presets.js?v=authorstyle1';
import { formatClass } from '../../reader/dom.js?v=authorstyle1';

const app = document.getElementById('app');
const storage = createStorage();
const docKey = (id) => `write:doc:${id}`;
const snapKey = (id) => `write:snaps:${id}`;

const WIDE = window.matchMedia('(min-width: 960px)');

const state = {
  id: '',
  /** @type {{ text: string, meta: any, reader: any, avatarRefs?: Record<string, string>, assets: Record<string, {data: string, alt: string}> }} */
  doc: { text: '', meta: {}, reader: null, assets: {} },
  parsed: null,
  tab: 'write',
  raw: false,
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
const validEpisode = ep => ep && typeof ep.id === 'string' && /^[a-zA-Z0-9_-]{1,60}$/.test(ep.id) && typeof ep.title === 'string';

function loadDoc(id) {
  const raw = storage.get(docKey(id));
  if (!raw || typeof raw.text !== 'string') return null;
  return {
    text: raw.text,
    plain: raw.plain === true,
    plainFirst: validEpisode(raw.plainFirst) ? raw.plainFirst : undefined,
    plainMore: Array.isArray(raw.plainMore) ? raw.plainMore.filter(ep => validEpisode(ep) && typeof ep.text === 'string') : [],
    autoTitle: typeof raw.autoTitle === 'string' ? raw.autoTitle : undefined,
    meta: raw.meta && typeof raw.meta === 'object' ? raw.meta : {},
    reader: raw.reader && typeof raw.reader === 'object' ? raw.reader : null,
    assets: loadImageAssets(raw.assets),
    avatarRefs: loadAvatarRefs(raw.avatarRefs),
  };
}
function myDocs() {
  return listWorks(storage).filter((w) => storage.get(docKey(w.id)) || loadWork(storage, w.id))
    .map(w => isArchivedPublicationDraft(storage, w.id) ? { ...w, title: `${w.title || '제목 없음'} (이전 원고 보관)` } : w);
}
function openDoc(id) {
  saveNow();
  const raw = loadDoc(id);
  const saved = loadWork(storage, id);
  const prefersBlocks = storage.get(studioEditKey(id)) === true;
  const doc = writerDraft(raw, saved, prefersBlocks);
  if (!doc) return false;
  state.id = id;
  boardFocus = null; pendingBoard = null; liveInline = null;
  state.doc = doc;
  state.savedScene = doc.structured?.start ?? null;
  if (doc.plain) { state.tab = 'write'; state.side = 'preview'; }
  state.previewAt = state.returnToEdit = null;
  state.moreEffects = false;
  state.raw = false;
  state.lastSnapAt = Date.now();
  state.previewStale = true;
  storage.set('write:last', id);
  const url = new URL(location.href);
  url.searchParams.set('id', id);
  url.searchParams.delete('entry');
  url.searchParams.delete('mode');
  history.replaceState(null, '', url);
  reparse();
  if (!doc.structured) snapshot(); // 원문 원고만 타임머신에 남겨요.
  render();
  return true;
}
// When entering a linked local draft from a bookmark, recent draft or local
// list, verify the server revision before painting it. Archived copies remain
// accessible for recovering unpublished sentences, but cannot republish over it.
let openingDraft = false;
async function openLatestDoc(id) {
  if (openingDraft) return true;
  const link = publicationLink(storage, id);
  if (!link.remoteId || link.archived) {
    const opened = openDoc(id);
    if (opened && link.archived) toast('이전 원고 보관본이에요. 최신 발행본은 작품 상세의 수정 버튼에서 열 수 있어요.');
    return opened;
  }
  openingDraft = true;
  saveNow();
  const prior = state.id;
  let synced = false, verified = false;
  try {
    const me = await publicationApi.getMe();
    if (me.user) {
      const href = await openOwnedPublicationDraft(publicationApi, storage, link.remoteId, me.user.id);
      const target = new URL(href, location.href);
      id = target.searchParams.get('id');
      synced = target.searchParams.has('synced');
      verified = true;
    }
  } catch { /* Offline drafts are still readable; publishing stays revision-guarded. */ }
  finally { openingDraft = false; }
  if (state.id !== prior) return true;
  const opened = openDoc(id);
  if (opened && synced) toast('최신 발행 원고를 열었어요. 이전 원고는 내 글 목록에 보관했어요.');
  else if (opened && !verified) toast('최신 발행본을 확인하지 못했어요. 현재 기기의 원고를 열었어요.');
  return opened;
}

function newDoc(text = SAMPLE_TEXT, plain = false) {
  const id = randomWorkId();
  storage.set(docKey(id), { text, plain, meta: {}, reader: null, assets: {} });
  openDoc(id);
  saveNow(true);
  if (plain) refs.text?.focus({ preventScroll: true });
}

function reparse() {
  state.parsed = state.doc.structured ? structuredReport(state.doc.structured) : buildStory(state.doc, state.id);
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
  if (state.doc.structured) {
    const ok = saveWork(storage, state.doc.structured) && storage.isPersistent();
    setStatus(ok ? '저장됨 ✓' : '⚠ 임시 저장 (백업 필요)');
    return ok;
  }
  const ok = storage.set(docKey(state.id), state.doc);
  const copyOk = saveWork(storage, state.parsed.story);
  if (Date.now() - state.lastSnapAt > SNAPSHOT_EVERY_MS) snapshot();
  const persistent = ok && storage.isPersistent();
  setStatus(!persistent ? '⚠ 임시 저장 (이 창을 닫으면 사라질 수 있어요)' : copyOk ? '저장됨 ✓' : '원고 저장됨 · 작품 JSON 사본은 임시 저장');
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
  if (refs.status) {
    refs.status.textContent = text;
    refs.status.title = text;
  }
}

const serialWriting = () => state.doc.plain && ['ongoing', 'complete'].includes(state.doc.meta.installmentMode);

function episodeJump(index) {
  if (state.tab !== 'write') go('write');
  const field = document.querySelectorAll('.w-plain-write textarea')[index];
  field?.scrollIntoView({ block: 'center' });
  field?.focus({ preventScroll: true });
}

function headerStructure() {
  if (state.doc.structured) return openSheet('작품 구조', close =>
    Object.entries(state.doc.structured.scenes).map(([id, scene], index) =>
      el('button', { class:'btn', type:'button', text: scene.title || `장면 ${index+1}`,
        onclick: () => { close(); state.returnToEdit = null; state.savedScene = id; go('write'); } })));
  if (!state.doc.plain) return openStructure();
  openSheet('작품 구조', (close) => (plainEpisodes(state.parsed.story) ?? []).map((ep, index) =>
    el('button', { class: 'btn', type: 'button', text: serialWriting()
      ? `${ep.no}화${ep.title ? ` · ${ep.title}` : ''}` : '본문', onclick: () => { close(); episodeJump(index); } })));
}

function render(activation) {
  document.body.dataset.theme = 'default';
  refs.title = el('span', { class: 'w-title', text: state.doc.meta.title || '제목 없음' });
  const status = storage.isPersistent() ? '저장됨 ✓' : '⚠ 임시 저장 (이 창을 닫으면 사라질 수 있어요)';
  refs.status = el('span', { class: 'w-save-status', 'aria-live': 'polite', title: status, text: status });
  const backToWrite = state.tab !== 'write';
  const back = el('a', { class: 'w-header-back', href: './', 'aria-label': backToWrite ? '원고 편집으로 돌아가기' : '사이트 첫 화면으로',
    text: '‹', onclick: (event) => {
      if (!backToWrite || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      state.side = 'preview';
      go('write');
    } });
  const work = el('button', { class: 'w-titles', type: 'button', 'aria-label': '내 글 목록 열기', onclick: openDocList },
    refs.title, el('span', { class: 'w-title-caret', 'aria-hidden': 'true', text: '▾' }));
  const trigger = el('button', { class: 'w-header-more', type: 'button', 'aria-label': '더보기', 'aria-expanded': 'false', 'aria-controls': 'writer-header-menu', text: '⋮' });
  const menu = el('div', { class: 'w-header-menu', id: 'writer-header-menu', role: 'group', 'aria-label': '더보기 기능', hidden: true });
  const showMenu = (open, focus = false) => {
    menu.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    if (focus) (open ? menu.querySelector('button') : trigger)?.focus({ preventScroll: true });
  };
  trigger.addEventListener('click', () => showMenu(menu.hidden, true));
  const item = (text, onclick) => el('button', { type: 'button', text, onclick: () => { showMenu(false, true); onclick(); } });
  menu.append(
    item('작품 정보 수정', () => go('info')),
    item('구조 보기 (전체 목차)', headerStructure),
    ...(state.doc.structured ? [
      item('인물 설정', () => openSavedSettings('인물 설정', charactersView)),
      item('변수·기억', () => openSavedSettings('변수·기억', variablesView)),
      item('엔딩 관리', () => openSavedSettings('엔딩 관리', endingsView)),
      ...(loadDoc(state.id) ? [item('보관한 원문을 사본으로 열기', openRetainedSource)] : []),
    ] : []),
    item('지금 저장하기', () => { if (saveNow(true)) toast('이 브라우저에 원고를 저장했어요.'); }),
    el('a', { href: 'write.html?mode=json', text: 'JSON 불러오기', onclick: (event) => {
      const saved = saveNow();
      if (saved === false || !storage.isPersistent()) {
        event.preventDefault();
        toast('현재 원고를 이 브라우저에 저장하지 못했어요. 먼저 JSON 백업으로 보관해 주세요.');
      }
      showMenu(false, true);
    } }),
    item('JSON 백업(내보내기)', () => { reparse(); openWriterBackup(state.parsed.story, state.parsed.issues?.length > 0); }),
  );
  const tools = el('div', { class: 'w-header-right' },
    state.doc.plain ? null : el('button', { class: 'w-header-preview', type: 'button', 'aria-current': state.tab === 'backdrop' ? 'page' : null,
      text: '배경', onclick: () => go('backdrop') }),
    el('button', { class: 'w-header-preview', type: 'button', 'aria-current': state.tab === 'preview' ? 'page' : null,
      text: '미리보기', onclick: (event) => {
        state.previewAt = null;
        if (state.tab !== 'preview') state.returnToEdit = state.doc.plain ? null : capturePreviewReturn();
        go('preview', event);
      } }),
    el('button', { class: 'w-header-publish', type: 'button', 'aria-current': state.tab === 'publish' ? 'page' : null,
      text: '발행', onclick: () => go('publish') }),
    el('div', { class: 'w-header-overflow' }, trigger, menu));
  function outside(event) {
    if (!menu.hidden && event.target instanceof Element && !event.target.closest('.w-header-overflow')) showMenu(false);
  }
  app.onclick = outside;
  app.onkeydown = (event) => {
    if (event.key === 'Escape' && !menu.hidden) { event.stopPropagation(); showMenu(false, true); }
  };
  const top = el('header', { class: 'w-top' }, el('div', { class: 'w-header-left' }, back, work, refs.status), tools);
  const sub = serialWriting() ? el('div', { class: 'w-header-sub' },
    el('select', { 'aria-label': '편집할 회차', onchange: (event) => episodeJump(event.target.selectedIndex) },
      (plainEpisodes(state.parsed.story) ?? []).map((ep) => el('option', { value: ep.id, text: `${ep.no}화` }))),
    el('button', { type: 'button', text: '구조 보기', onclick: headerStructure })) : null;
  refs.side = el('section', { class: 'w-pane w-side' });
  const body = el('div', { class: 'w-body', 'data-tab': state.tab }, writePane(), refs.side);
  app.replaceChildren(el('div', { class: 'editor write' }, el('div', { class: 'w-head' }, top, sub), body));
  renderSide(activation);
}

function capturePreviewReturn(options = {}) {
  if (state.doc.structured) return { id: state.id, structured: state.doc.structured,
    location: { sceneId: state.savedScene || state.doc.structured.start, index: 0 }, ...options };
  const text = refs.text;
  if (!text?.isConnected) return null;
  return { id: state.id, source: text.value, start: text.selectionStart, end: text.selectionEnd,
    scroll: text.scrollTop, pageScroll: window.scrollY, ...options };
}

function resolvePreviewReturn(saved) {
  if (!saved || saved.id !== state.id) return null;
  if (state.doc.structured ? saved.structured !== state.doc.structured : saved.source !== state.doc.text) return null;
  return writerPreviewDestination(state.parsed, saved.source ?? '', saved.location, Boolean(saved.structured));
}

function revealPreviewReturn(saved, position) {
  if (!saved || saved.id !== state.id || state.tab !== 'write') return;
  if (!saved.structured && refs.text?.value === saved.source) {
    refs.text.setSelectionRange(position?.start ?? saved.start, position?.start ?? saved.end);
    if (!position) refs.text.scrollTop = saved.scroll;
    else if (state.raw) scrollRawToOffset(refs.text, position.start);
  }
  const row = position && (saved.structured
    ? app.querySelector(`.w-saved-pane [data-saved-index="${position.index}"]`)
    : !state.raw && refs.board?.querySelector(`[data-from="${position.start}"]`));
  if (row) {
    row.classList.add('is-picked');
    row.setAttribute('tabindex', '-1'); // restoring the location should not open mobile keyboards
    row.focus({ preventScroll: true });
    row.scrollIntoView({ block: 'center', inline: 'nearest' });
  } else if (!saved.structured && !state.raw && Number.isFinite(saved.pageScroll)) window.scrollTo(0, saved.pageScroll);
}

function go(id, activation) {
  saveNow();
  if (id !== 'write') state.side = id;
  const saved = id === 'write' ? state.returnToEdit : null;
  const position = resolvePreviewReturn(saved);
  if (saved) state.returnToEdit = null;
  if (position && saved.structured) state.savedScene = position.sceneId;
  else if (position) boardFocus = position.start;
  state.tab = id;
  render(activation);
  if (saved) requestAnimationFrame(() => revealPreviewReturn(saved, position));
}
WIDE.addEventListener('change', () => state.id && render());

function openSavedSettings(title, view) {
  openSheet(title, close => {
    const region = el('div');
    const draw = ({ focus } = {}) => {
      region.replaceChildren(view({ ...sideCtx, get assets() { return sideCtx.assets; }, set assets(next) { sideCtx.assets = next; }, story:state.doc.structured, refresh:draw, go:(_tab, sceneId) => { close(); if(sceneId) state.savedScene=sceneId; go('write'); } }));
      if (focus) region.querySelector(focus)?.focus();
    };
    draw();
    return [region, el('button',{class:'btn primary',type:'button',text:'닫기',onclick:close})];
  });
}

function openRetainedSource() {
  const source = loadDoc(state.id);
  if (!source) return;
  const id = randomWorkId();
  source.meta = { ...source.meta, id, title:`${source.meta.title || '제목 없음'} (원문 사본)` };
  if (!storage.set(docKey(id), source)) return toast('원문 사본을 저장할 공간이 부족해요.');
  openDoc(id);
  saveNow(true);
  toast('공개 작품과 별개인 원문 사본을 열었어요.');
}

const BACKDROP_RESET = [{ value: { reset: true }, label: '처음 배경으로' }];
const BACKDROP_DONE = () => (state.doc.meta.stage ? '배경을 넣었어요.' : '배경을 넣었어요. 「배경」 탭에서 한 화면을 켜면 보여요.');
function structuredWritePane() {
  const story = state.doc.structured;
  const sceneId = story.scenes[state.savedScene] ? state.savedScene : story.start;
  state.savedScene = sceneId;
  const ctx = {
    story, changed:sideCtx.changed,
    refresh() { reparse(); render(); },
    apply(next) { state.doc = structuredDraft(next); reparse(); sideCtx.changed(); render(); },
  };
  const preview = (index, event, blockOnly = true) => {
    state.previewAt = { source:state.doc.text, fromPanel:{ sceneId, index, blockOnly:true, wholeScene:!blockOnly } };
    state.returnToEdit = capturePreviewReturn({ location: { sceneId, index } });
    go('preview', event);
  };
  const detail = index => savedBlockSheet(ctx, sceneId, index, preview);
  const library = (after = null) => {
    const recent = storage.get('write:recent-effects', []);
    openEffectLibrary({
      hasLine:false, picked:false, targetLine: after == null ? '현재 장면 끝' : `${after}번 블록 다음`, recent, assets:story.assets,
      onPreview:showLibraryPreview,
      onUse(item, mode, lines, value) {
        const spot = () => {
          const blocks = story.scenes[sceneId].blocks;
          let at = after ?? (blocks.length - Number(['goto','ending'].includes(blocks.at(-1)?.type)));
          while (blocks[at]?.withPrevious) at++;
          return at;
        };
        if (mode === 'backdrop') return openBackdropSheet(sideCtx, { extra: BACKDROP_RESET, onPick(picked) {
          story.scenes[sceneId].blocks.splice(spot(), 0, { type:'stage', ...picked });
          ctx.changed(); ctx.refresh(); toast(BACKDROP_DONE());
        } });
        const source = mode === 'sound' ? `[소리: ${item.label}${[2,3].includes(value) ? ` | ${value}회` : ''}]`
          : mode === 'blackout' ? blackoutTagFor(value?.hold, value?.color)
          : mode === 'room' ? '[카톡]\n@나: 대화를 시작해요.'
          : mode === 'cut' ? `[전환: ${item.cut}]`
          : lines?.join('\n') || item.forms?.[0]?.lines?.join('\n');
        if (!source) return toast('이 연출은 기존 블록의 상세 설정에서 넣어 주세요.');
        const result = insertStructuredSource(story, sceneId, spot(), source);
        if (result.error) return toast(result.error);
        storage.set('write:recent-effects', [item.id, ...recent.filter(id => id!==item.id)].slice(0,5));
        ctx.changed(); ctx.refresh(); detail(result.index);
      },
    });
  };
  return savedWriterPane(ctx,{ sceneId, pickScene(id) { state.savedScene=id; render(); }, preview, detail, library,
    backdrop: () => addBackdrop(sideCtx, { sceneId, onDone: () => { if (WIDE.matches) renderSide(); } }) });
}

function writePane() {
  if (state.doc.structured) return structuredWritePane();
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
  if (state.doc.plain) {
    text.classList.add('w-plain-text');
    text.placeholder = '본문을 쓰거나 붙여넣으세요.';
    const count = el('small', { class: 'hint', text: formatStats(state.parsed.stats) });
    text.addEventListener('input', () => {
      state.doc.text = text.value;
      reparse();
      count.textContent = formatStats(state.parsed.stats);
      changed();
    });
    const doc = state.doc;
    doc.plainFirst ??= { id: 'post', title: '' };
    doc.plainMore ??= [];
    const serial = doc.meta.installmentMode === 'ongoing' || doc.meta.installmentMode === 'complete';
    const syncEpisode = () => { reparse(); count.textContent = formatStats(state.parsed.stats); changed(); };
    const addEpisode = () => {
      doc.meta.installmentMode = 'ongoing';
      if (serial) doc.plainMore.push({ id: randomWorkId(), text: '', title: '' });
      syncEpisode();
      saveNow();
      render();
      document.querySelector('.w-plain-episodes .episode-compose:last-child input')?.focus({ preventScroll: true });
    };
    const titleOf = (ep, no) => el('label', { class: 'w-title-field' }, el('span', { text: `${no}화 제목 (선택)` }),
      el('input', { type: 'text', maxlength: 100, value: ep.title, oninput: event => { ep.title = event.target.value; syncEpisode(); } }));
    const episodeFields = serial ? el('div', { class: 'w-plain-episodes' },
      doc.plainMore.map((ep, i) => el('section', { class: 'card episode-compose' }, titleOf(ep, i + 2),
        el('label', { class: 'w-title-field' }, el('span', { text: `${i + 2}화 본문` }),
          el('textarea', { class: 'w-text w-plain-text', text: ep.text, oninput: event => { ep.text = event.target.value; syncEpisode(); } })),
        ep.text.trim() ? null : el('button', { class: 'btn small ghost', type: 'button', text: '빈 회차 빼기', onclick: () => {
          if (ep.text.trim() || ep.title.trim()) return toast('제목이나 본문이 있는 회차는 보존해요.');
          doc.plainMore.splice(i, 1); syncEpisode(); saveNow(); render();
        } })))) : null;
    return el('section', { class: 'w-pane w-write w-plain-write' },
      el('p', { class: 'w-plain-kicker', text: serial ? '일반 글 · 연재' : '일반 글' }),
      el('label', { class: 'w-title-field' }, el('span', { text: '작품 제목' }), title),
      serial ? titleOf(doc.plainFirst, 1) : null,
      el('label', { class: 'w-title-field' }, el('span', { text: serial ? '1화 본문' : '본문' }), text),
      episodeFields,
      el('div', { class: 'w-row' }, el('button', { class: 'btn small', type: 'button', text: serial ? '+ 회차 추가' : '연재로 쓰기', onclick: addEpisode }),
        serial ? el('button', { class: 'btn small ghost', type: 'button', text: doc.meta.installmentMode === 'complete' ? '연재 중으로 바꾸기' : '완결로 표시', onclick: () => {
          doc.meta.installmentMode = doc.meta.installmentMode === 'complete' ? 'ongoing' : 'complete'; syncEpisode(); saveNow(); render();
        } }) : null),
      count);
  }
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
  refs.undo = el('button', { class: 'line-btn', type: 'button', text: '마지막 변경 되돌리기', hidden: true, onclick: undoEffect });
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
  refs.board = el('div', { class: 'w-board', 'aria-label': '원고 블록', hidden: state.raw });
  refs.raw = el('details', { class: 'wb-source', open: state.raw },
    el('summary', { text: '원문 편집 · 붙여넣기' }),
    quick, el('div', { class: 'w-text-wrap' }, text),
    el('div', { class: 'w-simple-footer' }, refs.chips, chatTools, selectionStyle, refs.info),
    moreEffects);
  refs.raw.addEventListener('toggle', () => {
    if (!refs.raw.isConnected) return;
    state.raw = refs.raw.open;
    refs.board.hidden = state.raw;
    if (!state.raw) { reparse(); paintBoard(); }
  });
  const fast = el('div', { class: 'wb-fastbar', role: 'group', 'aria-label': '빠른 삽입' },
    ...[['대사', 'dialogue'], ['지문', 'narration'], ['채팅창', 'chat'], ['선택지', 'choice']].map(([label, id]) =>
      toolButton(label, 'wb-fast', () => quickBoardInsert(id), false)),
    toolButton('배경', 'wb-fast', () => { reparse(); addBackdrop(sideCtx, { sceneId: sideCtx.sceneId }); }),
    toolButton('+ 연출', 'wb-add-effect', () => {
      const start = boardInsertionPoint();
      if (!refs.raw.open) refs.text.setSelectionRange(start, start);
      openLibrary('home', { insertAt: refs.raw.open ? null : start });
    }));
  const pane = el('section', { class: 'w-pane w-write' },
    el('label', { class: 'w-title-field' }, el('span', { text: '제목' }), title),
    refs.board, refs.undo, refs.issuePanel, refs.raw, fast,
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
  if (refs.raw?.open) t.focus({ preventScroll: true });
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
  const { start, end, original: source } = selectionRange();
  reparse();
  if (!source.trim() || !previewLocation(state.parsed, source, start)) return toast('먼저 미리볼 문장을 써 주세요.');
  const line = source.slice(0, start).split(/\r\n?|\n/).length;
  const fromLine = lineRange(source, line).start;
  state.previewAt = { source, start: fromLine };
  state.returnToEdit = capturePreviewReturn({ source, start, end });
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
    el('p', { class: 'hint', text: '장면을 고르면 현재 원고의 위치로 돌아가요.' }),
  ].filter(Boolean));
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
  toast('마지막 변경을 되돌렸어요.');
}
/** One source of truth: block cards are a view over the manuscript, not a second draft. */
let boardFocus = null;
let liveInline = null;
let pendingBoard = null;
function paintBoard() {
  if (!refs.board || !state.parsed || refs.raw?.open || liveInline?.input === document.activeElement || pendingBoard?.input?.isConnected) return;
  const source = refs.text.value;
  const units = boardUnits(state.parsed, source);
  refs.boardUnits = units;
  const current = (u) => source === refs.text.value && refs.boardUnits?.includes(u);
  const resolve = (u) => {
    if (current(u)) return { target: u, units, source };
    // Android may dispatch a card tap immediately after an inline box loses focus,
    // before the scheduled redraw. Re-identify only a unique unchanged block.
    reparse();
    const now = refs.text.value;
    const updated = boardUnits(state.parsed, now);
    const matches = updated.filter((row) => row.sceneId === u.sceneId && row.type === u.type && row.raw === u.raw);
    if (matches.length !== 1) { toast('원고가 바뀌었어요. 블록을 다시 골라 주세요.'); return null; }
    return { target: matches[0], units: updated, source: now };
  };
  drawBoard(refs.board, units, state.parsed.story, {
    select(u) {
      boardFocus = u.start;
      refs.text.setSelectionRange(u.start, u.start);
      refs.board.querySelectorAll('.is-picked').forEach((node) => node.classList.remove('is-picked'));
      refs.board.querySelector(`[data-from="${u.start}"]`)?.classList.add('is-picked');
    },
    inline(u, value, input) {
      if (liveInline?.input !== input && !current(u)) return;
      const transaction = liveInline?.input === input ? liveInline : { input, before: source.slice(0, u.start), after: source.slice(u.end), at: u.start };
      liveInline = transaction;
      const next = transaction.before + value + transaction.after;
      refs.text.value = state.doc.text = next;
      refs.text.setSelectionRange(transaction.at + value.length, transaction.at + value.length);
      boardFocus = u.start;
      // Save the latest parsed document even if the user backgrounds the phone while typing.
      reparse();
      changed();
    },
    reconcile() {
      liveInline = null;
      window.setTimeout(() => {
        if (!(refs.board?.contains(document.activeElement) && document.activeElement?.matches('textarea'))) refreshWriteInfo();
      }, 130);
    },
    detail(u) {
      const hit = resolve(u);
      if (!hit) return;
      if (!hasBackdrop(hit.target.block)) return openBoardDetail(hit.target);
      pickBackdrop(sideCtx, hit.target.sceneId, hit.target.anchor.index);
      go('backdrop');
    },
    style(u, start, end) {
      if (Number.isInteger(start) && start < end) {
        refs.text.setSelectionRange(u.start + start, u.start + end);
        editTextStyles();
        return;
      }
      const hit = resolve(u);
      if (hit) editTextStyles({ wholeBlock: hit.target });
    },
    box(u) {
      const original = refs.text.value;
      reparse();
      const target = boardUnits(state.parsed, original).find(row => row.start === u.start && row.type === 'narration'
        && row.sceneId === u.sceneId && original.slice(0, row.start) === source.slice(0, u.start)
        && original.slice(row.end) === source.slice(u.end));
      if (!target || target.blocked) return toast('원고가 바뀌었어요. 블록을 다시 골라 주세요.');
      const id = state.id;
      openBoxPicker({ existing: target.block.box, previewText: target.block.text, onApply(box) {
        if (state.id !== id || refs.text.value !== original) return toast('원고가 바뀌었어요. 블록을 다시 골라 주세요.');
        const next = changeBoardBox(state.parsed, original, target, box);
        if (!next) return toast('이 지문에 연결된 연출을 그대로 두기 위해 적용하지 않았어요.');
        if (next.text !== original) applyBoardEdit({ ...next, begin: target.start }, box ? '글박스를 적용했어요.' : '글박스를 지웠어요.', '.wb-box-trigger');
      } });
    },
    preview(u, event) { const hit = resolve(u); if (hit?.target.anchor) previewBoard(hit.target, event); },
    move(i, d) {
      const hit = resolve(units[i]);
      if (!hit) return;
      const next = changeBoardOrder(state.parsed, hit.source, hit.units, hit.units.indexOf(hit.target), d);
      if (!next) return toast('연결된 연출이나 조건이 바뀌지 않도록 이 자리는 옮기지 않았어요.');
      applyBoardEdit(next, '순서를 바꿨어요.', d < 0 ? '.wb-up' : '.wb-down');
    },
    remove(i) {
      const hit = resolve(units[i]);
      if (!hit) return;
      const next = removeBoardUnit(state.parsed, hit.source, hit.units, hit.units.indexOf(hit.target));
      if (!next) return toast('이 블록에 연결된 내용이 있어 삭제하지 않았어요. 작품 구조를 먼저 확인해 주세요.');
      snapshot();
      applyBoardEdit(next, '블록을 삭제했어요. 되돌리기로 복구할 수 있어요.');
    },
  }, boardFocus, state.doc.assets);
}

function applyBoardEdit(next, message, control = null) {
  const range = selectionRange();
  boardFocus = next.begin ?? next.start;
  if (!edit(() => next, range)) return false;
  lastEffect = { ...range, id: state.id, after: refs.text.value };
  updateUndo();
  const row = refs.board?.querySelector(`[data-from="${boardFocus}"]`);
  if (control) (row?.querySelector(`${control}:not([disabled])`) ?? row?.querySelector('.wb-edit, .wb-inline'))?.focus({ preventScroll: true });
  if (message) toast(message);
  return true;
}

function boardInsertionPoint() {
  if (refs.raw?.open) return lineRange(refs.text.value, refs.text.value.slice(0, refs.text.selectionStart).split(/\r\n|\r|\n/).length).end;
  const picked = refs.boardUnits?.find((u) => u.start === boardFocus);
  return picked?.end ?? refs.text.value.length;
}

function quickBoardInsert(kind) {
  if (pendingBoard) pendingBoard.input.blur();
  reparse();
  const source = refs.text.value;
  const at = boardInsertionPoint();
  if (kind === 'choice') return openSimpleBranch();
  if (kind === 'chat') {
    const next = insertBoardBlock(source, at, '[카톡]\n@나: ');
    if (!applyBoardEdit(next)) return;
    const u = refs.boardUnits?.find((item) => item.start === next.begin && item.type === 'messenger');
    if (u) openBoardDetail(u);
    else refs.text.setSelectionRange(next.start, next.end);
    return;
  }
  if (refs.raw.open) {
    if (kind === 'dialogue') {
      const next = insertBoardBlock(source, at, `[대화: ${state.speaker}] `);
      applyBoardEdit(next);
      refs.text.focus({ preventScroll: true });
    } else {
      const next = insertBoardBlock(source, at, '');
      applyBoardEdit(next);
      refs.text.focus({ preventScroll: true });
    }
    return;
  }
  const who = kind === 'dialogue' ? el('input', { type: 'text', class: 'wb-draft-speaker', maxlength: 20, 'aria-label': '대사 말하는 사람', value: state.speaker }) : null;
  const input = el('textarea', { class: 'wb-inline', rows: 2, 'aria-label': kind === 'dialogue' ? '새 대사' : '새 지문',
    placeholder: '바로 써 보세요', spellcheck: false });
  let draftStyle = {};
  let draftBox = null;
  let pickerOpen = false;
  const status = el('p', { class: 'hint wb-style-indicator', hidden: true });
  const decorate = el('button', {
    type: 'button', class: 'line-btn wb-author-style', text: '꾸미기',
    'aria-label': kind === 'dialogue' ? '새 대사 꾸미기' : '새 지문 꾸미기',
    'aria-haspopup': 'dialog', onpointerdown: (event) => event.preventDefault(),
    onclick: () => {
      if (pickerOpen) return;
      pickerOpen = true;
      openStylePicker({
        existing: draftStyle,
        choices: authorStyleChoices(kind),
        hint: '지금 쓰는 블록에만 적용해요.',
        previewText: input.value,
        onApply(changes, { clear = false } = {}) {
          draftStyle = clear ? {} : { ...draftStyle, ...changes };
          const { speech, anim, ...visual } = draftStyle;
          input.className = `wb-inline face-${speech || 'say'} ${formatClass(visual)}`;
          paintNarrationBox(input, draftBox);
          status.hidden = !Object.values(draftStyle).some(Boolean);
          status.textContent = speech === 'shout' ? '외침 적용됨' : speech === 'whisper' ? '속삭임 적용됨' : '글 꾸미기 적용됨';
          commit();
        },
        onDismiss() {
          pickerOpen = false;
          if (wrap.isConnected && state.id === draftId) input.focus({ preventScroll: true });
        },
      });
    },
  });
  const boxTool = who ? null : el('button', {
    type: 'button', class: 'line-btn wb-box-trigger', text: '글박스 꾸미기', 'aria-haspopup': 'dialog',
    onpointerdown: (event) => event.preventDefault(),
    onclick: () => {
      if (pickerOpen) return;
      pickerOpen = true;
      openBoxPicker({ existing: draftBox, previewText: input.value, onApply(box) {
        draftBox = box;
        paintNarrationBox(input, box);
        commit();
      }, onDismiss() {
        pickerOpen = false;
        if (wrap.isConnected && state.id === draftId) input.focus({ preventScroll: true });
      } });
    },
  });
  const wrap = el('div', { class: 'wb-new-unit' }, el('div', { class: 'wb-draft-style-row' },
    who ?? el('span', { class: 'hint', text: '지문' }), el('div', { class: 'wb-draft-tools' }, decorate, boxTool)), input, status);
  const target = refs.boardUnits?.find((u) => u.start === boardFocus);
  const node = target && refs.board.querySelector(`[data-from="${target.start}"]`);
  if (node) node.after(wrap); else refs.board.append(wrap);
  const draftId = state.id;
  const commit = () => {
    if (state.id !== draftId || !wrap.isConnected) return;
    const speaker = who?.value.trim().replace(/[\]\r\n]/g, '') || '나';
    // Format syntax is generated only once the author has actually typed something.
    const raw = draftBox
      ? input.value.split(/(\n[ \t]*\n)/).map((part, i) => {
        if (i % 2 || !part.trim()) return part;
        const [first, ...rest] = part.replace(/^\s*\n/, '').split('\n');
        return writeBoxSource([styleNewLines(first, draftStyle), ...rest].join('\n'), draftBox);
      }).join('')
      : styleNewLines(input.value, draftStyle, who ? speaker : null);
    const next = raw.trim() ? insertBoardBlock(source, at, raw) : { text: source, start: at, end: at, begin: at };
    refs.text.value = state.doc.text = next.text;
    refs.text.setSelectionRange(next.start, next.end);
    boardFocus = next.begin;
    reparse();
    changed();
  };
  const done = (event) => {
    if (pickerOpen || wrap.contains(event.relatedTarget)) return;
    pendingBoard = null;
    setTimeout(() => { if (state.id === draftId && wrap.isConnected && !wrap.contains(document.activeElement)) paintBoard(); }, 130);
  };
  pendingBoard = { input };
  input.addEventListener('input', commit);
  who?.addEventListener('input', commit);
  wrap.addEventListener('focusout', done);
  input.focus();
}

function ensureRawMode(open = true) {
  if (refs.raw) refs.raw.open = open;
  state.raw = open;
  if (refs.board) refs.board.hidden = open;
}

function previewBoard(unit, event) {
  const range = selectionRange();
  state.previewAt = { source: range.original, start: unit.start, fromPanel: { sceneId: unit.sceneId, index: unit.anchor.index, blockOnly: true } };
  state.returnToEdit = capturePreviewReturn({ start: unit.start, end: unit.start, location: { sceneId: unit.sceneId, index: unit.anchor.index } });
  go('preview', event);
}

/** 이미 원고에 있는 장면은 다시 만들지 않아요 */
function codeFree(names) {
  const have = new Set(Object.values(state.parsed?.story?.scenes ?? {}).map((sc) => sc.title));
  return names.filter((n) => n && !have.has(n));
}

function openBoardDetail(unit) {
  boardFocus = unit.start;
  const original = refs.text.value;
  const draftId = state.id;
  const raw = el('textarea', { rows: 4, 'aria-label': '블록 내용', spellcheck: false, value: unit.raw });
  raw.value = unit.raw;
  const message = el('p', { class: 'form-error', role: 'alert', hidden: true });
  const warnHere = (text) => { message.hidden = false; message.textContent = text; };
  const current = () => state.id === draftId && refs.text.value === original;
  const button = (text, onclick, primary = false) => el('button', {
    type: 'button', class: primary ? 'btn primary' : 'btn ghost', text, onclick,
  });
  const field = (title, input) => el('label', { class: 'field' }, el('span', { class: 'field-label', text: title }), input);
  const callVisual = unit.type === 'call' && unit.visual === true;
  const visualTitle = visualBlockTitle(unit);
  openSheet(visualTitle || `${unit.label} 수정`, (close) => {
    let value = () => raw.value;
    let fields = [field('블록 내용', raw)];
    let storyVnAssets = null, storyVnController = null;
    const chatUi = unit.type === 'messenger' && !unit.blocked ? chatBlockFields(unit, field, button) : null;
    if (chatUi) {
      value = chatUi.value;
      fields = chatUi.fields;
    }
    // 선택지: 「가는 곳」에 원고의 장면 이름을 보여 줘요
    const sceneTitles = () => Object.values(state.parsed?.story?.scenes ?? {}).map((sc) => sc.title);
    const choiceUi = unit.type === 'choice' && visualTitle ? choiceVisualFields(unit.raw, { scenes: sceneTitles() })
      : unit.type === 'system' && visualTitle ? systemVisualFields(unit.raw, { scenes: sceneTitles() }) : null;
    const liveUi = unit.type === 'live' && !unit.blocked ? liveVisualFields(unit.raw)
      : unit.type === 'board' && !unit.blocked ? boardVisualFields(unit.raw)
      : unit.type === 'messenger' && !unit.blocked ? kakaoVisualFields(unit.raw)
      : unit.type === 'guild' && !unit.blocked ? guildVisualFields(unit.raw)
      : ['market', 'delivery'].includes(unit.type) && !unit.blocked ? commerceVisualFields(unit.raw)
      : unit.type === 'dm' && !unit.blocked ? dmVisualFields(unit.raw)
      : unit.type === 'paperboard' && !unit.blocked ? paperboardVisualFields(unit.raw)
      : unit.type === 'passport' && !unit.blocked ? passportVisualFields(unit.raw)
      : unit.type === 'twitter_x' && !unit.blocked ? xVisualFields(unit.raw)
      : unit.type === 'wires' && !unit.blocked ? wireVisualFields(unit.raw, { scenes: sceneTitles() })
      : unit.type === 'inkdraw' && !unit.blocked ? inkVisualFields(unit.raw)
      : unit.type === 'notice' && unit.block?.style === 'disaster' && visualTitle ? disasterVisualFields(unit.raw)
      : unit.type === 'cut' && visualTitle ? cutVisualFields(unit.raw)
      : visualTitle && (unit.type === 'notify' || (unit.type === 'notice' && ['push', 'toast', 'widget'].includes(unit.block?.style))) ? alertVisualFields(unit.raw)
      : unit.type === 'deposit' && visualTitle ? depositVisualFields(unit.raw)
      : unit.type === 'notice' && visualTitle ? questVisualFields(unit.raw)
      : visualTitle === '효과글자 보며 고치기' ? sfxWordVisualFields(unit.raw, { staged: Boolean(state.doc.meta.stage), place: state.doc.meta.stage?.place })
      : visualTitle === '화면 효과 보며 고치기' ? fxVisualFields(unit.raw, { type: unit.type })
      : ['tune', 'flashlight', 'breath'].includes(unit.type) && visualTitle ? deviceVisualFields(unit.raw)
      : choiceUi ? choiceUi
      : callVisual ? callVisualFields(unit.raw) : null;
    if (unit.type === 'story_vn' && !unit.blocked) {
      const stage = el('div');
      let edited = null;
      storyVnAssets = state.doc.assets ?? {};
      storyVnController = mountStoryVnEditor(stage, unit.block, next => { edited = next; },
        storyVnImageOptions(() => storyVnAssets, next => { storyVnAssets = next; }));
      fields = [stage];
      value = () => {
        if (!edited) return unit.raw;
        const prefix = unit.raw.split(/\r?\n/,1)[0].match(/^(.*?)\[스토리형\s*블럭\]/)?.[1] ?? '';
        const nl = unit.raw.match(/\r\n|\n|\r/)?.[0] ?? '\n';
        return prefix + writeStoryVnSource(edited).replaceAll('\n',nl);
      };
    }
    if (unit.type === 'document_sheet' && !unit.blocked) {
      const node = el('div');
      const edited = structuredClone(unit.block);
      let dirty = false;
      mountDocumentSheetEditor(node, edited, () => { dirty = true; });
      fields = [node];
      value = () => dirty ? writeDocumentSheetSource(edited) : unit.raw;
    }
    if (unit.type==='discord_voice' && !unit.blocked) {
      const node=el('div',{class:'dv-editor'});
      const edited=structuredClone(unit.block);
      let dirty=false;
      mountDiscordVoiceEditor(node,edited,()=>{dirty=true;},{rich:true});
      fields=[node];
      value=()=>dirty?writeDiscordVoiceSource(edited):unit.raw;
    }
    if (liveUi) {
      value = liveUi.value;
      fields = [liveUi.node];
    }
    const apply = (keep = false) => {
      if (!current()) { warnHere('원고가 바뀌었어요. 블록을 다시 열어 주세요.'); return null; }
      const nextRaw = value();
      if (nextRaw == null) { warnHere(['market', 'delivery'].includes(unit.type) ? '이름·숫자 칸이나 |, ] 기호를 확인해 주세요.' : unit.type === 'deposit' ? '들어온 돈을 써 주세요.' : unit.type === 'notify' ? '보낸 사람과 알림 내용을 쓰고, 시간은 17:05처럼 써 주세요.' : unit.type === 'notice' && unit.block?.style === 'widget' ? '내용을 쓰고, 시각은 01:02처럼 써 주세요.' : unit.type === 'notice' ? '알림에 띄울 내용을 써 주세요.' : unit.type === 'choice' ? '선택지 문장을 하나 이상 써 주세요.' : unit.type === 'system' ? '창에 띄울 내용을 써 주세요.' : callVisual ? '전화 건 사람 이름을 써 주세요.' : '보낸 사람 이름이나 시각을 다시 확인해 주세요.'); return null; }
      if (!nextRaw.trim()) { warnHere('블록을 비우려면 바깥의 삭제 버튼을 눌러 주세요.'); return null; }
      if (unit.blocked && !callVisual && nextRaw !== unit.raw) { warnHere('이 블록은 다른 조건이나 장면에 연결돼 있어요. 원문 편집에서 직접 고칠 수 있어요.'); return null; }
      // 「가는 곳」에서 새로 만든 장면은 원고 맨 아래에 붙여요 (빈 장면)
      const made = codeFree((choiceUi ?? liveUi)?.newScenes?.() ?? []);
      const base = made.length ? `${original.replace(/\s+$/, '')}\n\n${made.map((name) => `# ${name}\n`).join('\n')}` : original;
      const next = changeBoardSource(state.parsed, base, unit, nextRaw, 0);
      if (!next) { warnHere('원고에 새 문법 오류가 생겨요. 바뀐 내용을 확인해 주세요.'); return null; }
      storyVnController?.destroy();
      close();
      if (next.text !== original) {
        if (storyVnAssets) state.doc.assets = storyVnAssets;
        applyBoardEdit({ ...next, begin: unit.start }, keep ? null : made.length ? `블록을 수정했어요. 새 장면 ${made.map((n) => `「${n}」`).join(' ')}을 원고 맨 아래에 만들었어요.` : '블록을 수정했어요.');
      }
      return refs.boardUnits?.find((u) => u.start === unit.start) ?? unit;
    };
    const append = (category) => {
      const next = apply(true);
      if (!next) return;
      const t = refs.text;
      t.setSelectionRange(next.start, next.start);
      openLibrary(category, { editBlock: next });
    };
    return [el('div', { class: 'wb-detail-form' },
      unit.type === 'messenger' && !unit.blocked ? el('div', { class: 'wb-detail-actions' },
        button('캐릭터 프사 설정', () => {
          const next = apply(true);
          if (!next) return;
          const returnToChat = () => {
            if (state.id !== draftId) return;
            const chat = refs.boardUnits?.find(u => u.start === next.start && u.type === 'messenger');
            if (chat) openBoardDetail(chat);
          };
          const candidates = messengerAvatarNames(next.block, state.parsed.story.characters);
          const options = { onBack: returnToChat, roomHidden: next.block.look?.avatar === false };
          if (!candidates.length) {
            returnToChat();
            return toast('상대 말풍선을 먼저 추가해 주세요.');
          }
          if (candidates.length === 1) return openWriterAvatar(candidates[0], options);
          openSheet('프사 설정할 캐릭터', close => [
            el('p', { class: 'hint', text: '이 대화방에 등장한 상대를 골라 주세요.' }),
            ...candidates.map(name => button(name, () => { close(); openWriterAvatar(name, options); })),
            button('카톡 편집으로 돌아가기', () => { close(); returnToChat(); }),
          ]);
        }),
        el('small', { class: 'hint', text: '카톡 수정 내용을 먼저 적용하고 사진을 설정해요.' })) : null,
      ...fields,
      /\[(?:소리|화면|전환|암전)[^\]]*\]/.test(unit.raw) ? el('p', { class: 'hint',
        text: `적용된 연출: ${unit.raw.match(/\[(?:소리|화면|전환|암전)[^\]]*\]/g).join(' · ')}` }) : null,
      message,
      el('div', { class: 'wb-detail-actions' },
        unit.type === 'phone' && unit.block?.model !== 'flip' && !unit.blocked ? button('알림 팝업', () => {
          const next = apply(true);
          if (!next) return;
          const snapshot = refs.text.value;
          editPhonePopup({ source: next.raw, block: next.block, onSave: (raw) => {
            if (snapshot !== refs.text.value || state.id !== draftId) return false;
            const result = changeBoardSource(state.parsed, snapshot, next, raw, 0);
            if (!result) return false;
            if (result.text !== snapshot) applyBoardEdit({ ...result, begin: next.start }, '스마트폰 알림을 수정했어요.');
            return true;
          } });
        }) : null,
        unit.type === 'messenger' ? button('말풍선·배경·글꼴', () => {
          const next = apply(true);
          if (!next) return;
          const line = next.raw.match(/^(?:[^\r\n]*)(?:\r\n|\n|\r)/)?.[0];
          const at = /^\s*\[(?:카톡|메신저)(?:\s*[:：]|\])/u.test(next.raw) && line ? next.start + line.length : next.start;
          refs.text.setSelectionRange(at, at);
          openRoomSheet({ block: next });
        }) : null,
        ['narration', 'dialogue'].includes(unit.type) ? button('글 꾸미기', () => {
          const from = raw.selectionStart, to = raw.selectionEnd;
          const next = apply(true);
          if (!next) return;
          if (from < to) {
            refs.text.setSelectionRange(next.start + from, next.start + to);
            editTextStyles();
          } else editTextStyles({ wholeBlock: next });
        }) : null,
        unit.type === 'narration' && !unit.blocked ? button('글박스 꾸미기', () => {
          const updated = apply(true);
          if (!updated) return;
          const base = refs.text.value;
          openBoxPicker({ existing: updated.block.box, previewText: updated.block.text, onApply(box) {
            if (state.id !== draftId || refs.text.value !== base) return toast('원고가 바뀌었어요. 블록을 다시 골라 주세요.');
            const next = changeBoardBox(state.parsed, base, updated, box);
            if (!next) return toast('이 지문에는 글박스를 적용하지 않았어요.');
            if (next.text !== base) applyBoardEdit({ ...next, begin: updated.start }, box ? '글박스를 적용했어요.' : '글박스를 지웠어요.');
          } });
        }) : null,
        unit.type === 'receipt' && unit.block?.style === 'ticket' && !unit.blocked ? button('티켓 색 바꾸기', () => {
          const updated = apply(true);
          if (!updated) return;
          const original = refs.text.value;
          openTicketComposer({ ticket: updated.block, source: updated.raw, onColors(nextRaw) {
            if (state.id !== draftId || refs.text.value !== original) return false;
            const next = changeBoardSource(state.parsed, original, updated, nextRaw, 0);
            if (!next) return false;
            applyBoardEdit({ ...next, begin: updated.start }, '티켓 배색을 바꿨어요.');
            return true;
          } });
        }) : null,
        button('연출 붙이기', () => append('home')), button('소리 붙이기', () => append('sound'))),
      el('div', { class: 'wb-detail-actions' },
        unit.anchor ? button('여기서부터 미리보기', (event) => { const next = apply(true); if (next?.anchor) previewBoard(next, event); }) : null,
        button('원문에서 편집', () => { close(); ensureRawMode(); jumpToLine(unit.line); }),
        button('수정 내용 적용', () => apply(), true))),
    ];
  });
}

function chatBlockFields(unit, field, button) {
  const nl = unit.raw.match(/\r\n|\r|\n/)?.[0] ?? '\n';
  const rows = unit.raw.split(/\r\n|\r|\n/);
  const headerIndex = rows.findIndex((line) => /^\s*(?:\[(?:소리|화면)\s*[:：][^\]]*\]\s*)*\[(?:카톡|메신저)(?:\s*:.*)?\]\s*$/.test(line));
  const existing = headerIndex === -1 ? null : findRoom(unit.raw, rows.slice(0, headerIndex).join(nl).length + (headerIndex ? nl.length : 0));
  const look = { ...(existing?.look ?? unit.block.look ?? {}) };
  const name = el('input', { 'aria-label': '방 이름', type: 'text', maxlength: 30, value: existing?.room ?? unit.block.room ?? '' });
  const shown = { time: look.time === true, read: look.read !== false, avatar: look.avatar !== false };
  const switches = Object.entries({ time: '자동 시각 표시', read: '안 읽은 수 표시', avatar: '프로필 표시' }).map(([key, label]) => {
    const input = el('input', { type: 'checkbox', checked: shown[key] });
    input.addEventListener('change', () => { shown[key] = input.checked; });
    return el('label', {}, input, ' ', label);
  });
  const messageList = el('div', { class: 'wb-chat-rows' });
  const messages = [];
  const timeNote = el('p', { class: 'hint wb-chat-time-note', role: 'status', 'aria-live': 'polite', hidden: true });
  function refreshMinuteButtons() {
    messages.forEach(({ previous, plus }) => {
      if (!plus) return;
      const available = addChatMinutes(previous.time.value, 0) !== null;
      plus.disabled = !available;
      plus.title = available ? '바로 위 메시지 시각부터 1분씩' : '바로 위 메시지 시각을 먼저 적어 주세요';
    });
  }
  function add(row, index, focus = false) {
    const who = el('input', { type: 'text', maxlength: 20, 'aria-label': '보낸 사람', value: row.who });
    const time = el('input', { type: 'time', 'aria-label': '보낸 시각', value: row.time });
    const text = el('textarea', { rows: 2, 'aria-label': '메시지 내용', value: row.text });
    text.value = row.text;
    const previous = messages.at(-1) ?? null;
    const stepper = chatMinuteStepper();
    const together = el('input', { type: 'checkbox', checked: /\[동시\s*발송\]/.test(row.before), disabled: !previous });
    const plus = previous ? el('button', {
      type: 'button', class: 'line-btn wb-chat-minute', text: '+1분',
      onclick: () => {
        const next = stepper.next(previous.time.value, time.value);
        if (next === null) return;
        time.value = next;
        messages.find((message) => message.previous?.time === time)?.stepper.reset();
        refreshMinuteButtons();
        timeNote.hidden = false;
        timeNote.textContent = `${messages.findIndex((message) => message.time === time) + 1}번째 메시지 시각: ${next}`;
      },
    }) : null;
    const use = { row, index, who, time, text, together, previous, plus, stepper };
    messages.push(use);
    time.addEventListener('input', () => {
      stepper.reset();
      messages.find((message) => message.previous?.time === time)?.stepper.reset();
      refreshMinuteButtons();
    });
    messageList.append(el('div', { class: 'wb-message' },
      el('header', { class: plus ? 'wb-with-chat-minute' : null }, field('보낸 사람', who), field('시각', time), plus),
      field('메시지', text), !together.disabled ? el('label', { class: 'w-copy-check' }, together, ' 바로 위 메시지와 동시 발송') : null));
    refreshMinuteButtons();
    if (focus) text.focus();
  }
  rows.forEach((raw, index) => { const row = bubbleFields(raw); if (row) add(row, index); });
  const lastBubble = rows.findLastIndex((row) => bubbleFields(row));
  const existingRead = rows.findIndex((row, i) => i > lastBubble && /^\s*\[마지막\s*읽음\]\s*$/.test(row));
  const readLast = el('input', { type: 'checkbox', checked: existingRead >= 0, 'aria-label': '채팅 마지막에 1 없애기' });
  return {
    fields: [field('방 이름', name), el('div', { class: 'wb-room-flags' }, switches),
      el('p', { class: 'hint wb-chat-time-note', text: '위 메시지에 시각을 적으면 다음 메시지에서 +1분을 쓸 수 있어요.' }),
      messageList, timeNote,
      button('+ 메시지 추가', () => add(bubbleFields('@나: '), null, true)),
      el('label', { class: 'w-copy-check' }, readLast, ' 마지막에 안 읽은 수 없애기')],
    value() {
      if (/[\]\r\n]/.test(name.value)) return null;
      const result = rows.slice();
      for (const { row, index, who, time, text, together } of messages) {
        if (index === null && !text.value.trim()) continue;
        let next = updateBubble(row, { who: who.value, time: time.value, text: text.value });
        if (next === null) return null;
        if (together.checked !== /\[동시\s*발송\]/.test(row.before)) {
          next = next.replace(/^(\s*)\[동시\s*발송\]\s*/, '$1');
          if (together.checked) next = next.replace(/^[ \t]*/, '$&[동시 발송] ');
        }
        if (index === null) result.push(next);
        else result[index] = next;
      }
      const roomNameChanged = name.value !== (existing?.room ?? unit.block.room ?? '');
      const togglesChanged = shown.time !== (look.time === true) || shown.read !== (look.read !== false) || shown.avatar !== (look.avatar !== false);
      if (roomNameChanged || togglesChanged) {
        if (shown.time) look.time = true; else delete look.time;
        if (!shown.read) look.read = false; else delete look.read;
        if (!shown.avatar) look.avatar = false; else delete look.avatar;
        const head = messengerHeader({ room: name.value, look });
        if (headerIndex < 0) result.unshift(head);
        else result[headerIndex] = result[headerIndex].slice(0, result[headerIndex].search(/\[(?:카톡|메신저)(?:\s*[:：]|\])/)) + head;
      }
      const appended = messages.some(({ index, text }) => index === null && text.value.trim());
      if (readLast.checked && (existingRead < 0 || appended)) {
        if (!messages.some(({ who, text }) => who.value.trim() === '나' && text.value.trim())) return null;
        result.push('[마지막 읽음]');
      }
      if ((!readLast.checked || appended) && existingRead >= 0) {
        // Only remove the end marker controlled by this switch; leave earlier markers in place.
        result.splice(existingRead + (headerIndex < 0 && (roomNameChanged || togglesChanged) ? 1 : 0), 1);
      }
      return result.join(nl);
    },
  };
}

function showLibraryPreview(item, screen, event, settings, line = '') {
  const plain = line.replace(/^(?:\s*\[[^\]]+\]\s*)+/, '').trim();
  let rows = settings?.()?.rows ?? item.demoLines ?? item.forms?.[0]?.lines ?? [];
  if (['device:tapscore', 'screen:story-vn'].includes(item.id)) rows = item.forms?.[1]?.lines ?? rows;
  if (item.id === 'fx:blackout') {
    const { hold, timing, color } = settings?.() ?? {};
    const tag = blackoutTagFor(hold ?? 420, color);
    rows = timing === 'together' ? [`${tag} ${plain || '베란다 불을 끄고 달을 봤다.'}`] : [tag, plain || '베란다 불을 끄고 달을 봤다.'];
  } else if (item.sceneMode) {
    rows = item.sceneMode === 'scene-dark'
      ? ['[장면 다크]', plain || '불을 끄니 창밖 별이 보였다.', '[원래 모드로]', '아침 볕이 화분까지 들어왔다.']
      : ['[장면 다크]', '고양이는 불을 끈 뒤에도 창가에 앉아 있었다.', '[원래 모드로]', plain || '아침 볕이 화분까지 들어왔다.'];
  } else if (item.cinematic) {
    // 고른 색·길이로 미리 보기
    const tag = `[화면: ${item.cinematic}${fxOptionsTail(settings?.() ?? {})}]`;
    rows = plain ? [`${tag} ${plain}`] : rows.map((row) => row.replace(`[화면: ${item.cinematic}]`, tag));
  } else if (item.screenWord) {
    const tag = `[효과: ${item.screenWord}${fxOptionsTail(settings?.() ?? {})}]`;
    rows = plain && !rows[0]?.endsWith(']') ? [`${tag} ${plain}`] : rows.map((row) => row.replace(`[효과: ${item.screenWord}]`, tag));
  }
  else if (plain && item.id === 'screen:sfxword') rows = [`[효과글자: 쾅!!] ${plain}`];
  else if (plain && item.cut) rows = [`[전환: ${item.cut}]`, plain];
  else if (plain && item.id === 'fx:type') rows = [`[타자] ${plain}`];
  const { story: demo, errors } = rows.length
    ? prepareStory(buildStory({ text: rows.join('\n'), meta: { title: item.label }, reader: null, assets: state.doc.assets }, 'writer-effect-demo').story)
    : { story: null, errors: [] };
  if (!demo) {
    screen.replaceChildren(el('p', { class: 'hint', text: errors[0] || '삽입한 다음 사진이나 내용을 넣으면 이 자리에서 미리 볼 수 있어요.' }));
    return null;
  }
  const saved = storage.get('settings', {});
  const settingsForDemo = previewSettings(saved, window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    !(item.id === 'device:walkie' && settings?.().sound));
  settingsForDemo.vibrateOff = true;
  const reader = createReader({ story: demo, names: resolveNames(demo, {}), game: newGame(demo),
    settings: settingsForDemo, onMenu: () => {}, onEnding: () => false,
    actions: { restart: (e) => { dispose(); dispose = showLibraryPreview(item, screen, e, settings, line) ?? (() => {}); }, title: () => {} },
    scroller: screen, authorPreview: true });
  let dispose = () => reader.destroy();
  screen.replaceChildren(reader.root);
  reader.begin(event);
  return () => dispose();
}

function openLibrary(category = 'home', { insertAt = null, editBlock = null } = {}) {
  const range = selectionRange();
  const recentKey = 'write:recent-effects';
  const saved = storage.get(recentKey, []);
  const recent = Array.isArray(saved) ? saved.filter((id) => typeof id === 'string').slice(0, 5) : [];
  const lineStart = range.start === 0 ? 0 : range.original.lastIndexOf('\n', range.start - 1) + 1;
  const line = range.original.slice(lineStart).split('\n', 1)[0].trim();
  const isText = editBlock && ['narration', 'dialogue'].includes(editBlock.type);
  const hasLine = insertAt === null && (editBlock ? isText : Boolean(line && !/^[#?]|^\/\//.test(line)));
  openEffectLibrary({
    category, recent, picked: Boolean(range.original.slice(range.start, range.end).trim()), hasLine, assets: state.doc?.assets ?? {},
    targetLine: insertAt !== null ? '현재 블록 다음' : editBlock?.label ?? line,
    onPreview: (item, screen, event, options) => showLibraryPreview(item, screen, event, options, hasLine ? (editBlock?.block?.text ?? line) : ''),
    onUse(item, mode, lines, extra) {
      if (refs.text !== range.textarea || refs.text.value !== range.original) return toast('원고가 바뀌었어요. 넣을 문장에 커서를 두고 다시 열어 주세요.');
      if (mode === 'type') return editQuickLine(extra, range);
      if (mode === 'backdrop') return openBackdropSheet(sideCtx, { extra: BACKDROP_RESET, onPick(picked) {
        const next = insertBoardBlock(range.original, insertAt ?? editBlock?.end ?? boardInsertionPoint(), backdropSource(picked));
        if (refs.text === range.textarea && refs.text.value === range.original && applyBoardEdit(next)) toast(BACKDROP_DONE());
      } });
      if (mode === 'photo') return openPhotoPicker({ at: insertAt ?? editBlock?.end ?? null });
      if (mode === 'room') {
        if (insertAt !== null || editBlock || !refs.raw.open) {
          const next = insertBoardBlock(range.original, insertAt ?? editBlock?.end ?? boardInsertionPoint(), '[카톡]\n@나: ');
          if (applyBoardEdit(next)) {
            const u = refs.boardUnits?.find((block) => block.start === next.begin);
            if (u) openBoardDetail(u);
          }
          return;
        }
        return openRoomSheet();
      }
      const showEditor = openVisualAfterInsert(item, mode, refs.raw?.open);
      const apply = (text, start, end) => {
        if (mode === 'sound') {
          if (insertAt !== null) {
            const count = [2, 3].includes(extra) ? ` | ${extra}회` : '';
            return insertBoardBlock(text, insertAt, `[소리: ${item.label}${count}]`);
          }
          return insertSound(text, start, end, item.label, extra);
        }
        if (mode === 'blackout') {
          if (extra?.timing === 'before') return insertBoardBlock(text, lineStart, blackoutTagFor(extra.hold, extra.color));
          return applyTool(text, start, end, 'blackout', { blackoutHoldMs: extra?.hold, blackoutColor: extra?.color });
        }
        if (mode === 'tool') return applyTool(text, start, end, item.tool, { speaker: state.speaker });
        if (mode === 'cut') return wrapCutLine(text, start, end, item.cut);
        if (mode === 'sfxword') return wrapSfxWordLine(text, start, end);
        if (mode === 'screenfx') return wrapEffectLine(text, start, end, item.screenWord, fxOptionsTail(extra ?? {}));
        if (editBlock && mode === 'form' && item.screenWord && !lines?.[0]?.endsWith(']')) {
          const tail = /^\[효과\s*[:：][^|\]]*((?:\|[^\]]*)?)\]/.exec(lines?.[0] ?? '')?.[1]?.trimEnd() ?? '';
          return wrapEffectLine(text, start, end, item.screenWord, tail ? ` ${tail}` : '');
        }
        if (mode === 'cinematic') return wrapScreenLine(text, start, end, item.cinematic, fxOptionsTail(extra ?? {}));
        if (editBlock && mode === 'form' && item.cinematic) {
          const tail = /^\[화면\s*[:：][^|\]]*((?:\|[^\]]*)?)\]/.exec(lines?.[0] ?? '')?.[1]?.trimEnd() ?? '';
          return wrapScreenLine(text, start, end, item.cinematic, tail ? ` ${tail}` : '');
        }
        if (item.sceneMode && editBlock) return insertBoardBlock(text, editBlock.start, lines.join('\n'));
        if (showEditor) {
          return insertBoardBlock(text, insertAt ?? editBlock?.end ?? boardInsertionPoint(), lines.join('\n'));
        }
        if (insertAt !== null || editBlock) return insertBoardBlock(text, insertAt ?? editBlock.end, lines.join('\n'));
        return insertScreenTemplate(text, start, lines);
      };
      const next = apply(range.original, range.start, range.end);
      if (next.text === range.original) return toast('이미 적용되어 있거나 이 줄에는 넣을 수 없어요.');
      if (!applyBoardEdit(next)) return;
      storage.set(recentKey, [item.id, ...recent.filter((id) => id !== item.id)].slice(0, 5));
      if (showEditor) {
        const unit = refs.boardUnits?.find(unit => unit.start === next.begin);
        if (unit && visualBlockTitle(unit)) return openBoardDetail(unit);
      }
      toast(`${item.label} 연출을 넣었어요.`);
    },
  });
}

/** 원고 파일을 직접 여는 대신 현 기기의 사진을 압축하고, 이미지 ID만 원고에 적어요. */
function openPhotoPicker({ at = null } = {}) {
  const doc = state.doc;
  const range = selectionRange();
  openImageLibrary({
    assets: doc.assets,
    isAssigned: (id) => Object.values(doc.avatarRefs ?? {}).includes(id) || doc.meta?.stage?.image === id,
    text: range.original,
    pickedText: range.original.slice(range.start, range.end).trim(),
    onUpdate(assets, tag) {
      if (doc !== state.doc || refs.text?.value !== range.original) return false;
      doc.assets = assets;
      if (tag) edit((text, start) => at === null ? insertScreenTemplate(text, start, [tag]) : insertBoardBlock(text, at, tag), { ...range, textarea: refs.text });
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

function editTextStyles({ wholeBlock = null } = {}) {
  if (wholeBlock) refs.text.setSelectionRange(wholeBlock.start, wholeBlock.end);
  const range = selectionRange();
  reparse();
  const lines = editableStyleLines(state.parsed, range.original, range.start, range.end);
  // The frame carries all physical lines of the paragraph. Its whole-block
  // text formatting belongs on the first line, not on each continuation.
  if (wholeBlock?.block?.box && lines.size) {
    const firstLine = [...lines][0];
    for (const line of lines) if (line !== firstLine) lines.delete(line);
  }
  const scoped = !wholeBlock && range.start < range.end;
  const first = state.parsed.sourceAnchors.find((a) => lines.has(a.line));
  const type = wholeBlock?.type ?? (first ? state.parsed.story.scenes[first.sceneId].blocks[first.index]?.type : null);
  const ranges = scoped ? selectedInlineText(state.parsed, range.original, range.start, range.end) : [];
  if (scoped ? !ranges.length : !lines.size) return toast('꾸밀 지문이나 대면 대사에 커서를 두거나 문구를 골라 주세요.');
  openTextStyles({ source: range.original, lines, ranges, type, onApply(changes, options) {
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

function openWriterAvatar(name, { onBack = null, roomHidden = false } = {}) {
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
    roomHidden ? el('p', { class: 'hint', text: '지금 대화방은 프로필 숨김 상태예요. 사진을 넣어도 이 방에서는 보이지 않아요.' }) : null,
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
  openSheet(`${name} · 프사 설정`, close => [
    holder,
    onBack ? el('button', { type: 'button', class: 'btn ghost', text: '카톡 편집으로 돌아가기', onclick: () => { close(); onBack(); } }) : null,
  ].filter(Boolean));
}

/** 글이 바뀔 때마다: 인물 칩, 조건 목록, 글자 수, 문제 목록 */
function refreshWriteInfo() {
  const parsed = state.parsed;
  if (!parsed || !refs.chips) return;
  paintBoard();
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
  ensureRawMode();
  const t = refs.text;
  const { start, end } = lineRange(t.value, line);
  t.focus();
  t.setSelectionRange(start, end);
  scrollRawToOffset(t, start);
}

function scrollRawToOffset(t, start) {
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
  ensureRawMode();
  jumpToLine(line);
}

function reviewButton(extraClass = '') {
  return el('button', {
    class: `line-btn w-review-trigger ${extraClass}`.trim(), type: 'button',
    text: '발행 전 점검', 'aria-haspopup': 'dialog',
    onclick: () => {
      reparse();
      openDraftReview({ result: reviewDraft({ ...state.parsed, story: draftReadingStory(state.parsed.story, storage) }, state.doc.text), onJump: jumpToDraft });
    },
  });
}

function startPanelPreview(location, event) {
  const { original: source, start: selectedStart, end } = selectionRange();
  const { start } = lineRange(source, location.line);
  state.previewAt = { source, start, fromPanel: location };
  state.returnToEdit = capturePreviewReturn({ source, start: selectedStart, end });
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
  /** 블록을 바로 고칠 수 있는 원고인지 (아니면 글로 쓴 원고) */
  get structured() { return Boolean(state.doc.structured); },
  // 배경 탭이 쓰는 것들
  get parsed() { return state.parsed; },
  /** 글로 쓴 원고의 글 (카드로 고치는 작품은 null) */
  get source() { return state.doc.structured ? null : state.doc.text; },
  get sceneId() { return state.doc.structured ? state.savedScene : refs.boardUnits?.find((u) => u.start === boardFocus)?.sceneId ?? state.parsed.story.start; },
  setSource(text) { setText(text); updateUndo(); },
  /** 넓은 화면에서는 왼쪽 원고 카드도 같이 새로 그려요 */
  repaint() { if (WIDE.matches && state.doc.structured) app.querySelector('.w-write')?.replaceWith(writePane()); },
  photoUsed: (id) => usedImageIds(state.parsed.story).has(id)
    || (!state.doc.structured && (imageIsUsed(state.doc.text, id) || Object.values(state.doc.avatarRefs ?? {}).includes(id))),
  preview({ sceneId, index, start = 0 }, event) {
    state.previewAt = { source: state.doc.text, start, fromPanel: { sceneId, index, blockOnly: true } };
    go('preview', event);
  },
  get assets() { return state.doc.structured ? state.doc.structured.assets : state.doc.assets; },
  set assets(next) {
    if (state.doc.structured) state.doc.structured.assets = next;
    else state.doc.assets = next;
  },
  get returnTo() { return `write.html?id=${encodeURIComponent(state.id)}`; },
  changed() {
    // 작품 정보 탭에서 고친 값은 state.doc.meta·reader에 그대로 들어 있어요
    // 새로 고른 배경 사진이 발행본에서 빠지지 않게 바로 작품에 넣어요
    const backdrop = state.doc.meta?.stage?.image;
    if (!state.doc.structured && backdrop && !state.parsed.story.assets?.[backdrop]) reparse();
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
  else if (side === 'backdrop') refs.side.replaceChildren(backdropsView(sideCtx));
  else if (side === 'publish') {
    saveNow();
    refs.side.replaceChildren(
      state.doc.plain ? el('p', { class: 'hint', text: '독자는 본문을 스크롤해 읽어요.' })
        : state.doc.structured ? el('button',{class:'btn small w-publish-check',type:'button',text:'흐름 점검',onclick:()=>openSavedSettings('흐름 점검',checkView)})
        : el('div', { class:'w-publish-check' }, reviewButton('w-publish-review')),
      publishView(sideCtx),
    );
  } else refs.side.replaceChildren(previewPane(activation));
}

function previewPane(activation) {
  if (state.doc.plain) {
    const screen = el('div', { class: 'w-preview w-plain-preview' });
    const episodes = plainEpisodes(state.parsed.story) ?? [];
    const selector = el('select', { 'aria-label': '미리볼 회차' }, episodes.map(ep =>
      el('option', { value: ep.id, text: ep.title ? `${ep.no}화 · ${ep.title}` : `${ep.no}화` })));
    const paint = () => {
      if (!screen.isConnected) return;
      const ep = (plainEpisodes(state.parsed.story) ?? []).find(ep => ep.id === selector.value);
      screen.replaceChildren(ep?.text.trim()
        ? proseArticle({ title: ep.title || state.doc.meta.title, author: null, body: ep.text })
        : el('p', { class: 'hint w-plain-empty', text: '본문을 쓰면 여기에 스크롤 미리보기가 보여요.' }));
    };
    selector.addEventListener('change', paint);
    queueMicrotask(paint);
    return el('div', { class: 'w-preview-wrap' },
      el('div', { class: 'w-preview-bar' }, episodes.length > 1 ? selector : el('span', { class: 'hint', text: '스크롤 미리보기' }),
        el('button', { class: 'btn small', type: 'button', text: '미리보기 갱신', onclick: paint })), screen);
  }
  const story = prepareStory(structuredClone(state.parsed.story));
  const scenes = story.story ? Object.entries(story.story.scenes) : [];
  const pickedAt = state.previewAt?.source === state.doc.text ? state.previewAt : null;
  const trackedReturn = state.tab === 'preview' ? state.returnToEdit : null;
  const from = el('select', { class: 'w-from', 'aria-label': '어디서부터 볼까요' },
    el('option', { value: '', text: '처음부터' }),
    pickedAt ? el('option', { value: 'selected', text: pickedAt.fromPanel?.route ? '고른 갈래부터' : pickedAt.fromPanel?.blockOnly ? '고른 블록부터' : '고른 문장부터' }) : null,
    ...scenes.map(([id, s]) => el('option', { value: id, text: s.title || id })));
  if (pickedAt) from.value = 'selected';
  const screen = el('div', { class: 'w-preview' });
  const dragControl = previewDragControl(screen);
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
    const { story: ready, errors } = prepareStory(structuredClone(draftReadingStory(state.parsed.story, storage)));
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
      } else if (pickedAt.fromPanel?.blockOnly) {
        if (!applyPreviewBlock(ready, game, pickedAt.fromPanel)) return resetSelectedPreview();
      } else {
        const at = previewLocation(state.parsed, pickedAt.source, pickedAt.start);
        if (!at || !applyPreviewLocation(ready, game, at)) return resetSelectedPreview();
      }
    } else if (from.value && ready.scenes[from.value]) game.sceneId = from.value;
    if (game.index > 0) {
      const clock = matchClockBefore(ready.scenes[game.sceneId]?.blocks, game.index, game.vars);
      if (clock) game.matchClock = clock;
      const score = tapScoreBefore(ready.scenes[game.sceneId]?.blocks, game.index, game.vars);
      if (score) game.tapScore = score;
      for (const b of ready.scenes[game.sceneId]?.blocks.slice(0, game.index) ?? []) if (b.type === 'stage') game.stage = nextStage(game.stage, b);
    }
    contextHint.hidden = from.value !== 'selected';
    screen.dataset.theme = ready.meta.theme ?? 'default';
    previewReader = createReader({
      story: ready,
      names: resolveNames(ready, {}),
      game,
      settings: previewSettings(savedSettings, reduced(), muted),
      scroller: screen,
      onBlockShown: trackedReturn ? (position) => {
        if (state.tab === 'preview' && state.returnToEdit === trackedReturn) trackedReturn.location = position;
      } : null,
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
    soundButton, dragControl,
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
    el('a', { class: 'btn primary', href: 'write.html?entry=1', text: '+ 새 글 쓰기' }),
    el('ul', { class: 'w-doclist' }, docs.map((w) => el('li', {},
      el('button', { class: `btn w-doc${w.id === state.id ? ' current' : ''}`, type: 'button', onclick: async () => { close(); await openLatestDoc(w.id); } },
        el('strong', { text: w.title || '제목 없음' }), el('small', { class: 'hint', text: formatDate(w.updatedAt) })),
    ))),
    el('p', { class: 'hint', text: '글은 이 브라우저에만 저장돼요. 다른 기기에서도 원고가 필요하면 JSON 백업을 저장해 주세요.' }),
    darkToggle(storage.get('settings', {}), ({ dark }) => setDark(storage, dark)),
  ]);
}

/** [카톡] 설정 창의 고를 거리 (글에 쓰이는 낱말과 같은 이름) */
const ROOM_CHOICES = [
  ['animation', '말풍선 등장', [['typewriter', '한 글자씩 타이핑'], ['pop', '문장 전체가 톡 올라오기']]],
  ['theme', '말풍선 색', [['', '기본'], ['yellow', '노랑'], ['green', '초록'], ['blue', '파랑'], ['purple', '보라'], ['pink', '분홍'], ['mono', '흑백'], ['dark', '어두운 방']]],
  ['font', '글꼴', [['', '기본'], ['round', '둥근 글꼴'], ['hand', '손글씨']]],
  ['bg', '방 배경', [['', '기본'], ['sky', '하늘'], ['gray', '회색'], ['white', '흰색'], ['dark', '어두운']]],
  ['size', '글씨 크기', [['s', '작게'], ['', '보통'], ['l', '크게']]],
];
const ROOM_SWITCHES = [
  ['hideTyping', true, '입력 중… 숨기기', '메시지 도착 간격은 유지해요.'],
  ['read', false, '숫자 1 숨기기', '내 말풍선 옆 1을 아예 안 보여요'],
  ['time', true, '보낸 시간 보이기', '말풍선 옆에 오후 3:12 같은 시간'],
  ['avatar', false, '프로필 사진 숨기기', '이 방에서만 상대 프사를 숨겨요. 캐릭터에 등록한 사진은 남아요.'],
];

/**
 * [카톡] 버튼: 커서가 대화방 안이면 그 방 꾸미기, 아니면 새 대화방
 * 고른 값은 글에 '[카톡: 은우, 초록, 손글씨]' 한 줄로만 들어가요 (작가가 CSS를 쓰는 일은 없음)
 */
function openRoomSheet({ block = null } = {}) {
  const t = refs.text;
  const at = t.selectionStart;
  const found = findRoom(t.value, at);
  const spec = { room: found?.room ?? block?.block.room ?? '', look: { ...(found?.look ?? block?.block.look ?? {}) } };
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
    preview.replaceChildren(applyPaint(el('section', { class: `b-messenger ${lookClasses(look)}`.trim() },
      el('header', { class: 'm-head', text: spec.room || '메신저' }),
      el('div', { class: 'm-list' },
        row(false, '자?', null),
        row(true, '아니 아직', look.read === false ? null : el('span', { class: 'unread', text: '1' }))),
    ), 'messenger', look.paint));
    line.textContent = messengerHeader(spec);
  };

  const line = el('code', { class: 'w-room-line' });
  const name = el('input', { class: 'w-room-name', type: 'text', maxlength: '30', value: spec.room, placeholder: '예: 은우 / 단톡방 (비우면 메신저)', 'aria-label': '방 이름' });
  name.addEventListener('input', () => { spec.room = name.value; drawPreview(); });

  const groups = ROOM_CHOICES.map(([key, label, options]) => {
    const buttons = options.map(([value, text]) => el('button', {
      class: 'line-chip', type: 'button', text, 'aria-pressed': String((spec.look[key] ?? (key === 'animation' ? 'typewriter' : '')) === value),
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
      if (block && !found) {
        const source = refs.text.value;
        const raw = messengerHeader(spec) + (source.match(/\r\n|\r|\n/)?.[0] ?? '\n') + block.raw;
        const next = changeBoardSource(state.parsed, source, block, raw, 0);
        if (next) applyBoardEdit({ ...next, begin: block.start });
      } else edit((text, s, e) => applyRoom(text, s, e, spec, speaker));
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
  ['[읽음 처리]', '같은 카톡방에서 이 줄보다 위에 남아 있는 1만 지워요. 독자 화면에는 새 말풍선이 뜨지 않고, 이 방의 자동 읽음 대신 이 줄에서 읽음 처리돼요. 기존 [마지막 읽음]도 그대로 읽어요.'],
  ['[보낸 시각: 22:04] @이름: 대사', '말풍선에 보낸 시각을 직접 넣어요.'],
  ['@나: 자?(3초 뒤 읽음)', '이 말풍선 옆 1이 3초 뒤 사라짐 (내 말풍선만)'],
  ['[느림] [빠름] [망설임]', '다음 말풍선 속도 / 썼다 지웠다'],
  ['[2.5초 뒤] @은우: …', '다음 말풍선이 2.5초 뒤에 와요 (0.1~60초)'],
  ['[시스템] 내용 / [경고] 내용', '시스템창 / 붉은 경고창'],
  ['[스포] 내용', '눌러야 보이는 글'],
  ['[타자] 내용', '소리 없이 한 글자씩 보여요'],
  ['[타자: 소리] 내용', '한 글자씩 나타나면서 짧게 토도독 소리가 나요'],
  ['[피] 내용', '붉게 꾹 찍히며 글자 아래로 핏방울이 흘러내려요'],
  ['[창문] 내용', '김 서린 유리창에 손가락으로 쓴 손글씨가 문질러지듯 떠올라요'],
  ['[사진: 기본] img-… | 본문 설명', '사진 넣기에서 고른 파일은 이 기기에서 압축돼요. 기본·조각·흐림·서리·가림 효과를 고를 수 있어요. 발행과 작품 JSON에 사용한 사진이 포함되지만, 원고 글만 복사하면 사진 파일은 따라가지 않아요.'],
  ['[기록비교: 제목]\n  이전사진: img-…\n  이후사진: img-…', '사진 보관함에서 ID를 복사해 이전사진·이후사진에 쓸 수 있어요. 이전·이후 기록과 단서도 함께 써 주세요.'],
  ['[전환: 문틈] / [전환: 눈뜨기] / [전환: 잔상] / [전환: 정적] / [전환: 불탐] / [전환: 책장]', '전환 다음 줄에 전환 뒤에 띄울 문장을 쓰세요. [전환: 날짜] 사고 당일 23:40처럼 날짜 전환에는 표시할 말도 적어요.'],
  ['[종이뒷면] 앞 | 뒤 / [눌린글씨] 겉 | 글씨 / [김닦기] 겉 | 내용', '종이 뒤집기·눌린 글씨 읽기·김 닦기. | 앞은 처음부터 보이고, 뒤는 독자의 동작으로 드러나요.'],
  ['[읽음기다림: 3초] 먼저 가.', '읽음 표시를 기다리는 순간에 쓸 수 있어요.'],
  ['[소리: 노크] 똑. 똑. 똑.', '효과음 이름을 골라 빈 줄이나 문장 앞에 써요. 소리를 켠 독자가 탭으로 진행할 때 재생돼요.'],
  ['[소리: 유리 긁기]', '연출 넣기 → 소리에서 미리 듣고 넣을 수 있어요.'],
  ['[배경: 체육관]', '본문 뒤에 아주 연한 장소 배경. 체육관·교실·버스·빗속·카페·밤하늘·복도 / [배경: 기본]이면 원래 종이. 다음 [배경]까지 장면이 바뀌어도 남아요'],
  ['[배경: 사진] 숲길 / [배경: 사진] img-…', '한 화면 모드의 배경을 여기부터 바꿔요. 기본 사진: 밤의 책상·공항·저녁 골목·숲길·성 앞·밤하늘 성·성 복도·낡은 사무실·나무벽 방·집무실·밤 항구. 내 사진은 사진 넣기 → 「여기부터 배경으로」로 넣을 수 있어요. [배경: 기본]이면 처음 배경으로'],
  ['[멈춤]', '0.8초 쉬고 다음 문단. 한 화면 모드에서는 글상자가 비어서 뜸을 들이는 느낌이 나요'],
  ['[이름표: 고쿠데라] "대사" / [이름표: 나] "대사"', '한 화면 모드에서 글상자 위에 말하는 사람 이름이 떠요. 「나」는 독자가 정한 이름으로 떠요'],
  ['[서류 위] 화약품 구입비.', '한 화면 모드에서 바로 앞 서류·공문을 띄워 둔 채 글상자만 그 위로 지나가요. 이어지는 지문에도 계속 붙일 수 있어요'],
  ['[글상자: 위] / [글상자: 가운데] / [글상자: 아래] / [글상자: 30%] / [글상자: 기본]', '한 화면 모드에서 글상자가 뜨는 자리를 여기부터 바꿔요. 0%가 맨 위, 100%가 맨 아래'],
  ['[배경음: 빗소리] / [배경음: 끊기]', '빗소리를 시작하거나 현재 배경음을 끊어요. [배경음: 끊기] @여진: 먼저 가.처럼 쓰면 그 말풍선이 도착할 때 끊어요.'],
  ['[여운] 먼저 가.', '다음 장면으로 넘어가기 전 남겨 둘 한 줄. # 장면 제목 바로 앞에 넣어 보세요.'],
  ['[기록비교: 당일과 오늘]', '다음 줄에 2칸 들여 쓰고 이전: 이름 | 설명, 이후: 이름 | 설명, 단서: 발견한 점을 적어요. 이전사진: / 이후사진:은 선택이에요. 종이·단서 → 두 기록 비교에서 예시를 넣을 수 있어요.'],
  ['[공지: 기본] 내용', '별도 [공지] 버튼에서 기본·푸시·경고·토스트·위젯·시계·재난·퀘스트 연출을 골라 넣을 수 있어요. 기존 [공지]와 [공지: 낡은, 제목] 안내문은 그대로예요.'],
  ['[공지: 퀘스트 · 홀로그램] 제목 | 내용', '퀘스트 양식: 홀로그램 · 영화 · 웹툰. 아래 들여쓴 표시: 목표: 보상: 제한: 실패: 줄과, 바로 아래 ? 줄(창 안의 버튼)을 붙일 수 있어요.'],
  ['[알림: 카톡] 최종수 | 우산 없냐? | 17:05', '대화방을 열지 않는 카톡 알림. 시간은 생략해도 돼요.'],
  ['[시계: 01:14 | 12월 5일 토요일 | 배터리 3%]', '이야기 속 폰 시계. 시간만 적어도 돼요. 탭해 켜고, 다시 탭하거나 아래로 밀어 닫아요.'],
  ['[암전: 2초 | 짙은빨강] 문장 / [흔들림] 문장', '암전은 완전히 어두워진 뒤 유지 시간 0~10초, | 뒤에 색 (빨강·남색·핏빛 같은 이름이나 #2a0010). 둘 다 빼도 돼요. 흔들림은 문장이 나오는 순간 시작'],
  ['[효과글자: 쾅!! | 먹붓 | 크게 | 강하게] 문장', '글자가 화면에 크게 나왔다가 다음 문장에서 사라져요. 글씨(명조·먹붓·고딕·손글씨), 크기(작게·크게), 자리(위·아래), 기울임, 흔들림(흔들림 없음·약하게·강하게), 색을 | 뒤에 붙여요. 스크롤 작품에서는 문장 튕김도 쓸 수 있어요. 문장 없이 쓰면 글자만 나오고 한 번 쉬어요'],
  ['[효과: 꽃잎 | 🍁 | 많이] 문장', '날씨 입자(비·눈·꽃잎·낙엽·하트·반짝임·별·반딧불·꽃가루·핏방울·거품·불씨)는 모양 이모지·양(조금·보통·많이·아주 많이)·색·길이, 덮개(번쩍·붉은번쩍·하얘짐·두근·설렘·눈부심·스포트라이트·깜빡임·먹물)는 색·길이. 노이즈·사이렌·유리깨짐·쿵·어지러움·지진·물결·되감기·진동은 이름만. 문장을 빼면 효과만 나와요'],
  ['[화면: 문틈 빛 | 노랑 | 3초] 문장', '화면 효과에 색과 길이를 붙여요 (둘 다 선택). 색 이름: 빨강 주황 노랑 초록 하늘 파랑 보라 분홍 하양 검정 햇빛 달빛 촛불 네온 핏빛 남색 … 또는 #ffcc00'],
  ['[크게] 문장 / [작게] 문장', '1.35배 굵게 강조 / 0.85배 작고 흐리게 (속삭임)'],
  ['[글자바뀜: 처음 문장 | 바뀔 문장]', '처음 문장이 2초 뒤(탭하면 바로) 지지직 하며 바뀐 문장으로 고정'],
  ['[3D 종이: 이름 | 코르크]', '안내문·포스트잇을 하나로 합친 자유 종이 보드. 보드: 보드 없음·코르크·칠판·모눈·흰 벽. 블록을 누르면 종이를 끌어 옮기고 바로 고쳐요'],
  ['[종이 · 노랑 · 테이프 · 위치 28,18 · 크기 300×155 · 기울기 -2 · 접기 0,0,0,20 · 층 1 · 팔랑임 · 떨어짐]', '3D 종이 한 장. 색: 흰·바랜·노랑·분홍·민트·하늘·검정 / 고정: 테이프·빨간 압정·은 압정 / 접기: 왼위,오른위,왼아래,오른아래 (0~46) / 떨어짐: 독자가 누르면 떨어져요'],
  ['제목(명조 · 16 · 기울임 · 가운데): 글 / 본문(손글씨 · 14): 글 / > 다음 줄', '3D 종이의 제목·본문. 글꼴 고딕·명조·손글씨·둥근, 크기 11~24. 제목은 비워도 돼요. 글 속 [[스포: 글]]은 눌러서, [[검열: 글]]은 문질러서 보여요'],
  ['본문: {{글꾸: 떨림, 빨강}}글{{/글꾸}}', '3D 종이 글 일부 꾸미기. 타자·떨림·빛남·물결 같은 등장 연출과 굵게·글자색·형광펜·크기. 스튜디오에서 글을 드래그하면 글 꾸미기 풍선이 떠요'],
  ['[안내문: 제목] / [벽보: 제목] / [공지: 제목]', '아래 줄(빈 줄 전까지)이 안내문 카드. 1. 2. 번호 목록, *별표* 글과 「절대」「주의:」 줄은 붉은 잉크. [안내문: 낡은, 제목]은 바랜 종이'],
  ['[기억: 해원을_믿음, 신뢰 +2]', '독자에게 안 보이는 기억 저장. 이름만 쓰면 예(켜짐), = 아니오 / = 3 / +1 / -1 은 숫자. 선택지 아래 2칸 들여 쓰면 그걸 고른 독자만'],
  ['[조건: 해원을_믿음] 글', '그 기억이 있는 독자에게만. 글 없이 쓰면 빈 줄 전까지 모두. AND·OR·NOT(그리고·또는·아님), 신뢰 >= 3 같은 숫자 비교, ( ) 묶기'],
  ['[아니면] 글', '바로 위 [조건]이 안 맞는 독자에게만'],
  ['[잠금장치: 사물함]', '번호 자물쇠 퍼즐. 설명: · 정답: (여러 개 가능) · 힌트: (차례로 하나씩) · 최대시도: 3 · 성공: #장면 · 실패: #장면 · 획득: 아이템 · 가리기: 예 · 모양: 다이얼 (숫자 바퀴를 돌려서 맞춤, 정답은 같은 자리 수 숫자만). 정답은 글자 그대로 저장되지 않아요. 풀면 「사물함_열림」, 틀린 횟수는 「사물함_오답」 기억'],
  ['[침묵: 10초, 해원]', '바로 아래 ? 선택지를 안 고르고 시간이 지나면 침묵. 재촉: 5초 | 글 · 시간초과: #장면 · 기억: … · 버튼: 예(침묵 단추 보이기) · 자동: 아니오(시간 대신 단추만). 침묵횟수·침묵_해원 기억이 1씩 늘어요'],
  ['[침묵했다면] 글', '바로 위 [침묵]에서 아무 말도 안 한 독자에게만'],
  ['[전화: 해원] … [전화종료]', '전화 화면. 바로 아래 번호: · 화면: 밝게(밝은 통화 화면) · 거절: #장면(또는 불가) · 기억: … · 거절기억: … · 상태: 발신. 그 아래 @해원: 대사, @나: 대사, 그냥 글은 통화 속 지문, ? 선택지는 통화 화면 안 질문. 받으면 「전화_해원_받음」, 거절하면 「전화_해원_거절」 기억'],
  ['[잡음] [끊김] [정적: 3초]', '통화 중 지지직 / 신호가 잠깐 끊김 / 상대가 말을 잇지 못함. [전화종료: 끊김]은 뚝 끊기며 끝'],
  ['[전화: 해원, 이어서]', '다른 장면에서 받기 없이 통화를 이어 감'],
  ['[여권 도장] (아래 2칸 들여 쓰기)', '여권이 열리고 비자 면에 도장 쾅 → 비자 카드. 표지: 나라 | 영문 | 여권 | PASSPORT · 머리: 왼쪽 | 오른쪽 · 본문: 글 (> 다음 줄) · 도장: GRANTED | 위 글 | 아래 글 · 날짜: 오늘 · 도장색: 초록·노랑·빨강·파랑·검정 · 비자: 이름 | 번호 | 제목 | 설명 (비자: 없음) · 비자색: 초록·금색·와인·남색 · 칸: NAME | 값 (4개) · 아래줄: P<KOR<< · 찍기: 자동/탭 · 색종이: 끄기'],
  ['[X: 피드 이름] (아래 2칸 들여 쓰기)', 'X 타임라인. 시작: 타임라인 / 단일 2 · 테마: 라이트·딤·다크 · [트윗 · 색 · 파랑인증/골드인증 · 마음누름] 이름 | @아이디 | 시간 · 날짜: 오후 11:24 · 2026년 12월 16일 · 본문: 글 (> 다음 줄) · 숫자: 답글 482 · 리포스트 3420 · 마음 18900 · 조회 14.2만 · 인용: 2 (2번 트윗) · [멘션 · 색 · 이어짐 · 마음 842 · 리포스트 45] 이름 | @아이디 | 시간 | 글. 색: 파랑·빨강·검정·노랑·초록·보라·분홍·회색'],
  ['@해원: {{글꾸: 떨림}}여보세요{{/글꾸}}?', '통화 대사 일부 꾸미기 (디코 통화 대사도). 블록 보드에서 전화 카드를 눌러 통화 보며 고치기 → 대사를 드래그하면 글 꾸미기 풍선'],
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
  ['[손전등]', '어둠 속을 손가락 불빛으로 비추기. 단서: … · 금기: … · 금기이동: #장면 · 설명: · 성공: #장면 · 기억: … · 크기: 작게/보통/크게/아주 크게 (또는 24~140) · 빛: 불빛 색 · 어둠: 어둠 색. 단서를 찾으면 「단서_…」, 금기를 0.8초 비추면 「금기_…」 기억 + 금기이동'],
  ['[조각퍼즐: 찢어진 약도]', '돌아간 종이 4조각을 탭해서 바로 세우기. 내용: … · 성공: #장면 · 기억: …. 맞추면 「퍼즐_찢어진_약도」 기억'],
  ['[입금: 하늘뱅크] / [통장정리: 하늘은행] (아래 여러 줄)', '입금 확인. 폰 은행 앱 알림을 탭하면 거래 상세, 종이 통장은 넣으면 새 줄이 찍혀요. 보낸 사람: · 금액: · 잔액: · 메모: · 시간(날짜): · 계좌: · 지점: · 기록: 날짜 | 내용 | -4,500 | 잔액. 은행 이름은 가상의 이름으로'],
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
  ['[익명게시판: 스퀘어 | 더쿠] / | 인스티즈 / | 에타', '익명게시판을 커뮤니티 화면 모양으로 (로고 없이 배치·색만). 말머리: 도 쓸 수 있어요'],
  ['[익명게시판: 회사생활 | 블라인드]', '직장인형: 댓글마다 소속 · 닉네임, 날짜·좋아요·대댓글 줄. 「소속 · 닉네임: 댓글」'],
  ['[01.19 · 좋아요 122 · 2초 뒤 · 회색] 이름: 댓글', '게시판 댓글 줄 앞에: 날짜 · 좋아요 · 앞 댓글에서 몇 초 뒤 · 소속 회색'],
  ['> 다음 줄', '바로 위 댓글에 줄을 바꿔 이어 써요'],
  ['[댓글 쓰기] / [댓글 등록 후: 2초]', '게시판 안에 들여써요. 독자가 직접 쓰고, 등록 뒤 새 댓글이 올라와요. 익명1 #1: 내용 → ㄴ [1] 익명2: 답글. ㄴ [내댓글]은 독자가 쓴 댓글에 붙어요.'],
  ['[포스트잇: 이름]', '코르크판 포스트잇. 노랑: · 분홍: · 하늘: · 연두: · 보라: 메모 (색 없이 쓰면 노랑, [포스트잇: 분홍]이면 분홍). 한 장이면 크게 한 장'],
  ['노랑(글꼴=문예 명조, 잉크=연필, 기울기=왼쪽, 표지=2004년): 메모', '포스트잇 안에서 메모 한 장의 모양만 바꿔요. 정렬=왼쪽/가운데/오른쪽도 쓸 수 있어요.'],
  ['[중고거래: 앱 이름]', '중고거래 채팅. 물건: 이름 | 가격 | 동네 · 상태: 판매중/예약중/거래완료 · @은우: 대화 · 약속: 시간·장소'],
  ['[DM: 계정]', 'DM 화면. @은우: 대화 · [사진: 설명] · 하트 · 읽음'],
  ['[스토리: 계정 · 2시간]', '화면 전체 스토리. 사진: · 배경: 비/밤/노을/바다/눈/카페/꽃 · 음악: · 위치: · 글: · 태그: 나 · [다음 장] · 투표: 질문 | 보기1 | 보기2 (투표는 선택지처럼 [선택했다면: 보기1])'],
  ['[배달: 앱 이름]', '배달 현황. 가게: · 메뉴: 이름 | 개수 | 가격 · 배달팁: · 요청: · 라이더: · 도착: (독자가 새로고침을 누르면 단계가 넘어가요)'],
  ['[디코: 서버 이름 | #채널]', '서버 채팅방(디코 느낌). 닉네임: 말 (@닉네임 멘션) · 닉네임 > 답장할 닉네임: 말 · 반응: ㅋㅋ 3 (바로 위 말에) · 시간: 오전 3:12 · 구분선: 새 메시지 · 채팅 입력: 켜기'],
  ['[방송: 채널 | 방송 제목]', '게임 방송 화면 + 실시간 채팅. 게임: · 시청자: · 분위기: 웃김/공포/흥분/평온 · 화면: 장면 · 스트리머: 말(자막) · 닉네임: 채팅 · 후원: 이름 | 5,000 | 메시지 · 투표: 질문 | 보기1 | 보기2 ([선택했다면: 보기]로 이어 써요) · 채팅 입력: 켜기 · 군중 채팅: 끄기(작가가 쓴 채팅만) · 템포: 스트리머: 말 (2초)=2초 동안 자막, 스트리머: (정적) (2초)=2초 말없음, (3초)닉네임: 채팅=앞 줄에서 3초 뒤에'],
  ['[타임아웃] / [시합 종료]', '서로 다른 휘슬과 경기 안내를 띄워요. 뒤에 보여 줄 글을 붙일 수 있어요.'],
  ['[유튜브노래: URL | 시작초 | 끝초 | 곡제목]', '이어폰 나눠 끼기 카드에서 독자가 누르면 재생해요.'],
  ['[테이핑: 검지] 끝난 뒤 보여 줄 문장', '손이 올라오면 탭으로 감아요. 손목·검지·중지·약지·새끼손가락을 고를 수 있어요.'],
  ['[타이밍 맞추기: 1800 | 🏀] 안내', '다가오는 모양이 원과 겹칠 때 눌러요. 이모지를 빼면 배구공 ([리시브]도 그대로 돼요). 아래에 완벽:, 좋음:, 놓침: 반응과 이동·기억을 적을 수 있어요.'],
  ['[하이파이브: 상대 이름] 안내', '손바닥을 위로 쓸어 올려요. 아래에 대사:, 기억:을 붙일 수 있어요.'],
  ['[응원게이지: 6 | 15] 안내', '초와 목표 탭 수를 적어요. 빠르게 눌러 응원을 채우고, 성공·실패 반응을 나눠요.'],
  ['[눈맞춤: 3] 안내', '3초 홀드가 성공, 그 전에 놓으면 실패예요. 아래에 성공:, 실패:, 성공이동:, 실패이동: 등을 들여 쓸 수 있어요.'],
  ['[전선 끼우기: 배전함 | 어려움] 안내', '모양은 배전함·방송실·우주선, 난이도는 쉬움·보통·어려움. 아래에 이름:, 자리:, 쪽지:, 빠진 전선:, 기회:, 시간:, 성공:, 실패:, 성공이동:, 실패이동:을 붙일 수 있어요.'],
  ['[이어그리기: 창문] 안내', '창문 또는 눈밭. 블록을 눌러 「보며 고치기」에서 손가락으로 그려요. 아래에 속도:, 성공:, 성공기억:, 성공이동:을 붙일 수 있어요.'],
  ['[작전타임: 15 | 순서]', '순서 또는 움직임. 아래에 아이템: 수건 | 물병 | 얼음팩. 시간이 지나도 호감도는 깎이지 않아요.'],
  ['[공잡기: 2200 | ⚽] 안내', '2200밀리초 동안 다가오는 공을 탭해요. | 뒤 이모지로 공 모양을 바꿔요 (선택). 아래에 성공:, 실패:, 성공이동:, 실패이동:을 붙일 수 있어요.'],
  ['[MVP수첩: 기록지 제목]', '아래에 기록:, 질문:, 후보: 이름을 들여 써요. 후보마다 -> #장면이나 다음 줄에 후보 기억:을 붙일 수 있어요.'],
  ['[매니저 노트: 연습 일지] 첫 장 | 둘째 장', '노트 장을 | 로 나눠 쓰면 독자가 직접 넘겨요. 최대 8장.'],
  ['[일지: 연습 노트 | 4월 12일]\n오늘 쓸 내용 (빈 줄 전까지)', '독자가 탭하면 연필 소리와 함께 손글씨로 써져요. 같은 이름의 일지를 다음에 또 쓰면, 지난 장을 넘긴 뒤 새 장을 써요. 세 번째 칸에 「위」를 쓰면 위로 넘겨요. 내용 아래 「낙서: 흘림 | 글」을 쓰면 넘기기 전 지난 장에 다른 글씨체 낙서가 보여요 (흘림·동글·꾹꾹·빨간펜). 「눈물: 2」는 쓰는 도중 눈물이 떨어져 글씨가 번지고, ~~지운 말~~은 쓰고 나서 줄이 그어지고, __밑줄 칠 말__은 밑줄이 그어져요.'],
  ['[점수판: 우리 팀 | 상대 팀] 24:24 -> 25', '우리 팀 숫자를 탭하면 1점씩 올라가고, 목표 점수에서 자동 진행해요.'],
  ['[점수판: 우리 팀 | 상대 팀] 23:23 | 24:23', '팀 이름과 점수를 순서대로 적으면 점수판을 직접 넘겨요. 최대 8장.'],
  ['[점수판: 우리 팀 | 상대 팀 | 색: 주황, 남색] 23:23 | 24:23', '팀마다 숫자 색을 정해요. 빨강·주황·파랑·남색 같은 이름이나 #색 코드, 원래 색은 "기본". 자동과 같이 써도 돼요.'],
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
  const recent = recentWriting(storage.get('write:last'), myDocs(), (id) => Boolean(loadDoc(id) || loadWork(storage,id)));
  app.replaceChildren(authorEntryView({
    recent,
    missing,
    importOpen,
    onNew: () => newDoc(''),
    onPlain: () => newDoc('', true),
    onExample: () => newDoc(),
    onContinue: async (id) => { if (!await openLatestDoc(id)) showWritingEntry(true); },
    onList:openDocList,
    onImport: (source) => importWriterJSON(storage, source),
    onImported: (story) => {
      const id = story.meta.id;
      const doc = draftFromPlain(story);
      if (doc && storage.set(docKey(id), doc)) { openDoc(id); return; }
      openDoc(id);
    },
  }));
  window.scrollTo(0, 0);
}

const entry = writingEntryRoute(location.search);
const initialSync = new URLSearchParams(location.search).has('synced');
if (entry.id) {
  // Do not expose stale editable content while the latest revision is loading.
  openLatestDoc(entry.id).then(opened => {
    if (!opened) showWritingEntry(true, entry.importOpen);
    else {
      if (initialSync) {
        const url = new URL(location.href); url.searchParams.delete('synced'); history.replaceState(null, '', url);
        toast('최신 발행 원고를 열었어요. 이전 원고는 내 글 목록에 보관했어요.');
      }
      if (location.hash === '#publish') go('publish');
    }
  });
} else showWritingEntry(entry.missing, entry.importOpen);
