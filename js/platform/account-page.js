/**
 * 내 정보 (account.html)
 *   로그인 안 함 → 카카오 · 구글 로그인
 *   로그인 O, 프로필 X → 닉네임 + 만 14세 확인 (= 가입)
 *   다 됨 → 닉네임 바꾸기, 내 작품 관리, 로그아웃
 */
import { el } from '../reader/dom.js';
import { toast, formatDate } from '../editor/ui.js';
import { createStorage } from '../engine/storage.js';
import { openPublicationDraft, pausePublication, wasPausedHere } from '../editor/publication-management.js?v=unified1';
import { openSheet } from '../reader/screens.js';
import { CATEGORIES } from './catalog.js';
import { validateNickname, safeNext } from './validate.js';
import { siteHeader, inAppNotice } from './header.js?v=import2';
import { detectInApp } from './inapp.js';
import { finishGoogleLogin } from './google-login.js';
import * as api from './api.js?v=st1';
import { authorFeedback } from './author-feedback.js?v=anoncomment1';
import { ownerFeedback } from './site-feedback.js?v=1';
import { darkToggle } from '../reader/screens.js';
import { openSeriesSheet, seriesBadge, seriesReady } from './series-manager.js?v=sr3';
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
  const worksRequest = api.myWorks(me.user.id);
  const inbox = authorFeedback(api, worksRequest);
  const reports = el('div', { class: 'inbox' });
  const store = createStorage();
  page(me,
    next ? el('a', { class: 'btn primary big', href: next, text: '← 원래 보던 곳으로' }) : null,
    el('div', { class: 'profile-head' },
      el('span', { class: 'profile-avatar', 'aria-hidden': 'true', text: Array.from(me.profile.nickname)[0] ?? '?' }),
      el('div', {},
        el('h1', { class: 'screen-title', text: `${me.profile.nickname} 님` }),
        el('p', { class: 'hint', text: api.providerLabel(me.user) ? `${api.providerLabel(me.user)}로 로그인했어요` : '로그인했어요' }),
      ),
    ),
    inbox,
    ownerFeedback(api.getClient()),
    el('section', { class: 'panel' },
      el('span', { class: 'field-label', text: '닉네임 바꾸기' }),
      el('div', { class: 'inline-row' }, nick, save),
    ),
    el('h2', { class: 'section-title', text: '내가 올린 작품' }),
    list,
    reports,
    el('a', { class: 'btn', href: 'write.html?entry=1', text: '글쓰기' }),
    el('button', { class: 'btn ghost logout', type: 'button', text: '로그아웃', onclick: async () => { await api.signOut(); toast('로그아웃했어요'); render(); } }),
    secretDoor(),
  );

  try {
    const works = await worksRequest;
    list.replaceChildren(...(works.length ? works.map((w) => myWorkItem(w, me.user.id, store, works)) : [el('li', { class: 'hint', text: '아직 올린 작품이 없어요. 에디터의 「발행」 탭에서 올릴 수 있어요.' })]));
    if (works.length) fillStuckReports(reports, works);
  } catch (e) {
    list.replaceChildren(el('li', { class: 'form-error', text: e.message }));
  }
}

/** 내 정보 맨 아래 구석의 작은 문. 누르면 문이 열리고 비밀의 방(hamster.html)으로 */
function secretDoor() {
  const door = el('button', { class: 'secret-door', type: 'button', 'aria-label': '비밀의 문', title: '비밀의 문', onclick: () => {
    if (door.classList.contains('open')) return;
    door.classList.add('open');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => { location.href = 'hamster.html'; }, still ? 0 : 600);
  } }, el('span', { class: 'secret-door-leaf', 'aria-hidden': 'true' }));
  return el('div', { class: 'secret-door-row' }, door);
}

function myWorkItem(work, userId, store, works = []) {
  const paused = wasPausedHere(store, work);
  const edit = el('button', { class: 'btn small primary', type: 'button', text: '수정', onclick: async () => {
    edit.disabled = true;
    try {
      const full = await api.getWork(work.id);
      if (!full || full.author_id !== userId) throw new Error('내 작품 원고를 불러오지 못했어요.');
      location.href = openPublicationDraft(store, full);
    } catch (e) {
      toast(e.message);
      edit.disabled = false;
    }
  } });
  const item = el('li', { class: 'panel my-work' },
    el('div', { class: 'badges' },
      el('span', { class: `badge cat-${work.category}`, text: CATEGORIES[work.category] ?? work.category }),
      el('span', { class: 'badge soft', text: paused ? '발행 취소됨' : work.visibility === 'private' ? '비공개' : '공개' }),
      work.blinded ? el('span', { class: 'badge danger', text: '신고 누적으로 가려짐' }) : null,
      seriesBadge(work, works) ? el('span', { class: 'badge soft', text: seriesBadge(work, works) }) : null),
    el('strong', { class: 'work-title', text: work.title }),
    el('small', { class: 'hint', text: `마지막 수정 ${formatDate(new Date(work.updated_at).getTime())}` }),
    el('div', { class: 'row-tools' },
      edit,
      !paused ? el('a', { class: 'btn small', href: `work.html?id=${work.id}`, text: '작품 보기' }) : null,
      seriesReady(work) ? el('button', { class: 'btn small', type: 'button', text: '연재 묶기',
        onclick: () => openSeriesSheet({ api, work, works, userId, onDone: () => render() }) }) : null,
      !paused ? el('button', { class: 'btn small ghost', type: 'button', text: '발행 취소', onclick: () => {
        const error = el('p', { class: 'form-error', role: 'alert' });
        const confirm = el('button', { class: 'btn primary', type: 'button', text: '발행 취소하기', onclick: async () => {
          confirm.disabled = true;
          try {
            const result = await pausePublication(api, store, work.id, userId);
            close();
            const next = myWorkItem({ ...work, ...result }, userId, store, works);
            item.replaceWith(next);
            next.querySelector('button')?.focus({ preventScroll: true });
            toast('발행을 취소했어요. 원고와 작품 주소는 유지돼요.');
          } catch (err) {
            error.textContent = err.message;
            confirm.disabled = false;
          }
        } });
        const close = openSheet('발행 취소', () => [
          el('strong', { text: work.title }),
          el('p', { text: '독자에게 숨기지만 원고와 작품 주소, 좋아요와 댓글은 남아요. 수정 화면의 발행 탭에서 같은 작품을 다시 공개할 수 있어요.' }),
          work.visibility === 'private' ? el('p', { class: 'hint', text: '기존 읽기 비밀번호는 더 이상 사용할 수 없어요. 비공개로 다시 올릴 때 새로 정해 주세요.' }) : null,
          error, confirm,
        ].filter(Boolean));
      } }) : null),
    paused ? el('p', { class: 'hint', text: '수정 후 발행 탭에서 같은 주소로 다시 올릴 수 있어요.' }) : null,
  );
  return item;
}

/** Keep the existing author's reading-stuck reports separate from reader reactions. */
async function fillStuckReports(box, works) {
  const titles = new Map(works.map((w) => [w.id, w.title]));
  const stuck = await api.stuckReports().catch(() => []);
  if (!box.isConnected || !stuck.length) return;
  const list = el('ul', { class: 'note-list' });
  const heading = el('h2', { class: 'section-title', text: `막힘 제보 ${stuck.length}` });
  for (const s of stuck) {
    if (!titles.has(s.work_id)) continue;
    const item = el('li', { class: 'panel note' },
      el('p', { class: 'note-meta', text: `${titles.get(s.work_id)} · ${formatDate(new Date(s.last_at).getTime())}` }),
      el('p', { class: 'note-body', text: `장면 「${s.scene_id}」의 ${s.block_index + 1}번째 블록 근처에서 막혔어요 (${s.reports}번 제보)` }));
    item.append(el('button', { class: 'btn small ghost', type: 'button', text: '고쳤어요 (지우기)', onclick: async () => {
      try {
        await api.deleteStuck(s.work_id, s.scene_id, s.block_index);
        item.remove();
        heading.textContent = `막힘 제보 ${list.children.length}`;
        if (!list.children.length) box.replaceChildren();
      } catch (e) {
        toast(e.message);
      }
    } }));
    list.append(item);
  }
  if (list.children.length) box.replaceChildren(heading,
    el('p', { class: 'hint', text: '독자가 읽다가 막혔다고 알려 준 곳이에요. 에디터에서 연결을 확인해 보세요.' }), list);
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
