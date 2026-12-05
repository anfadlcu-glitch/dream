/**
 * 내 정보 (account.html)
 *   로그인 안 함 → 카카오 · 구글 로그인
 *   로그인 O, 프로필 X → 닉네임 + 만 14세 확인 (= 가입)
 *   다 됨 → 닉네임 바꾸기, 내 작품 관리, 로그아웃
 */
import { el, confirmButton } from '../reader/dom.js';
import { toast, formatDate } from '../editor/ui.js';
import { createStorage } from '../engine/storage.js';
import { importWork } from '../editor/works.js';
import { CATEGORIES } from './catalog.js';
import { validateNickname, safeNext } from './validate.js';
import { siteHeader, inAppNotice } from './header.js';
import { detectInApp } from './inapp.js';
import { finishGoogleLogin } from './google-login.js';
import * as api from './api.js';
import { darkToggle } from '../reader/screens.js';
import { setDark } from '../reader/mode.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
let next = safeNext(params.get('next')); // 구글에서 돌아오면 그때 저장해 둔 값으로 바뀜

function page(me, ...content) {
  const store = createStorage();
  const screen = el('section', { class: 'account-settings', 'aria-label': '화면 설정' }, darkToggle(store.get('settings', {}), ({ dark }) => setDark(store, dark)));
  app.replaceChildren(siteHeader(me), el('main', { class: 'site-main narrow' }, ...content, screen));
}

function loginView(me) {
  const redirect = `${location.origin}${location.pathname}${next ? `?next=${encodeURIComponent(next)}` : ''}`;
  // 구글은 카카오톡·인스타 같은 앱 안 브라우저에서 로그인을 막아요 (구글 정책). 그때는 이유를 먼저 보여 줌
  const inApp = detectInApp(navigator.userAgent).inApp;
  const buttons = [];
  const loginButton = (provider, label) => {
    const button = el('button', { class: `btn big login-btn login-${provider}`, type: 'button', onclick: async () => {
      buttons.forEach((b) => { b.disabled = true; });
      try {
        await api.signInWith(provider, redirect, { next: next ?? '' });
      } catch (e) {
        toast(e.message);
        buttons.forEach((b) => { b.disabled = false; });
      }
    } }, el('span', { class: 'login-logo', 'aria-hidden': 'true' }), el('span', { text: label }));
    buttons.push(button);
    return button;
  };
  page(me,
    inAppNotice({ reason: '이 안에서는 로그인이 막히거나 유지되지 않을 수 있어요. 특히 구글 로그인은 앱 안에서 열리지 않아요.' }),
    el('section', { class: 'login-panel' },
      el('h1', { class: 'login-title', text: '로그인' }),
      el('p', { class: 'login-sub', text: '읽기는 로그인 없이 할 수 있어요. 로그인하면 이런 걸 할 수 있어요.' }),
      el('ul', { class: 'login-why' },
        el('li', { text: '좋아요·북마크·댓글 남기기' }),
        el('li', { text: '내 작품 올리기·고치기' }),
        el('li', { text: '작품 신고하기' }),
      ),
      el('div', { class: 'login-buttons' },
        loginButton('kakao', '카카오로 계속하기'),
        loginButton('google', '구글로 계속하기'),
      ),
      inApp ? el('p', { class: 'form-error', text: '지금은 앱 안 브라우저라 구글 로그인이 막힐 수 있어요. 위 안내대로 외부 브라우저에서 열어 주세요.' }) : null,
      el('p', { class: 'hint', text: '만 14세 이상만 가입할 수 있어요. 카카오·구글의 이름과 사진은 공개되지 않고, 사이트에서 쓸 닉네임을 따로 정해요.' }),
    ),
  );
}

function signupView(me) {
  const nick = el('input', { type: 'text', maxlength: 12, autocomplete: 'off', placeholder: '2~12자 (한글·영어·숫자·_)', 'aria-label': '닉네임' });
  const age = el('input', { type: 'checkbox' });
  const error = el('p', { class: 'form-error', role: 'alert' });
  const submit = el('button', { class: 'btn primary big', type: 'submit', text: '가입 완료' });
  const form = el('form', { class: 'panel form' },
    el('label', { class: 'field' }, el('span', { class: 'field-label', text: '사이트에서 쓸 닉네임' }), nick),
    el('label', { class: 'check' }, age, el('span', { text: '만 14세 이상입니다. (필수)' })),
    error,
    submit,
  );
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const problem = validateNickname(nick.value) ?? (age.checked ? null : '만 14세 이상만 가입할 수 있어요.');
    error.textContent = problem ?? '';
    if (problem) return;
    submit.disabled = true;
    try {
      await api.createProfile(me.user.id, nick.value.trim());
      toast('가입했어요!');
      if (next) location.href = next;
      else render();
    } catch (err) {
      error.textContent = err.code === '23505' ? '이미 누가 쓰고 있는 닉네임이에요.' : err.message;
      submit.disabled = false;
    }
  });
  page(me,
    el('h1', { class: 'screen-title', text: '가입 마무리' }),
    el('p', { class: 'screen-sub', text: `${api.providerLabel(me.user) || ''} 로그인이 됐어요. 사이트에서 쓸 닉네임을 정하면 가입이 끝나요.`.trim() }),
    form,
    el('button', { class: 'btn ghost', type: 'button', text: '로그아웃', onclick: async () => { await api.signOut(); render(); } }),
  );
}

async function profileView(me) {
  const nick = el('input', { type: 'text', maxlength: 12, value: me.profile.nickname, 'aria-label': '닉네임' });
  const save = el('button', { class: 'btn small', type: 'button', text: '바꾸기', onclick: async () => {
    const problem = validateNickname(nick.value);
    if (problem) return toast(problem);
    try {
      await api.updateNickname(me.user.id, nick.value.trim());
      toast('닉네임을 바꿨어요');
      render();
    } catch (err) {
      toast(err.code === '23505' ? '이미 누가 쓰고 있는 닉네임이에요.' : err.message);
    }
  } });

  const list = el('ul', { class: 'my-works' }, el('li', { class: 'hint', text: '불러오는 중…' }));
  const inbox = el('div', { class: 'inbox' });
  page(me,
    next ? el('a', { class: 'btn primary big', href: next, text: '← 원래 보던 곳으로' }) : null,
    el('div', { class: 'profile-head' },
      el('span', { class: 'profile-avatar', 'aria-hidden': 'true', text: Array.from(me.profile.nickname)[0] ?? '?' }),
      el('div', {},
        el('h1', { class: 'screen-title', text: `${me.profile.nickname} 님` }),
        el('p', { class: 'hint', text: api.providerLabel(me.user) ? `${api.providerLabel(me.user)}로 로그인했어요` : '로그인했어요' }),
      ),
    ),
    el('section', { class: 'panel' },
      el('span', { class: 'field-label', text: '닉네임 바꾸기' }),
      el('div', { class: 'inline-row' }, nick, save),
    ),
    el('h2', { class: 'section-title', text: '내가 올린 작품' }),
    list,
    inbox,
    el('a', { class: 'btn', href: 'write.html', text: '글쓰기 (텍스트 에디터)' }),
    el('a', { class: 'btn ghost', href: 'editor.html', text: '고급 연출 모드 (블록 에디터)' }),
    el('button', { class: 'btn ghost logout', type: 'button', text: '로그아웃', onclick: async () => { await api.signOut(); toast('로그아웃했어요'); render(); } }),
  );

  try {
    const works = await api.myWorks(me.user.id);
    list.replaceChildren(...(works.length ? works.map((w) => myWorkItem(w)) : [el('li', { class: 'hint', text: '아직 올린 작품이 없어요. 에디터의 「발행」 탭에서 올릴 수 있어요.' })]));
    if (works.length) fillInbox(inbox, works);
  } catch (e) {
    list.replaceChildren(el('li', { class: 'form-error', text: e.message }));
  }
}

function myWorkItem(w) {
  const badges = [
    el('span', { class: `badge cat-${w.category}`, text: CATEGORIES[w.category] ?? w.category }),
    w.visibility === 'private' ? el('span', { class: 'badge soft', text: '비공개' }) : el('span', { class: 'badge soft', text: '공개' }),
    w.blinded ? el('span', { class: 'badge danger', text: '신고 누적으로 가려짐' }) : null,
  ];
  const item = el('li', { class: 'panel my-work' },
    el('div', { class: 'badges' }, badges),
    el('strong', { class: 'work-title', text: w.title }),
    el('small', { class: 'hint', text: `마지막 수정 ${formatDate(new Date(w.updated_at).getTime())}` }),
    el('div', { class: 'row-tools' },
      el('a', { class: 'btn small', href: `work.html?id=${w.id}`, text: '작품 보기' }),
      el('button', { class: 'btn small', type: 'button', text: '에디터로 가져오기', onclick: async () => {
        try {
          const full = await api.getWork(w.id);
          const result = importWork(createStorage(), full.story);
          if (!result.story) throw new Error(result.errors[0]);
          // 에디터에서 다시 발행하면 이 작품이 업데이트되도록 연결
          createStorage().set(`editor:publish:${result.story.meta.id}`, { remoteId: w.id, visibility: w.visibility, hadPassword: w.visibility === 'private', format: w.format, genres: full.genres, coverPath: full.cover_path, coverSource: full.cover_source, appearance: full.appearance, links: full.links ?? [], commentsOff: full.comments_off === true });
          toast('에디터 목록에 추가했어요');
        } catch (e) {
          toast(e.message);
        }
      } }),
      confirmButton({ label: '삭제', confirmLabel: '되돌릴 수 없어요. 정말?', className: 'btn small ghost', onConfirm: async () => {
        try {
          const gone = await api.deleteWork(w.id);
          if (gone?.cover_path) await api.removeCover(gone.cover_path);
          item.remove();
          toast('삭제했어요');
        } catch (e) {
          toast(e.message);
        }
      } }),
    ),
  );
  return item;
}

/**
 * 응원 보관함 + 막힘 제보 (내 작품에 온 것만. 서버 규칙이 남의 것은 안 줌)
 * 응원 쪽지는 보낸 사람이 안 보여요 (익명)
 */
async function fillInbox(box, works) {
  const titles = new Map(works.map((w) => [w.id, w.title]));
  const titleOf = (id) => titles.get(id) ?? '지운 작품';
  const [notes, stuck] = await Promise.all([api.cheerInbox().catch(() => null), api.stuckReports().catch(() => null)]);

  const noteList = el('ul', { class: 'note-list' });
  for (const n of notes ?? []) {
    const item = el('li', { class: 'panel note' },
      el('p', { class: 'note-meta', text: `${titleOf(n.work_id)} · ${formatDate(new Date(n.created_at).getTime())}` }),
      el('p', { class: 'note-body', text: n.body }));
    item.append(confirmButton({ label: '지우기', confirmLabel: '한 번 더 누르면 지워요', className: 'btn small ghost', onConfirm: async () => {
      try {
        await api.deleteCheer(n.id);
        item.remove();
      } catch (e) {
        toast(e.message);
      }
    } }));
    noteList.append(item);
  }
  const stuckList = el('ul', { class: 'note-list' });
  for (const s of stuck ?? []) {
    const item = el('li', { class: 'panel note' },
      el('p', { class: 'note-meta', text: `${titleOf(s.work_id)} · ${formatDate(new Date(s.last_at).getTime())}` }),
      el('p', { class: 'note-body', text: `장면 「${s.scene_id}」의 ${s.block_index + 1}번째 블록 근처에서 막혔어요 (${s.reports}번 제보)` }));
    item.append(el('button', { class: 'btn small ghost', type: 'button', text: '고쳤어요 (지우기)', onclick: async () => {
      try {
        await api.deleteStuck(s.work_id, s.scene_id, s.block_index);
        item.remove();
      } catch (e) {
        toast(e.message);
      }
    } }));
    stuckList.append(item);
  }
  box.replaceChildren(...[
    el('h2', { class: 'section-title', text: `응원 보관함 ${notes?.length ?? 0}` }),
    el('p', { class: 'hint', text: '독자가 엔딩에서 보낸 비공개 쪽지예요. 나만 읽을 수 있고, 보낸 사람은 보이지 않아요.' }),
    notes === null ? el('p', { class: 'form-error', text: '응원 쪽지를 불러오지 못했어요.' })
      : notes.length ? noteList : el('p', { class: 'hint', text: '아직 받은 쪽지가 없어요.' }),
    stuck?.length ? el('h2', { class: 'section-title', text: `막힘 제보 ${stuck.length}` }) : null,
    stuck?.length ? el('p', { class: 'hint', text: '독자가 "여기서 막혔어요"를 누른 곳이에요. 에디터 검사 탭에서 연결을 확인해 보세요.' }) : null,
    stuck?.length ? stuckList : null,
  ].filter(Boolean)); // null이 "null" 글자로 들어가지 않게
}

async function render() {
  if (!api.getClient()) {
    page(null, el('p', { class: 'form-error', text: '서버에 연결할 수 없어요. 인터넷 연결을 확인하고 새로고침해 주세요.' }));
    return;
  }
  // 구글에 직접 연결해서 돌아온 직후면 (#id_token=…) Supabase에 로그인
  const google = await finishGoogleLogin(api.signInWithGoogleToken);
  if (google && 'error' in google) toast(google.error);
  const back = google && 'next' in google ? safeNext(google.next) : null;
  // 카카오 로그인에서 돌아온 직후면 주소의 ?code= 를 처리 (라이브러리가 자동으로 함)
  const me = await api.getMe();
  if (back && me.profile) {
    location.href = back; // 원래 보던 곳으로
    return;
  }
  if (back) next = back; // 처음 가입이면 닉네임을 정한 뒤 돌아가게
  if (params.has('code')) {
    const clean = new URL(location.href);
    clean.searchParams.delete('code');
    history.replaceState(null, '', clean);
  }
  if (params.has('error_description')) toast(`로그인 실패: ${params.get('error_description')}`);
  if (!me.user) return loginView(me);
  if (!me.profile) return signupView(me);
  return profileView(me);
}

render();
