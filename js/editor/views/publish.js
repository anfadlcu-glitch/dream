/**
 * 발행 탭: 작품을 사이트에 올리기 / 고쳐 올리기 / 내리기
 *
 * 발행 설정(형식·장르·공개 범위·표지)과 "서버의 어떤 작품과 연결됐는지"는
 * 이 브라우저에 editor:publish:<작품 id> 로 저장돼요.
 */
import { el, confirmButton } from '../../reader/dom.js';
import { field, fold, selectBox, toast, formatDate } from '../ui.js';
import { checkStory } from '../../engine/check.js?v=stg19';
import { commentsOffCopy } from '../../platform/comment-copy.js?v=1';
import { plainEpisodes } from '../../engine/plain-prose.js?v=proseserial1';
import { INSTALLMENT_MODES, normalizeInstallmentMode, withInstallmentMode } from '../../engine/series.js?v=proseserial1';
import { CATEGORIES, FORMATS, GENRES, MAX_GENRES, COVER_SOURCES, APPEARANCES } from '../../platform/catalog.js';
import { buildWorkRow, MAX_LINKS, LINK_LABEL_MAX, suggestFormat, validateCoverFile, validatePassword, normalizeFandom } from '../../platform/validate.js?v=aw1';
import { AFTERWORD_MAX, cleanAfterword } from '../../engine/afterword.js?v=1';
import * as api from '../../platform/api.js?v=st1';
import { forgetPause, pausePublication, wasPausedHere, publicationNeedsSync, publicationLink, openOwnedPublicationDraft } from '../publication-management.js?v=stg20';
import { initialPublishGenres, isDefiniteWriteRejection, validWorkId, verifiedWorkUrl } from './publication-state.js';
import { FAN_CATEGORIES } from '../../platform/fan-shelf.js';
import { serialPublishGuide } from './serial-guide.js?v=stg19';
import { initialReadingRecommendation } from '../../reader/mode.js?v=reading1';

const key = (story) => `editor:publish:${story.meta.id}`;
const publishing = new Map(); // 탭을 바꿔 발행 화면을 다시 띄워도 같은 요청을 또 보내지 않아요.

async function inspectPublication(story, saved, userId) {
  if (validWorkId(saved.remoteId)) {
    const linked = await api.getOwnWorkStatus(saved.remoteId, userId);
    if (linked) return { kind: 'verified', work: linked };
  }
  const matches = await api.findOwnDraftPublications(story.meta.id, userId);
  if (matches.length > 1) return { kind: 'ambiguous' };
  if (matches.length === 1 && validWorkId(matches[0]?.id)) return { kind: 'verified', work: matches[0] };
  if (saved.pendingInsert) return { kind: 'pending' };
  return { kind: saved.remoteId ? 'missing' : 'new' };
}

export function publishView(ctx) {
  const box = el('div', { class: 'view' }, el('p', { class: 'hint', text: '로그인 상태 확인 중…' }));
  render(ctx, box).catch((e) => box.replaceChildren(el('p', { class: 'form-error', text: e.message })));
  return box;
}

async function render(ctx, box) {
  if (!api.getClient()) {
    box.replaceChildren(el('p', { class: 'form-error', text: '서버에 연결할 수 없어요. 인터넷 연결을 확인하고 새로고침해 주세요.' }));
    return;
  }
  const me = await api.getMe();
  if (!me.user || !me.profile) {
    box.replaceChildren(
      el('p', { class: 'view-intro', text: '작품을 사이트에 올리려면 로그인이 필요해요. 쓰던 글은 이 브라우저에 저장되어 있으니 걱정 마세요.' }),
      el('a', { class: 'btn primary big', href: `account.html?next=${encodeURIComponent(ctx.returnTo ?? 'write.html')}`, text: me.user ? '가입 마무리하러 가기' : '로그인하러 가기' }),
    );
    return;
  }
  const story = ctx.story;
  const entry = key(story);
  await publishing.get(entry);
  const saved = ctx.storage.get(entry, {});
  let status;
  try {
    status = await inspectPublication(story, saved, me.user.id);
  } catch {
    status = { kind: 'unknown' };
  }
  if (box.isConnected) form(ctx, box, me, story, saved, status);
}

function form(ctx, box, me, story, saved, initialStatus) {
  const storage = ctx.storage;
  const entry = key(story);
  let publishState = initialStatus;
  const resolved = publishState.work;
  let paused = wasPausedHere(storage, resolved);
  const plain = plainEpisodes(story) !== null;
  const s = {
    remoteId: resolved?.id ?? saved.remoteId ?? null,
    baseRevision: saved.baseRevision ?? null, archived: saved.archived === true,
    pendingInsert: Boolean(saved.pendingInsert && !resolved),
    passwordPending: saved.passwordPending === true,
    format: plain ? 'general' : saved.format ?? resolved?.format ?? suggestFormat(story),
    genres: initialPublishGenres(saved, story.meta, resolved),
    installmentMode: normalizeInstallmentMode(plain
      ? story.meta.installmentMode
      : saved.installmentMode ?? resolved?.installment_mode ?? story.meta.installmentMode),
    readingMode: initialReadingRecommendation(saved, story.meta, resolved),
    visibility: (paused ? 'private' : resolved?.visibility ?? saved.visibility) === 'private' ? 'private' : 'public',
    hadPassword: !paused && Boolean(saved.hadPassword),
    coverPath: Object.hasOwn(saved, 'coverPath') ? saved.coverPath : resolved?.cover_path ?? null,
    coverSource: saved.coverSource ?? resolved?.cover_source ?? '',
    appearance: (saved.appearance ?? resolved?.appearance) === 'described' ? 'described' : 'none',
    links: (Array.isArray(saved.links) ? saved.links : Array.isArray(resolved?.links) ? resolved.links : []).slice(0, MAX_LINKS),
    commentsOff: (saved.commentsOff ?? resolved?.comments_off) === true,
  };
  const remember = () => {
    // A tab that existed before another tab opened the latest revision must not
    // reactivate an archived manuscript when it saves publication preferences.
    const stored = storage.get(entry, {});
    if (stored.archived) s.archived = true;
    return storage.set(entry, { ...s });
  };
  if (resolved && (saved.remoteId !== resolved.id || saved.pendingInsert)) remember();
  let newCover = null; // 새로 고른 표지 파일
  let password = '';

  const serialGuide = el('div', { 'aria-live': 'polite' });
  const showSerialGuide = () => {
    const guide = serialPublishGuide(story, s.installmentMode);
    serialGuide.hidden = !guide;
    serialGuide.replaceChildren();
    if (!guide) return;
    if (guide.warn) serialGuide.append(el('p', { class: 'hint' },
      el('strong', { text: '분기 장면도 회차 목록에 나와요. ' }),
      '선택하지 않은 장면의 제목도 공개되고, 엔딩 카드 대신 회차 끝 화면이 나와요. 지금 분기와 엔딩을 그대로 보여주려면 단편을 선택하세요.'));
    const list = el('ul', { class: 'issues' },
      ...guide.episodes.map(({ no, title }) => el('li', { text: title === `${no}화` ? title : `${no}화 · ${title}` })));
    serialGuide.append(fold(`독자에게 보이는 회차 목록 · ${guide.episodes.length}화`, list));
  };
  showSerialGuide();

  const checkStatus = el('div', { 'aria-live': 'polite' });
  let errors = [];
  const checkMode = () => {
    errors = checkStory(withInstallmentMode(story, s.installmentMode)).issues.filter((i) => i.level === 'error');
    checkStatus.replaceChildren();
    if (errors.length) checkStatus.append(el('section', { class: 'card check-summary bad' },
      el('strong', { text: `발행 전에 고칠 곳이 ${errors.length}개 있어요.` }),
      el('p', { class: 'hint', text: errors[0].message }),
      plain ? null : el('button', { class: 'btn small', type: 'button', text: '검사 탭 보기', onclick: () => ctx.go('check') })));
  };
  checkMode();

  // ── 형식·장르 ──
  const genreNote = el('small', { class: 'hint' });
  let importedGenres = !Array.isArray(saved.genres) && !resolved && !saved.remoteId && s.genres.length > 0;
  const updateGenreNote = () => {
    genreNote.textContent = `${s.genres.length} / ${MAX_GENRES}개 골랐어요.${importedGenres ? ' 원고에 지정된 장르를 가져왔어요.' : ''}`;
  };
  updateGenreNote();
  // 장르: 눌러서 켜고 끄는 단추
  const genreChips = (genres) => genres.map((g) => {
    const chip = el('button', { class: 'chip', type: 'button', 'aria-pressed': String(s.genres.includes(g)), text: g });
    chip.addEventListener('click', () => {
      const on = s.genres.includes(g);
      if (!on && s.genres.length >= MAX_GENRES) {
        toast(`장르는 ${MAX_GENRES}개까지 고를 수 있어요`);
        return;
      }
      s.genres = on ? s.genres.filter((x) => x !== g) : [...s.genres, g];
      importedGenres = false;
      chip.setAttribute('aria-pressed', String(!on));
      updateGenreNote();
      remember();
    });
    return chip;
  });
  const fanWork = FAN_CATEGORIES.includes(story.meta.category);
  const genreBoxes = el('div', { class: 'chip-wrap', role: 'group', 'aria-label': '장르' },
    genreChips(fanWork ? GENRES.filter((g) => g !== 'BL' && g !== 'GL') : GENRES));
  const fanChips = fanWork ? el('div', { class: 'chip-wrap', role: 'group', 'aria-label': '2차 창작 탭' },
    genreChips(['BL', 'GL'])) : null;

  // ── 공개 범위 ──
  const pwInput = el('input', { type: 'password', autocomplete: 'new-password', maxlength: 50, placeholder: s.hadPassword ? '비워 두면 지금 비밀번호 그대로' : '4~50자' });
  pwInput.addEventListener('input', () => { password = pwInput.value; });
  const pwField = field('비밀번호', pwInput, '비밀번호를 아는 사람만 읽을 수 있어요. 독자에게 주소와 비밀번호를 따로 알려 주세요.');
  const syncPw = () => { pwField.hidden = s.visibility !== 'private'; };
  syncPw();
  const visibility = el('div', { class: 'option-cards', role: 'radiogroup', 'aria-label': '공개 범위' },
    [['public', '🌐 공개', '첫 화면 목록에 보여요'], ['private', '🔒 비공개', '주소 + 비밀번호를 아는 사람만']].map(([value, label, desc]) => {
      const input = el('input', { type: 'radio', name: 'visibility', value, checked: s.visibility === value });
      input.addEventListener('change', () => { s.visibility = value; syncPw(); remember(); });
      return el('label', { class: 'option-card' }, input, el('strong', { text: label }), el('small', { text: desc }));
    }),
  );

  // ── 다 읽은 뒤: 엔딩 카드 / 작가의 말 (원고에 저장) ──
  const note = cleanAfterword(story.meta.afterword) ?? { on: false, text: '' };
  const saveNote = () => {
    const next = cleanAfterword(note);
    if (next) story.meta.afterword = next;
    else delete story.meta.afterword;
    ctx.changed?.();
  };
  const noteInput = el('textarea', { rows: 8, maxlength: AFTERWORD_MAX, placeholder: '비하인드, 후기, 독자에게 하고 싶은 말을 자유롭게 써 보세요.' }, note.text);
  noteInput.addEventListener('input', () => { note.text = noteInput.value; saveNote(); });
  const noteField = field('작가의 말', noteInput, '줄바꿈은 쓴 그대로 보여요. 고친 뒤에는 다시 올려야 독자에게 보여요.');
  noteField.hidden = !note.on;
  const finishCards = el('div', { class: 'option-cards', role: 'radiogroup', 'aria-label': '다 읽은 뒤 화면' },
    [[false, '엔딩', '엔딩 제목과 도감이 보여요'], [true, '작가의 말', '엔딩 대신 후기·비하인드가 보여요']].map(([on, label, desc]) => {
      const input = el('input', { type: 'radio', name: 'finish-screen', value: on ? 'note' : 'ending', checked: note.on === on });
      input.addEventListener('change', () => { note.on = on; noteField.hidden = !on; saveNote(); });
      return el('label', { class: 'option-card' }, input, el('strong', { text: label }), el('small', { text: desc }));
    }));

  // ── 표지 ──
  const preview = el('div', { class: 'cover-preview' });
  const showPreview = () => {
    preview.replaceChildren();
    const src = newCover ? URL.createObjectURL(newCover) : api.coverUrl(s.coverPath);
    if (!src) return preview.append(el('div', { class: 'cover-empty', 'aria-hidden': 'true', text: '표지 없음' }), el('small', { class: 'hint', text: '없어도 괜찮아요. 목록에는 제목 첫 글자로 보여요.' }));
    preview.append(
      el('img', { src, alt: '표지 미리보기', referrerpolicy: 'no-referrer' }),
      el('button', { class: 'btn small ghost', type: 'button', text: '표지 빼기', onclick: () => {
        newCover = null;
        s.coverPath = null;
        fileInput.value = '';
        showPreview();
      } }),
    );
  };
  const fileInput = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', class: 'visually-hidden' });
  const fileButton = el('label', { class: 'btn small file-btn' }, fileInput, el('span', { text: '🖼 이미지 고르기' }));
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0] ?? null;
    const problem = file && validateCoverFile(file);
    if (problem) {
      toast(problem);
      fileInput.value = '';
      return;
    }
    newCover = file;
    showPreview();
  });
  showPreview();
  const source = selectBox(
    [{ value: '', label: '출처를 골라 주세요' }, ...Object.entries(COVER_SOURCES).map(([value, label]) => ({ value, label }))],
    s.coverSource, (v) => { s.coverSource = v; remember(); },
  );

  // ── 결과·버튼 ──
  const result = el('div', { class: 'publish-result', 'aria-live': 'polite' });
  const problems = el('ul', { class: 'issues', 'aria-live': 'polite', tabindex: '-1' });
  const publishBtn = el('button', { class: 'btn primary big', type: 'button' });
  const unpublishArea = el('div', { class: 'publish-unpublish', hidden: true });
  const needsSync = () => s.archived || publicationLink(storage, story.meta.id).archived === true ||
    (publishState.kind === 'verified' && publicationNeedsSync(s, publishState.work));
  const publishReady = () => !needsSync() && (publishState.kind === 'new' || publishState.kind === 'verified');
  function reflect() {
    const busy = publishing.has(entry);
    publishBtn.disabled = busy || Boolean(errors.length) || !publishReady();
    publishBtn.textContent = busy ? '올리는 중…' : publishState.kind === 'verified'
      ? paused ? '같은 작품 다시 발행하기' : '고친 내용 다시 올리기' : publishState.kind === 'new' ? '사이트에 올리기' : '서버 확인 후 올리기';
    showPublication(result, publishState, s, () => ctx.refresh(), paused);
    if (needsSync()) {
      const button = el('button', { class: 'btn primary', type: 'button', text: '최신 발행 원고 열기' });
      button.addEventListener('click', async () => {
        button.disabled = true;
        try { location.href = await openOwnedPublicationDraft(api, storage, s.remoteId, me.user.id); }
        catch (e) { showProblem(e.message); button.disabled = false; }
      });
      result.append(el('section', { class: 'card check-summary', role: 'status' },
        el('strong', { text: '다른 기기의 발행 내용이 더 최신이에요.' }),
        el('p', { class: 'hint', text: '이전 원고는 내 글 목록에 보관돼요. 최신 발행 원고를 열어 이어서 수정해 주세요.' }), button));
    }
    unpublishArea.hidden = publishState.kind !== 'verified' || paused || busy || needsSync();
    unpublishArea.replaceChildren();
    if (publishState.kind === 'verified' && !paused && !busy && !needsSync()) {
      unpublishArea.append(
        el('p', { class: 'hint', text: '발행을 취소해도 원고와 작품 주소는 그대로 남아요. 비공개 작품의 읽기 비밀번호는 해제됩니다.' }),
        confirmButton({
          label: '발행 취소', confirmLabel: '독자에게 숨기기 확인', className: 'btn ghost',
        onConfirm: async () => {
          if (publishing.has(entry)) return;
          let done;
          const pending = new Promise((resolve) => { done = resolve; });
          publishing.set(entry, pending);
          reflect();
          try {
            const work = await pausePublication(api, storage, s.remoteId, me.user.id, s.baseRevision);
            s.baseRevision = work.updated_at;
            publishState = { kind: 'verified', work };
            paused = true;
            Object.assign(s, { visibility: 'private', hadPassword: false, passwordPending: false });
            visibility.querySelector('input[value="private"]').checked = true;
            password = pwInput.value = '';
            pwInput.placeholder = '4~50자';
            syncPw();
            remember();
            toast('발행을 취소했어요. 원고와 작품 주소는 유지돼요.');
          } catch (e) {
            toast(e.message);
          } finally {
            publishing.delete(entry);
            done();
            reflect();
          }
        },
      }));
    }
  }
  const showProblem = (...messages) => {
    problems.replaceChildren(...messages.map((m) => el('li', { class: 'issue error', text: m })));
    problems.focus();
  };

  publishBtn.addEventListener('click', async () => {
    if (publishing.has(entry) || publishBtn.disabled) return;
    if (!publishReady()) { reflect(); return; }
    problems.replaceChildren();
    const prior = publishState.work;
    const isNew = !prior;
    const chosenCover = newCover;
    const chosenPassword = password;
    const oldCover = prior?.cover_path ?? null;
    const hadPassword = s.hadPassword;
    const pwProblem = s.visibility === 'private' && chosenPassword ? validatePassword(chosenPassword) : null;
    const { errors: rowErrors, row } = buildWorkRow(story, {
      ...s, hadPassword: hadPassword && !s.passwordPending, password: chosenPassword, hasNewCover: Boolean(chosenCover), isNew,
    });
    const all = pwProblem ? [pwProblem, ...rowErrors] : rowErrors;
    if (all.length) return showProblem(...all);

    let release;
    const pending = new Promise((resolve) => { release = resolve; });
    publishing.set(entry, pending);
    reflect();
    let uploaded = null;
    let writeStarted = false;
    let rowSaved = false;
    try {
      if (chosenCover) {
        uploaded = await api.uploadCover(me.user.id, chosenCover);
        row.cover_path = uploaded;
      }
      if (isNew) {
        // 응답이 끊겨도 결과를 확인하기 전까지 같은 원고를 새 작품으로 다시 올리지 않아요.
        s.pendingInsert = true;
        if (row.visibility === 'private') s.passwordPending = true;
        remember();
      }
      writeStarted = true;
      const savedRow = isNew ? await api.insertWork(row) : await api.updateWork(prior.id, row, { userId: me.user.id, updatedAt: prior.updated_at });
      if (!validWorkId(savedRow?.id) || (!isNew && savedRow.id !== prior.id)) {
        if (!isNew && !savedRow) {
          publishState = { kind: 'unknown' };
          showProblem('다른 곳에서 수정했거나 발행을 취소했어요. 서버 상태를 다시 확인해 주세요.');
          return;
        }
        throw new Error('서버에서 발행 결과를 확인하지 못했어요.');
      }
      rowSaved = true;
      const id = savedRow.id;
      const verified = {
        id, title: row.title, visibility: row.visibility, cover_path: row.cover_path,
        blinded: prior?.blinded, updated_at: savedRow.updated_at,
        reading_mode: row.story.meta.readingMode ?? null,
      };
      publishState = { kind: 'verified', work: verified };
      paused = false;
      forgetPause(storage, id);
      Object.assign(s, { remoteId: id, baseRevision: savedRow.updated_at, archived: false, pendingInsert: false, coverPath: row.cover_path, coverSource: row.cover_source ?? '' });
      s.passwordPending = row.visibility === 'private' && Boolean(chosenPassword);
      // 비밀번호 요청 실패나 새로고침이 있어도, 성공한 서버 작품 ID를 먼저 저장해요.
      remember();
      if (newCover === chosenCover) { newCover = null; fileInput.value = ''; }
      showPreview();

      if (row.visibility === 'private' && chosenPassword) {
        await api.setWorkPassword(id, chosenPassword);
        s.hadPassword = true;
        s.passwordPending = false;
      } else if (row.visibility === 'public' && hadPassword) {
        await api.setWorkPassword(id, '');
        s.hadPassword = false;
      }
      if (oldCover && oldCover !== row.cover_path) await api.removeCover(oldCover).catch(() => {});
      if (password === chosenPassword) { password = ''; pwInput.value = ''; }
      remember();
      pwInput.placeholder = s.hadPassword ? '비워 두면 지금 비밀번호 그대로' : '4~50자';
      toast(isNew ? '작품을 올렸어요. 위에서 열거나 주소를 복사할 수 있어요.' : '고친 내용을 올렸어요.');
    } catch (e) {
      if (rowSaved) {
        if (s.passwordPending) pwInput.placeholder = '비밀번호를 입력하고 다시 올려 주세요';
        showProblem(`작품은 이미 올라갔어요. ${s.passwordPending ? '비밀번호 설정을 마치려면 현재 작품에 다시 올려 주세요.' : '일부 설정을 마치지 못했어요.'} ${e.message}`);
      } else if (writeStarted && !isDefiniteWriteRejection(e)) {
        try { publishState = await inspectPublication(story, s, me.user.id); }
        catch { publishState = { kind: 'unknown' }; }
        if (publishState.kind === 'verified') {
          const work = publishState.work;
          paused = wasPausedHere(storage, work);
          if (work.visibility !== prior?.visibility) {
            s.visibility = work.visibility;
            s.hadPassword = false;
            s.passwordPending = false;
            visibility.querySelector(`input[value="${s.visibility}"]`).checked = true;
            syncPw();
          }
          s.remoteId = work.id;
          s.pendingInsert = false;
          s.coverPath = work.cover_path;
          if (uploaded && uploaded === work.cover_path) {
            if (newCover === chosenCover) { newCover = null; fileInput.value = ''; }
            showPreview();
          }
          remember();
          showProblem(isNew ? '서버에 올라간 작품 주소를 찾았어요. 새 작품으로 다시 올리지 않았어요.' : '현재 작품은 확인했지만 이번 수정이 반영됐는지는 확인하지 못했어요.');
        } else {
          showProblem('발행 요청의 결과가 확인되지 않았어요. 위에서 서버 상태부터 다시 확인해 주세요.');
        }
      } else {
        if (isNew && writeStarted) {
          s.pendingInsert = false;
          s.passwordPending = false;
          remember();
        }
        if (uploaded) await api.removeCover(uploaded).catch(() => {});
        showProblem(e.message);
      }
    } finally {
      publishing.delete(entry);
      release();
      reflect();
      if (publishState.kind === 'verified' && rowSaved && !problems.children.length && result.isConnected) {
        result.querySelector('a')?.focus({ preventScroll: true });
        result.scrollIntoView({ block: 'start' });
      }
    }
  });

  box.replaceChildren(...[
    result,
    el('p', { class: 'view-intro', text: `${me.profile.nickname} 님으로 올려요. 작가 이름은 사이트 닉네임으로 보여요.` }),
    checkStatus,
    el('section', { class: 'card' },
      el('h2', { class: 'section-title', text: '분류' }),
      el('dl', { class: 'meta-list' },
        el('dt', { text: '분류' }), el('dd', { text: CATEGORIES[story.meta.category] ?? CATEGORIES.original }),
        fanWork ? [el('dt', { text: '원작' }), el('dd', { text: normalizeFandom(story.meta.fandom) || '(안 씀) 작품 정보 탭에서 쓸 수 있어요' })] : null,
        el('dt', { text: '지뢰 태그' }), el('dd', { text: (story.meta.warnings ?? []).join(', ') || '없음' }),
      ),
      el('button', { class: 'btn small', type: 'button', text: '작품 정보 탭에서 바꾸기', onclick: () => ctx.go('info') }),
      plain ? el('p', { class: 'hint', text: '일반 글 · 스크롤 읽기' }) : field('형식', selectBox(Object.entries(FORMATS).map(([value, label]) => ({ value, label })), s.format, (v) => { s.format = v; remember(); }),
        '선택지가 있으면 인터랙티브, 쭉 읽는 글이면 일반이에요.'),
      plain ? (s.installmentMode === 'standalone' ? null : el('p', { class: 'hint', text: s.installmentMode === 'complete' ? '완결 연재 · 스크롤 읽기' : '연재 중 · 스크롤 읽기' })) : field('읽기 방식', selectBox(Object.entries(INSTALLMENT_MODES).map(([value, label]) => ({ value, label })), s.installmentMode, (value) => {
        s.installmentMode = normalizeInstallmentMode(value);
        remember();
        checkMode();
        showSerialGuide();
        reflect();
      }), '연재는 장면 하나가 한 화예요. 새 화는 장면을 추가한 뒤 같은 작품에 다시 발행하세요. 단편으로 바꾸면 기존 엔딩 카드가 돌아와요.'),
      serialGuide,
      field('드림주 외모 묘사', selectBox(Object.entries(APPEARANCES).map(([value, label]) => ({ value, label })), s.appearance, (v) => { s.appearance = v; remember(); }),
        '독자가 거르기에서 "외모 묘사 없음"만 골라 볼 수 있어요.'),
      el('span', { class: 'ed-label', text: `장르 (최대 ${MAX_GENRES}개)` }),
      genreBoxes,
      fanWork ? el('span', { class: 'ed-label', text: '2차 창작 탭' }) : null,
      fanChips,
      fanWork ? el('small', { class: 'hint', text: story.meta.category === 'dream'
        ? '드림 탭에는 자동으로 보여요. BL·GL은 함께 고를 수 있고, 장르 개수에 포함돼요.'
        : '2차 전체에는 자동으로 보여요. BL·GL은 함께 고를 수 있고, 장르 개수에 포함돼요. 드림 탭에 올리려면 작품 분류를 드림으로 골라 주세요.' }) : null,
      genreNote,
    ),
    plain ? null : el('section', { class: 'card' },
      el('h2', { class: 'section-title', text: '다 읽은 뒤' }),
      finishCards,
      noteField,
    ),
    el('section', { class: 'card' },
      el('h2', { class: 'section-title', text: '공개 범위' }),
      visibility,
      pwField,
    ),
    el('section', { class: 'card' },
      el('h2', { class: 'section-title', text: '읽기 화면 추천' }),
      field('권장 모드', selectBox([
        { value: 'none', label: '추천 안 함' },
        { value: 'dark', label: '다크 모드 추천' },
        { value: 'light', label: '라이트 모드 추천' },
      ], s.readingMode, (v) => { s.readingMode = v; remember(); }),
      '독자가 읽기 전에 권장 모드로 바꾸거나 지금 화면으로 읽을 수 있어요. 사이트 전체 설정은 바뀌지 않아요.'),
    ),
    el('section', { class: 'card' },
      el('h2', { class: 'section-title', text: '독자와 소통' }),
      el('label', { class: 'check' },
        el('input', { type: 'checkbox', checked: s.commentsOff, onchange: (e) => { s.commentsOff = e.target.checked; remember(); } }),
        el('span', { text: commentsOffCopy(plain).publish })),
      el('span', { class: 'ed-label', text: `작가 링크 (선택, ${MAX_LINKS}개까지)${plain ? ' · 글 아래에 보여요' : ' — 엔딩 화면에 보여요'}` }),
      ...Array.from({ length: MAX_LINKS }, (_, i) => {
        const cur = () => s.links[i] ?? { label: '', url: '' };
        const save = (patch) => {
          s.links[i] = { ...cur(), ...patch };
          s.links = s.links.map((l) => l ?? { label: '', url: '' });
          remember();
        };
        return el('div', { class: 'row-tools link-row' },
          el('input', { type: 'text', maxlength: LINK_LABEL_MAX, placeholder: '이름 (예: X)', 'aria-label': `링크 ${i + 1} 이름`, value: cur().label, oninput: (e) => save({ label: e.target.value }) }),
          el('input', { type: 'url', maxlength: 300, placeholder: 'https://', 'aria-label': `링크 ${i + 1} 주소`, value: cur().url, inputmode: 'url', oninput: (e) => save({ url: e.target.value }) }));
      }),
      el('small', { class: 'hint', text: 'X·포스타입·후원 페이지 등. https:// 주소만 넣을 수 있어요.' }),
    ),
    el('section', { class: 'card' },
      el('h2', { class: 'section-title', text: '표지 (선택)' }),
      preview,
      el('div', { class: 'row-tools' }, fileButton, el('small', { class: 'hint', text: 'JPG·PNG·WEBP, 2MB 이하' })),
      field('이미지 출처 (표지가 있으면 필수)', source, 'AI로 만든 그림은 꼭 「AI 생성」을 골라 주세요. 독자가 AI 이미지를 숨길 수 있어요.'),
    ),
    problems,
    publishBtn,
    unpublishArea,
  ].filter(Boolean)); // replaceChildren은 null을 "null" 글자로 넣어서 빼 줌
  reflect();
}

function showPublication(result, status, draft, onRetry, paused) {
  const work = status.work;
  const url = work && verifiedWorkUrl(work.id, location.href);
  if (!url) {
    const titles = {
      new: '아직 사이트에 올리지 않았어요',
      unknown: '지금은 발행 상태를 확인할 수 없어요',
      missing: '연결된 작품을 찾지 못했어요',
      pending: '보낸 발행 요청을 확인하고 있어요',
      ambiguous: '이 원고에 연결된 작품이 여러 개예요',
    };
    const notes = {
      new: '아래에서 발행하면 여기에 작품 열기와 주소 복사가 나타나요.',
      unknown: '네트워크를 확인하고 서버에서 다시 확인해 주세요. 중복을 막기 위해 지금은 새 발행을 기다려요.',
      missing: '내 작품에서 기존 작품이 있는지 확인해 주세요. 같은 원고를 새 작품으로 자동 등록하지 않아요.',
      pending: '중복으로 올라가지 않게 새 요청은 보내지 않아요. 잠시 뒤 서버 상태를 확인해 주세요.',
      ambiguous: '다른 작품에 덮어쓰지 않도록 멈췄어요. 내 작품 목록에서 확인해 주세요.',
    };
    result.replaceChildren(el('section', { class: 'card publish-status' },
      el('h2', { class: 'section-title', text: titles[status.kind] ?? titles.unknown }),
      el('p', { class: 'hint', text: notes[status.kind] ?? notes.unknown }),
      status.kind !== 'new' ? el('div', { class: 'row-tools publish-status-actions' },
        el('button', { class: 'btn small', type: 'button', text: '서버에서 다시 확인', onclick: onRetry }),
        el('a', { class: 'btn small ghost', href: 'account.html', text: '내 작품 보기' })) : null));
    return;
  }
  const isPrivate = work.visibility === 'private';
  const lastPublished = work.updated_at ? formatDate(work.updated_at) : '';
  const title = paused ? '발행을 취소했어요' : work.blinded ? '사이트에 올렸어요 · 목록에서 숨겨짐'
    : isPrivate ? '비공개로 올렸어요' : '공개로 올렸어요';
  const input = el('input', { type: 'url', readonly: true, value: url, 'aria-label': '작품 주소' });
  const copy = el('button', { class: 'btn small', type: 'button', text: '주소 복사', onclick: async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast('주소를 복사했어요.');
    } catch {
      input.focus({ preventScroll: true });
      input.select();
      toast('주소를 선택했어요. 복사해 주세요.');
    }
  } });
  result.replaceChildren(el('section', { class: 'card check-summary good publish-status' },
    el('h2', { class: 'section-title', text: title }),
    work.title ? el('p', { class: 'publish-status-title', text: work.title }) : null,
    el('div', { class: 'row-tools publish-status-actions' },
      el('a', { class: 'btn primary small', href: url, target: '_blank', rel: 'noopener noreferrer', text: '작품 열기' }),
      copy),
    input,
    paused ? el('p', { class: 'hint', text: '지금은 독자가 열 수 없어요. 공개 범위를 고르고 다시 발행하면 같은 주소를 사용해요.' }) : draft.passwordPending && isPrivate
      ? el('p', { class: 'hint publish-status-caution', text: '주소는 생겼지만 비밀번호 설정을 확인하지 못했어요. 비밀번호를 입력하고 이 작품에 다시 올려 주세요.' })
      : isPrivate ? el('p', { class: 'hint', text: '독자는 작품 주소와 비밀번호가 모두 필요해요.' }) : null,
    lastPublished ? el('small', { class: 'hint', text: `마지막으로 올림: ${lastPublished}` }) : null,
    el('p', { class: 'hint', text: '아래에서 고친 내용이나 공개 범위는 다시 올리기 전까지 이 작품에 반영되지 않아요.' })));
}
