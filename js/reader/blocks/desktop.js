/**
 * 가상 컴퓨터: 화면 전체를 덮는 모니터 = '캐릭터의 컴퓨터 화면'
 *   로그인(비밀번호) → 바탕화면(작가가 이름·아이콘을 정한 파일) → 파일을 누르면 창이 뜸
 *   '기억'이 붙은 파일을 열면 「기억의 조각이 저장되었습니다!」 → 돌아갈 때 그 기억만 저장
 *   파일마다 암호를 걸 수 있어요 (창 안에서 입력)
 *
 * 파일 글(text) 쓰는 법 — 한 줄에 하나
 *   text:   메모장 창에 그대로 (줄바꿈 그대로, [[강조]]는 형광펜)
 *   official: 공문서 종이. 첫 줄 = 맨 위 기관명, 수신:/경유:/제목: 머리 칸, 아래(- 아 래 -), 표: a | b (칸 안 줄바꿈 //),
 *             그림: img-… | 설명, 붙임:, 발행:(큰 글씨 + 직인), 하단:(맨 아래 작은 글씨), 나머지 줄 = 본문 문단
 *   image:  사진 설명
 *   folder / trash: "파일 이름 | 누르면 보이는 내용"
 *   audio:  "제목 | 받아 적은 내용"
 *   mail:   첫 줄 "보낸 사람 · 제목", 나머지 = 본문
 *   chat:   "이름: 내용"  ("나: 내용"은 내가 보낸 말)
 *   web:    검색어 한 줄씩. 아래에 추천: / - 제목 | 출처 | 설명 을 쓰면 검색 결과 화면 (desktop-web.js)
 */
import { isFigure } from './document-sheet.js?v=font1';
import { el } from '../dom.js';
import { DESKTOP_KINDS, DESKTOP_KIND_INFO, DESKTOP_WALLPAPERS, desktopFileIcon, iconForFileName } from '../../engine/desktop.js?v=3';
import { drawWebSearch } from './desktop-web.js?v=1';
import { phoneMemoryApps } from '../../engine/player.js?v=stg19';

const lines = (text) => String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean);

/** [[강조]] → 형광펜 (글자는 textContent로만) */
function highlighted(text) {
  return String(text).split(/(\[\[[^\]]*\]\])/).filter(Boolean)
    .map((part) => (part.startsWith('[[') ? el('mark', { class: 'vp-mark', text: part.slice(2, -2) }) : part));
}

/** 폴더 안 파일 아이콘: 확장자, 없으면 폴더 */
const iconForName = (name) => iconForFileName(name) ?? (/\.[a-z0-9]{1,5}$/i.test(name) ? '📄' : '📁');

const DESK_GLYPHS = Object.freeze({ folder: 'folder', trash: 'folder', official: 'document', text: 'document',
  mail: 'mail', web: 'web', audio: 'audio', image: 'image', chat: 'chat' });
const deskAsset = (name) => new URL(`../../../assets/device-redesign/desktop-${name}.svg`, import.meta.url).href;
const deskGlyph = (name) => el('img', { class: 'dk-glyph', src: deskAsset(name), alt: '', draggable: 'false' });
const fileGlyph = (file) => file.icon ? desktopFileIcon(file) : deskGlyph(DESK_GLYPHS[file.kind] || 'document');
const deskWave = () => el('div', { class: 'dk-waveform', 'aria-hidden': 'true' },
  [20,37,28,56,64,39,77,92,42,65,81,100,58,31,71,52,29,41,20,37,28,56,64,39,77,92,42]
    .map((height) => el('i', { vars: { '--dk-wave-height': `${height}%` } })));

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
    el('div', { class: 'dk-bezel' }, screen, el('span', { class: 'dk-chassis-label', 'aria-hidden': 'true', text: 'WORKSTATION' })),
    el('div', { class: 'dk-stand', 'aria-hidden': 'true' }),
  );
  const backdrop = el('div', { class: 'dk-backdrop' }, monitor);
  backdrop.addEventListener('click', (e) => e.stopPropagation()); // 컴퓨터를 만지는 동안 본문은 넘어가지 않음
  // Capture before a control replaces the screen. Password buttons are handled
  // by submit so mouse/tap and Enter produce exactly one click.
  backdrop.addEventListener('click', (e) => {
    const control = e.target instanceof Element ? e.target.closest('button:not([type="submit"]):not(:disabled)') : null;
    if (control && monitor.contains(control)) ctx.playDesktopClick?.(e);
  }, true);

  const show = (view) => {
    screen.replaceChildren(view);
    if (!ctx.reduceMotion) view.classList.add('vp-in');
  };

  /** 비밀번호 칸 (로그인·파일 암호 공용) */
  function passwordForm(lock, onOk, label) {
    const input = el('input', { class: 'dk-pass', type: 'password', autocomplete: 'off', 'aria-label': label, placeholder: '비밀번호' });
    const msg = el('p', { class: 'dk-pass-msg', role: 'status' });
    const form = el('form', { class: 'dk-pass-form' },
      el('div', { class: 'dk-pass-row' }, input, el('button', { class: 'dk-pass-go', type: 'submit', 'aria-label': '확인' }, deskGlyph('next'))), msg);
    let wrong = 0;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      ctx.playDesktopClick?.(e);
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
  // 파일이 잠기지 않은 인터넷 창 하나뿐이면 로그인·바탕화면을 건너뛰고 바로 검색 화면
  const webOnly = files.length === 1 && files[0].kind === 'web' && !files[0].lock?.code && !block.lock?.code;
  function desktopScreen() {
    const icons = files.map((file, index) => el('button', { class: `dk-icon${opened.has(index) ? ' seen' : ''}`, type: 'button', 'data-file': String(index),
      onclick: () => openFile(file, index) },
    el('span', { class: 'dk-icon-img', 'aria-hidden': 'true', 'data-tile': !file.icon ? file.kind : null }, fileGlyph(file),
      file.lock && !unlockedFiles.has(index) ? el('span', { class: 'dk-icon-lock' }, deskGlyph('lock')) : null),
    el('span', { class: 'dk-icon-name', text: ctx.text(file.name) })));
    windowHost = el('div', { class: 'dk-window-host' });
    taskTitle = el('span', { class: 'dk-task-title' });
    return el('div', { class: 'dk-desktop' },
      el('div', { class: 'dk-icons' }, icons),
      windowHost,
      el('footer', { class: 'dk-taskbar' },
        el('button', { class: 'dk-power', type: 'button', onclick: () => finish() }, deskGlyph('power'), el('span', { text: '끄고 돌아가기' })),
        taskTitle,
        el('span', { class: 'dk-clock' }, el('b', { text: time }), block.date ? el('small', { text: ctx.text(block.date) }) : null)));
  }

  // ── 3. 창 ──
  function openFile(file, index) {
    const info = DESKTOP_KIND_INFO[file.kind];
    const name = ctx.text(file.name);
    const close = () => {
      if (webOnly) return finish();
      win.remove();
      taskTitle.replaceChildren();
      screen.querySelector(`[data-file="${index}"]`)?.focus({ preventScroll: true });
    };
    const body = el('div', { class: `dk-win-body dk-body-${file.kind}` });
    const title = el('span', { class: 'dk-title', text: `${name} - ${info.app}` });
    const win = el('div', { class: `dk-window${file.kind === 'official' ? ' wide' : file.kind === 'web' ? ' web' : ''}`, role: 'dialog', 'aria-label': name },
      el('header', { class: 'dk-titlebar' },
        el('span', { class: 'dk-title-icon', 'aria-hidden': 'true' }, fileGlyph(file)),
        title,
        el('button', { class: 'dk-close', type: 'button', 'aria-label': '창 닫기', text: '✕', onclick: close })),
      body);
    const reveal = () => {
      unlockedFiles.add(index);
      screen.querySelector(`[data-file="${index}"] .dk-icon-lock`)?.remove();
      body.replaceChildren((file.kind === 'web'
        ? drawWebSearch(ctx.text(file.text), ctx, { highlighted, onTitle: (text) => { title.textContent = text; } })
        : fileContent(file, ctx)) ?? el('p', { class: 'vp-empty', text: '내용이 없어요' }));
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
      body.append(el('div', { class: 'dk-locked' }, el('span', { class: 'dk-locked-icon', 'aria-hidden': 'true' }, deskGlyph('lock')),
        el('p', { text: '암호가 걸린 파일입니다.' }), form));
      setTimeout(() => input.focus({ preventScroll: true }), 50);
    } else reveal();
    windowHost.replaceChildren(win);
    taskTitle.replaceChildren(el('span', { 'aria-hidden': 'true' }, fileGlyph(file)), name);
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
      if (!ctx.authorPreview) document.body.classList.remove('no-scroll');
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
    if (!ctx.authorPreview) document.body.classList.add('no-scroll');
    ctx.stage.append(backdrop);
    document.addEventListener('keydown', onKey);
    if (webOnly) {
      show(desktopScreen());
      openFile(files[0], 0);
      return;
    }
    show(loginScreen());
    if (!block.lock?.code) monitor.querySelector('.dk-signin')?.focus({ preventScroll: true });
  }
  ctx.onDispose?.(() => {
    document.removeEventListener('keydown', onKey);
    if (!backdrop.isConnected) return;
    backdrop.remove();
    if (!ctx.authorPreview) document.body.classList.remove('no-scroll');
  });
  openButton.addEventListener('click', (event) => {
    if (!backdrop.isConnected) { ctx.playDesktopClick?.(event); finishing = false; open(); }
  });
  open();
  return 1;
}

/** 이름 | 내용 목록 (폴더·휴지통) — 내용이 있으면 눌러서 펼침 */
function entryList(rows, ctx) {
  return el('ul', { class: 'dk-entries' }, rows.map((r) => {
    const [name, detail = ''] = r.split(/\s*\|\s*/);
    const oldIcon = iconForName(name);
    const icon = el('span', { class: 'dk-entry-icon', 'aria-hidden': 'true' },
      oldIcon === '📁' ? deskGlyph('folder') : oldIcon === '📄' ? deskGlyph('entry') : oldIcon);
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
    case 'text':
      // 메모장: 메뉴 줄 + 흰 종이에 쓴 그대로
      return el('div', { class: 'dk-notepad' },
        el('div', { class: 'dk-notepad-menu', 'aria-hidden': 'true' }, ...['파일', '편집', '서식', '보기', '도움말'].map((m) => el('span', { text: m }))),
        el('p', { class: 'dk-notepad-text' }, highlighted(ctx.text(file.text).replace(/^\n+|\n+$/g, ''))));
    case 'official':
      return officialDoc(rows, ctx);
    case 'image':
      return el('div', { class: 'vp-gallery dk-gallery' }, rows.map((caption, i) => el('figure', { class: `vp-photo vp-tone-${i % 4}` },
        el('img', { class: 'dk-example-photo', src: deskAsset('photo'), alt: '', draggable: 'false' }), el('figcaption', { text: caption }))));
    case 'folder':
    case 'trash':
      return entryList(rows, ctx);
    case 'audio':
      return el('ul', { class: 'vp-list' }, rows.map((r) => {
        const [title, script = ''] = r.split(/\s*\|\s*/);
        const detail = el('p', { class: 'vp-voice-text', hidden: true, text: script || '(소리만 녹음되어 있다)' });
        const play = el('button', { class: 'vp-play', type: 'button', 'aria-label': `${title} 재생`, 'aria-expanded': 'false' }, deskGlyph('play'));
        play.addEventListener('click', () => {
          detail.hidden = !detail.hidden;
          play.setAttribute('aria-expanded', String(!detail.hidden));
          play.replaceChildren(detail.hidden ? deskGlyph('play') : el('span', { text: '❚❚', 'aria-hidden': 'true' }));
        });
        return el('li', { class: 'vp-voice' }, deskWave(), play, el('span', { class: 'vp-li-main', text: title }), detail);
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
    default:
      return null;
  }
}

const META_KEYS = { 수신: '수  신', 경유: '(경유)', 제목: '제  목' };
const RASTER = /^data:image\/(?:png|jpeg|webp|avif);base64,/;

/** 공문서: 회색 문서 보기 화면 위 종이 한 장 */
const OFFICIAL_ENGLISH = Object.freeze({ To: '수신', Via: '경유', Subject: '제목', Encl: '붙임' });
export function officialDoc(rows, ctx) {
  const [head, ...rest] = rows;
  const page = el('article', { class: 'dk-official' }, el('h3', { class: 'dk-official-head', text: head }));
  const footer = [];
  let meta = null;
  let table = null;
  for (const row of rest) {
    const m = row.match(/^(수신|경유|제목|표|그림|사진|붙임|발행|하단|To|Via|Subject|Encl)\s*[:：]\s*(.*)$/);
    const english = OFFICIAL_ENGLISH[m?.[1]] ? m[1] : ''; // 영문 공문: 머리 칸 이름도 영어로
    const key = m?.[1] === '사진' ? '그림' : OFFICIAL_ENGLISH[m?.[1]] ?? m?.[1];
    const value = (m?.[2] ?? '').trim();
    if (key !== '표') table = null;
    if (!META_KEYS[key]) meta = null;
    if (META_KEYS[key]) {
      if (!meta) { meta = el('dl', { class: 'dk-official-meta' }); page.append(meta); }
      meta.append(el('div', { class: `dk-meta-row${key === '제목' ? ' title' : ''}` }, el('dt', { text: english || META_KEYS[key] }), el('dd', {}, highlighted(value))));
    } else if (key === '표') {
      const cells = value.split('|').map((c) => c.trim());
      if (!table) {
        table = el('tbody');
        page.append(el('div', { class: 'dk-official-table-wrap' }, el('table', { class: 'dk-official-table' }, table)));
        table.append(el('tr', { class: 'head' }, cells.map((c) => el('th', { scope: 'col' }, cellText(c)))));
      } else table.append(el('tr', {}, cells.map((c) => el('td', { class: isFigure(c) ? 'num' : null }, cellText(c)))));
    } else if (key === '그림') {
      const [ref, ...cap] = value.split('|').map((s) => s.trim());
      const caption = (/^img-/.test(ref) ? cap.join(' | ') : value).trim();
      const asset = /^img-/.test(ref) ? ctx.story?.assets?.[ref] : null;
      const shot = asset && typeof asset.data === 'string' && RASTER.test(asset.data)
        ? el('img', { src: asset.data, alt: ctx.text(asset.alt || caption || '첨부 그림'), decoding: 'async', draggable: 'false' })
        : el('span', { class: 'dk-official-noimg', 'aria-hidden': 'true', text: '🖼️' });
      page.append(el('figure', { class: 'dk-official-figure' }, shot, caption ? el('figcaption', { text: caption }) : null));
    } else if (key === '붙임') {
      page.append(el('p', { class: 'dk-official-attach' }, el('span', { text: english ? 'Encl. ' : '붙임 : ' }), highlighted(value)));
    } else if (key === '발행') {
      page.append(el('p', { class: 'dk-official-issuer' }, el('span', { text: value }), el('span', { class: 'dk-seal', 'aria-hidden': 'true', text: '직인' })));
    } else if (key === '하단') {
      footer.push(value);
    } else if (/^-?\s*아\s*래\s*-?\s*[:：]?$/.test(row)) {
      page.append(el('p', { class: 'dk-official-below', text: '- 아 래 -' }));
    } else {
      page.append(el('p', { class: `dk-official-p${row === '끝.' || row === '끝' ? ' end' : ''}` }, highlighted(row)));
    }
  }
  if (footer.length) page.append(el('footer', { class: 'dk-official-footer' }, footer.map((f) => el('p', { text: f }))));
  return el('div', { class: 'dk-pdf' }, page);
}

/** 표 칸: // 는 칸 안 줄바꿈 */
function cellText(text) {
  return text.split(/\s*\/\/\s*/).flatMap((part, i) => (i ? [el('br'), part] : [part]));
}
