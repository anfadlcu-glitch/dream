/**
 * 발행 탭: 작품을 사이트에 올리기 / 고쳐 올리기 / 내리기
 *
 * 발행 설정(형식·장르·공개 범위·표지)과 "서버의 어떤 작품과 연결됐는지"는
 * 이 브라우저에 editor:publish:<작품 id> 로 저장돼요.
 */
import { el, confirmButton } from '../../reader/dom.js';
import { field, selectBox, toast } from '../ui.js';
import { checkStory } from '../../engine/check.js';
import { CATEGORIES, FORMATS, GENRES, MAX_GENRES, COVER_SOURCES, APPEARANCES } from '../../platform/catalog.js';
import { buildWorkRow, MAX_LINKS, LINK_LABEL_MAX, suggestFormat, validateCoverFile, validatePassword, normalizeFandom } from '../../platform/validate.js';
import * as api from '../../platform/api.js';

const key = (story) => `editor:publish:${story.meta.id}`;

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
      el('a', { class: 'btn primary big', href: `account.html?next=${encodeURIComponent(ctx.returnTo ?? '/editor.html')}`, text: me.user ? '가입 마무리하러 가기' : '로그인하러 가기' }),
    );
    return;
  }
  form(ctx, box, me);
}

function form(ctx, box, me) {
  const story = ctx.story;
  const storage = ctx.storage;
  const saved = storage.get(key(story), {});
  const s = {
    remoteId: saved.remoteId ?? null,
    format: saved.format ?? suggestFormat(story),
    genres: Array.isArray(saved.genres) ? saved.genres : [],
    visibility: saved.visibility === 'private' ? 'private' : 'public',
    hadPassword: Boolean(saved.hadPassword),
    coverPath: saved.coverPath ?? null,
    coverSource: saved.coverSource ?? '',
    appearance: saved.appearance === 'described' ? 'described' : 'none',
    links: Array.isArray(saved.links) ? saved.links.slice(0, MAX_LINKS) : [],
    commentsOff: saved.commentsOff === true,
  };
  const remember = () => storage.set(key(story), { ...s });
  let newCover = null; // 새로 고른 표지 파일
  let password = '';

  const { issues } = checkStory(story);
  const errors = issues.filter((i) => i.level === 'error');

  // ── 형식·장르 ──
  const genreNote = el('small', { class: 'hint' });
  const updateGenreNote = () => { genreNote.textContent = `${s.genres.length} / ${MAX_GENRES}개 골랐어요`; };
  updateGenreNote();
  // 장르: 눌러서 켜고 끄는 단추
  const genreBoxes = el('div', { class: 'chip-wrap', role: 'group', 'aria-label': '장르' }, GENRES.map((g) => {
    const chip = el('button', { class: 'chip', type: 'button', 'aria-pressed': String(s.genres.includes(g)), text: g });
    chip.addEventListener('click', () => {
      const on = s.genres.includes(g);
      if (!on && s.genres.length >= MAX_GENRES) {
        toast(`장르는 ${MAX_GENRES}개까지 고를 수 있어요`);
        return;
      }
      s.genres = on ? s.genres.filter((x) => x !== g) : [...s.genres, g];
      chip.setAttribute('aria-pressed', String(!on));
      updateGenreNote();
      remember();
    });
    return chip;
  }));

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
  const result = el('div', { class: 'publish-result' });
  const problems = el('ul', { class: 'issues' });
  const publishBtn = el('button', { class: 'btn primary big', type: 'button', text: s.remoteId ? '고친 내용 다시 올리기' : '사이트에 올리기' });
  if (errors.length) publishBtn.disabled = true;
  if (s.remoteId) showLink(result, s);

  publishBtn.addEventListener('click', async () => {
    problems.replaceChildren();
    const isNew = !s.remoteId;
    const pwProblem = s.visibility === 'private' && password ? validatePassword(password) : null;
    const { errors: rowErrors, row } = buildWorkRow(story, {
      ...s, password, hasNewCover: Boolean(newCover), isNew,
    });
    const all = pwProblem ? [pwProblem, ...rowErrors] : rowErrors;
    if (all.length) {
      problems.replaceChildren(...all.map((m) => el('li', { class: 'issue error', text: `⛔ ${m}` })));
      return;
    }
    publishBtn.disabled = true;
    publishBtn.textContent = '올리는 중…';
    const oldCover = saved.coverPath ?? null;
    let uploaded = null;
    try {
      if (newCover) {
        uploaded = await api.uploadCover(me.user.id, newCover);
        row.cover_path = uploaded;
      }
      let id = s.remoteId;
      if (id) {
        const updated = await api.updateWork(id, row);
        if (!updated) id = null; // 서버에서 지워졌으면 새로 올림
      }
      if (!id) id = (await api.insertWork(row)).id;

      if (s.visibility === 'private' && password) {
        await api.setWorkPassword(id, password);
        s.hadPassword = true;
      } else if (s.visibility === 'public' && s.hadPassword) {
        await api.setWorkPassword(id, ''); // 공개로 바꾸면 비밀번호는 지움
        s.hadPassword = false;
      }
      // 바뀐 표지라면 예전 표지 파일은 정리
      if (oldCover && oldCover !== row.cover_path) await api.removeCover(oldCover);

      Object.assign(s, { remoteId: id, coverPath: row.cover_path, coverSource: row.cover_source ?? '' });
      saved.coverPath = s.coverPath;
      newCover = null;
      fileInput.value = '';
      password = '';
      pwInput.value = '';
      remember();
      toast(isNew ? '올렸어요!' : '다시 올렸어요!');
      ctx.refresh();
    } catch (e) {
      if (uploaded) await api.removeCover(uploaded);
      problems.replaceChildren(el('li', { class: 'issue error', text: `⛔ ${e.message}` }));
      publishBtn.disabled = false;
      publishBtn.textContent = s.remoteId ? '고친 내용 다시 올리기' : '사이트에 올리기';
    }
  });

  const unpublish = s.remoteId ? confirmButton({
    label: '사이트에서 내리기', confirmLabel: '독자가 더 이상 못 읽어요. 정말?', className: 'btn ghost',
    onConfirm: async () => {
      try {
        const gone = await api.deleteWork(s.remoteId);
        if (gone?.cover_path) await api.removeCover(gone.cover_path);
        storage.remove(key(story));
        toast('사이트에서 내렸어요 (에디터의 글은 그대로예요)');
        ctx.refresh();
      } catch (e) {
        toast(e.message);
      }
    },
  }) : null;

  box.replaceChildren(...[
    el('p', { class: 'view-intro', text: `${me.profile.nickname} 님으로 올려요. 작가 이름은 사이트 닉네임으로 보여요.` }),
    errors.length
      ? el('section', { class: 'card check-summary bad' },
        el('strong', { text: `검사에서 꼭 고쳐야 할 문제가 ${errors.length}개 있어서 아직 올릴 수 없어요.` }),
        el('button', { class: 'btn small', type: 'button', text: '검사 탭 보기', onclick: () => ctx.go('check') }))
      : null,
    result,
    el('section', { class: 'card' },
      el('h2', { class: 'section-title', text: '분류' }),
      el('dl', { class: 'meta-list' },
        el('dt', { text: '분류' }), el('dd', { text: CATEGORIES[story.meta.category] ?? CATEGORIES.original }),
        ['fanfic', 'dream'].includes(story.meta.category) ? [el('dt', { text: '원작' }), el('dd', { text: normalizeFandom(story.meta.fandom) || '(안 씀) 작품 정보 탭에서 쓸 수 있어요' })] : null,
        el('dt', { text: '지뢰 태그' }), el('dd', { text: (story.meta.warnings ?? []).join(', ') || '없음' }),
      ),
      el('button', { class: 'btn small', type: 'button', text: '작품 정보 탭에서 바꾸기', onclick: () => ctx.go('info') }),
      field('형식', selectBox(Object.entries(FORMATS).map(([value, label]) => ({ value, label })), s.format, (v) => { s.format = v; remember(); }),
        '선택지가 있으면 인터랙티브, 쭉 읽는 글이면 일반이에요.'),
      field('드림주 외모 묘사', selectBox(Object.entries(APPEARANCES).map(([value, label]) => ({ value, label })), s.appearance, (v) => { s.appearance = v; remember(); }),
        '독자가 거르기에서 "외모 묘사 없음"만 골라 볼 수 있어요.'),
      el('span', { class: 'ed-label', text: `장르 (최대 ${MAX_GENRES}개)` }),
      genreBoxes,
      genreNote,
    ),
    el('section', { class: 'card' },
      el('h2', { class: 'section-title', text: '공개 범위' }),
      visibility,
      pwField,
    ),
    el('section', { class: 'card' },
      el('h2', { class: 'section-title', text: '독자와 소통' }),
      el('label', { class: 'check' },
        el('input', { type: 'checkbox', checked: s.commentsOff, onchange: (e) => { s.commentsOff = e.target.checked; remember(); } }),
        el('span', { text: '댓글 끄기 (독자는 비공개 응원 쪽지만 보낼 수 있어요)' })),
      el('span', { class: 'ed-label', text: `작가 링크 (선택, ${MAX_LINKS}개까지) — 엔딩 화면에 보여요` }),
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
    unpublish,
  ].filter(Boolean)); // replaceChildren은 null을 "null" 글자로 넣어서 빼 줌
}

function showLink(result, s) {
  const url = new URL(`read.html?id=${s.remoteId}`, location.href).href;
  const copy = el('button', { class: 'btn small', type: 'button', text: '주소 복사', onclick: async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast('주소를 복사했어요');
    } catch {
      linkInput.select();
      toast('주소를 길게 눌러 복사해 주세요');
    }
  } });
  const linkInput = el('input', { type: 'text', readonly: true, value: url, 'aria-label': '작품 주소' });
  result.replaceChildren(el('section', { class: 'card check-summary good' },
    el('strong', { text: s.visibility === 'private' ? '🔒 비공개로 올라가 있어요' : '✅ 사이트에 올라가 있어요' }),
    linkInput,
    el('div', { class: 'row-tools' }, copy, el('a', { class: 'btn small', href: url, target: '_blank', rel: 'noopener', text: '열어 보기' })),
    s.visibility === 'private' ? el('p', { class: 'hint', text: '비밀번호는 주소와 따로 알려 주세요. 주소만 알아서는 못 읽어요.' }) : null,
    el('p', { class: 'hint', text: '글을 고친 뒤에는 아래 버튼으로 다시 올려야 독자에게 보여요.' }),
  ));
}
