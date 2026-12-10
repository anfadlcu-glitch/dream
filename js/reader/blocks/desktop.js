/**
 * 가상 컴퓨터: 화면 전체를 덮는 모니터 = '캐릭터의 컴퓨터 화면'
 *   로그인(비밀번호) → 바탕화면(작가가 이름·아이콘을 정한 파일) → 파일을 누르면 창이 뜸
 *   '기억'이 붙은 파일을 열면 「기억의 조각이 저장되었습니다!」 → 돌아갈 때 그 기억만 저장
 *   파일마다 암호를 걸 수 있어요 (창 안에서 입력)
 *
 * 파일 글(text) 쓰는 법 — 한 줄에 하나
 *   text:   첫 줄 = 제목, 나머지 = 내용. [[강조]]는 형광펜
 *   image:  사진 설명
 *   folder / trash: "파일 이름 | 누르면 보이는 내용"
 *   audio:  "제목 | 받아 적은 내용"
 *   mail:   첫 줄 "보낸 사람 · 제목", 나머지 = 본문
 *   chat:   "이름: 내용"  ("나: 내용"은 내가 보낸 말)
 *   web:    방문·검색 기록 한 줄씩
 */
import { el } from '../dom.js';
import { DESKTOP_KINDS, DESKTOP_KIND_INFO, DESKTOP_WALLPAPERS } from '../../engine/desktop.js?v=1';
import { phoneMemoryApps } from '../../engine/player.js?v=album1';

const lines = (text) => String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean);

/** [[강조]] → 형광펜 (글자는 textContent로만) */
function highlighted(text) {
  return String(text).split(/(\[\[[^\]]*\]\])/).filter(Boolean)
    .map((part) => (part.startsWith('[[') ? el('mark', { class: 'vp-mark', text: part.slice(2, -2) }) : part));
}

/** 이름 끝 확장자로 폴더 안 아이콘 고르기 */
function iconForName(name) {
  const ext = String(name).toLowerCase().match(/\.([a-z0-9]{1,5})$/)?.[1] ?? '';
  if (['jpg', 'jpeg', 'png', 'gif', 'heic', 'webp'].includes(ext)) return '🖼️';
  if (['mp3', 'm4a', 'wav', 'ogg'].includes(ext)) return '🎵';
  if (['mp4', 'mov', 'avi', 'mkv'].includes(ext)) return '🎬';
  if (['zip', 'rar', '7z'].includes(ext)) return '🗜️';
  if (['exe', 'app', 'msi'].includes(ext)) return '⚙️';
  if (ext) return '📄';
  return '📁';
}

export function drawDesktop(block, ctx) {
  const files = (Array.isArray(block.files) ? block.files : []).filter((f) => DESKTOP_KINDS.includes(f?.kind));
  const memoryFiles = new Set(phoneMemoryApps(block));
  const card = el('section', { class: 'b-phone-card b-desktop-card' },
    el('span', { class: 'pc-icon', 'aria-hidden': 'true', text: '💻' }),
    el('p', { class: 'pc-text', text: ctx.text(block.intro || '컴퓨터를 발견했다.') }),
  );
  const doneText = (got) => (got ? `✦ 기억 ${got}개를 얻었다` : '컴퓨터를 껐다');

  if (ctx.chosen !== undefined) {
    card.append(el('small', { class: 'pc-done', text: doneText(Array.isArray(ctx.opened) ? ctx.opened.length : 0) }));
    ctx.append(card);
    return 1;
  }

  const opened = new Set();
  const unlockedFiles = new Set();
  const openButton = el('button', { class: 'btn small pc-open', type: 'button', text: '💻 컴퓨터 켜기' });
  card.append(openButton);
  ctx.append(card);

  const wall = DESKTOP_WALLPAPERS.includes(block.wallpaper) ? block.wallpaper : 'night';
  const time = ctx.text(block.time || '23:41');
  const user = ctx.text(block.user || '사용자');
  const screen = el('div', { class: `dk-screen vp-wall-${wall}` });
  const monitor = el('section', { class: 'dk-monitor', role: 'dialog', 'aria-modal': 'true', 'aria-label': '컴퓨터 화면' },
    el('div', { class: 'dk-bezel' }, screen),
    el('div', { class: 'dk-stand', 'aria-hidden': 'true' }),
  );
  const backdrop = el('div', { class: 'dk-backdrop' }, monitor);
  backdrop.addEventListener('click', (e) => e.stopPropagation()); // 컴퓨터를 만지는 동안 본문은 넘어가지 않음

  const show = (view) => {
    screen.replaceChildren(view);
    if (!ctx.reduceMotion) view.classList.add('vp-in');
  };

  /** 비밀번호 칸 (로그인·파일 암호 공용) */
  function passwordForm(lock, onOk, label) {
    const input = el('input', { class: 'dk-pass', type: 'password', autocomplete: 'off', 'aria-label': label, placeholder: '비밀번호' });
    const msg = el('p', { class: 'dk-pass-msg', role: 'status' });
    const form = el('form', { class: 'dk-pass-form' },
      el('div', { class: 'dk-pass-row' }, input, el('button', { class: 'dk-pass-go', type: 'submit', 'aria-label': '확인', text: '→' })), msg);
    let wrong = 0;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (input.value.trim() === String(lock.code)) return onOk();
      wrong += 1;
      input.value = '';
      msg.textContent = lock.hint && wrong >= 1 ? `비밀번호가 틀렸습니다. 힌트: ${ctx.text(lock.hint)}` : '비밀번호가 틀렸습니다.';
      if (!ctx.reduceMotion) { form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake'); }
      input.focus();
    });
    return { form, input };
  }

  // ── 1. 로그인 ──
  function loginScreen() {
    const view = el('div', { class: 'dk-login' },
      el('span', { class: 'dk-avatar', 'aria-hidden': 'true', text: user.slice(0, 1) }),
      el('p', { class: 'dk-user', text: user }));
    if (block.lock?.code) {
      const { form, input } = passwordForm(block.lock, () => show(desktopScreen()), `${user} 비밀번호`);
      view.append(form);
      setTimeout(() => input.focus({ preventScroll: true }), 50);
    } else {
      view.append(el('button', { class: 'dk-signin', type: 'button', text: '로그인', onclick: () => show(desktopScreen()) }));
    }
    view.append(el('p', { class: 'dk-login-time', text: time }));
    return view;
  }

  // ── 2. 바탕화면 ──
  let windowHost = null;
  let taskTitle = null;
  function desktopScreen() {
    const icons = files.map((file, index) => el('button', { class: `dk-icon${opened.has(index) ? ' seen' : ''}`, type: 'button', 'data-file': String(index),
      onclick: () => openFile(file, index) },
    el('span', { class: 'dk-icon-img', 'aria-hidden': 'true', text: file.icon || DESKTOP_KIND_INFO[file.kind].icon },
      file.lock && !unlockedFiles.has(index) ? el('span', { class: 'dk-icon-lock', text: '🔒' }) : null),
    el('span', { class: 'dk-icon-name', text: ctx.text(file.name) })));
    windowHost = el('div', { class: 'dk-window-host' });
    taskTitle = el('span', { class: 'dk-task-title' });
    return el('div', { class: 'dk-desktop' },
      el('div', { class: 'dk-icons' }, icons),
      windowHost,
      el('footer', { class: 'dk-taskbar' },
        el('button', { class: 'dk-power', type: 'button', onclick: () => finish() }, el('span', { 'aria-hidden': 'true', text: '⏻' }), el('span', { text: ' 끄고 돌아가기' })),
        taskTitle,
        el('span', { class: 'dk-clock' }, el('b', { text: time }), block.date ? el('small', { text: ctx.text(block.date) }) : null)));
  }

  // ── 3. 창 ──
  function openFile(file, index) {
    const info = DESKTOP_KIND_INFO[file.kind];
    const name = ctx.text(file.name);
    const close = () => {
      win.remove();
      taskTitle.replaceChildren();
      screen.querySelector(`[data-file="${index}"]`)?.focus({ preventScroll: true });
    };
    const body = el('div', { class: `dk-win-body dk-body-${file.kind}` });
    const win = el('div', { class: 'dk-window', role: 'dialog', 'aria-label': name },
      el('header', { class: 'dk-titlebar' },
        el('span', { class: 'dk-title-icon', 'aria-hidden': 'true', text: file.icon || info.icon }),
        el('span', { class: 'dk-title', text: `${name} - ${info.app}` }),
        el('button', { class: 'dk-close', type: 'button', 'aria-label': '창 닫기', text: '✕', onclick: close })),
      body);
    const reveal = () => {
      unlockedFiles.add(index);
      screen.querySelector(`[data-file="${index}"] .dk-icon-lock`)?.remove();
      body.replaceChildren(fileContent(file, ctx) ?? el('p', { class: 'vp-empty', text: '내용이 없어요' }));
      screen.querySelector(`[data-file="${index}"]`)?.classList.add('seen');
      if (memoryFiles.has(index) && !opened.has(index)) {
        const toast = el('div', { class: 'vp-memory dk-memory', role: 'status' },
          el('span', { class: 'vp-memory-icon', 'aria-hidden': 'true', text: '✦' }),
          el('strong', { text: '기억의 조각이 저장되었습니다!' }),
          file.memory ? el('small', { text: ctx.text(file.memory) }) : null,
          el('button', { class: 'vp-memory-ok', type: 'button', text: '확인', onclick: () => toast.remove() }));
        setTimeout(() => { if (win.isConnected) win.parentElement?.parentElement?.append(toast); }, ctx.reduceMotion ? 0 : 400);
      }
      opened.add(index);
    };
    if (file.lock?.code && !unlockedFiles.has(index)) {
      const { form, input } = passwordForm(file.lock, reveal, `${name} 암호`);
      body.append(el('div', { class: 'dk-locked' }, el('span', { class: 'dk-locked-icon', 'aria-hidden': 'true', text: '🔒' }),
        el('p', { text: '암호가 걸린 파일입니다.' }), form));
      setTimeout(() => input.focus({ preventScroll: true }), 50);
    } else reveal();
    windowHost.replaceChildren(win);
    taskTitle.replaceChildren(el('span', { 'aria-hidden': 'true', text: `${file.icon || info.icon} ` }), name);
    if (!file.lock || unlockedFiles.has(index)) win.querySelector('.dk-close')?.focus({ preventScroll: true });
  }

  // ── 돌아가기 ──
  let finishing = false;
  function finish() {
    if (finishing) return;
    finishing = true;
    const done = () => {
      if (!backdrop.isConnected) return;
      backdrop.remove();
      document.body.classList.remove('no-scroll');
      document.removeEventListener('keydown', onKey);
      const got = [...opened].filter((i) => memoryFiles.has(i)).length;
      openButton.remove();
      card.append(el('small', { class: 'pc-done', text: doneText(got) }));
      ctx.onChoose(0, { opened: [...opened] });
    };
    if (ctx.reduceMotion) return done();
    backdrop.classList.add('leaving');
    setTimeout(done, 300);
  }
  // Esc: 창이 열려 있으면 창 닫기
  const onKey = (e) => {
    if (e.key !== 'Escape' || !backdrop.isConnected) return;
    const btn = screen.querySelector('.dk-window .dk-close');
    if (btn) { e.preventDefault(); /** @type {HTMLButtonElement} */ (btn).click(); }
  };

  function open() {
    document.body.classList.add('no-scroll');
    ctx.stage.append(backdrop);
    document.addEventListener('keydown', onKey);
    show(loginScreen());
    if (!block.lock?.code) monitor.querySelector('.dk-signin')?.focus({ preventScroll: true });
  }
  ctx.onDispose?.(() => {
    document.removeEventListener('keydown', onKey);
    if (!backdrop.isConnected) return;
    backdrop.remove();
    document.body.classList.remove('no-scroll');
  });
  openButton.addEventListener('click', () => { if (!backdrop.isConnected) { finishing = false; open(); } });
  open();
  return 1;
}

/** 이름 | 내용 목록 (폴더·휴지통) — 내용이 있으면 눌러서 펼침 */
function entryList(rows, ctx) {
  return el('ul', { class: 'dk-entries' }, rows.map((r) => {
    const [name, detail = ''] = r.split(/\s*\|\s*/);
    const icon = el('span', { class: 'dk-entry-icon', 'aria-hidden': 'true', text: iconForName(name) });
    if (!detail) return el('li', { class: 'dk-entry' }, icon, el('span', { class: 'dk-entry-name', text: name }));
    const more = el('p', { class: 'dk-entry-detail', hidden: true }, highlighted(ctx.text(detail)));
    const btn = el('button', { class: 'dk-entry-btn', type: 'button', 'aria-expanded': 'false' }, icon, el('span', { class: 'dk-entry-name', text: name }));
    btn.addEventListener('click', () => { more.hidden = !more.hidden; btn.setAttribute('aria-expanded', String(!more.hidden)); });
    return el('li', { class: 'dk-entry' }, btn, more);
  }));
}

/** 파일 종류별 창 내용 */
function fileContent(file, ctx) {
  const rows = lines(ctx.text(file.text));
  if (!rows.length) return null;
  switch (file.kind) {
    case 'text': {
      const [title, ...rest] = rows;
      return el('article', { class: 'dk-doc' }, el('h3', {}, highlighted(title)), el('p', { class: 'dk-doc-text' }, highlighted(rest.join('\n'))));
    }
    case 'image':
      return el('div', { class: 'vp-gallery dk-gallery' }, rows.map((caption, i) => el('figure', { class: `vp-photo vp-tone-${i % 4}` },
        el('span', { class: 'vp-photo-img', 'aria-hidden': 'true', text: '📷' }), el('figcaption', { text: caption }))));
    case 'folder':
    case 'trash':
      return entryList(rows, ctx);
    case 'audio':
      return el('ul', { class: 'vp-list' }, rows.map((r) => {
        const [title, script = ''] = r.split(/\s*\|\s*/);
        const detail = el('p', { class: 'vp-voice-text', hidden: true, text: script || '(소리만 녹음되어 있다)' });
        const play = el('button', { class: 'vp-play', type: 'button', 'aria-label': `${title} 재생`, text: '▶' });
        play.addEventListener('click', () => { detail.hidden = !detail.hidden; play.textContent = detail.hidden ? '▶' : '❚❚'; });
        return el('li', { class: 'vp-voice' }, play, el('span', { class: 'vp-li-main', text: title }), detail);
      }));
    case 'mail': {
      const [head, ...rest] = rows;
      const [from, subject = ''] = head.split(/\s*[·|]\s*/);
      return el('article', { class: 'dk-mail' },
        el('h3', { text: subject || from }),
        subject ? el('p', { class: 'dk-mail-from' }, el('span', { text: '보낸 사람 ' }), el('b', { text: from })) : null,
        el('p', { class: 'dk-doc-text' }, highlighted(rest.join('\n'))));
    }
    case 'chat': {
      const parsed = rows.map((r) => { const m = r.match(/^([^:：]+)[:：]\s*(.*)$/); return m ? { who: m[1].trim(), text: m[2] } : { who: '', text: r }; });
      const other = parsed.find((p) => p.who && p.who !== '나')?.who ?? '';
      return el('div', { class: 'vp-chat' },
        other ? el('p', { class: 'vp-chat-with', text: other }) : null,
        parsed.map((p) => el('p', { class: `vp-bubble${p.who === '나' ? ' mine' : ''}`, text: p.text })));
    }
    case 'web':
      return el('div', { class: 'dk-web' },
        el('div', { class: 'dk-web-bar' }, el('span', { 'aria-hidden': 'true', text: '🔍' }), el('span', { text: '방문 기록' })),
        el('ul', { class: 'dk-web-list' }, rows.map((r) => el('li', {}, el('span', { class: 'dk-web-dot', 'aria-hidden': 'true' }), el('span', { text: r })))));
    default:
      return null;
  }
}
