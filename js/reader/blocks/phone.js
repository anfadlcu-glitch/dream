/**
 * 가상 휴대폰: 아래에서 올라오는 시트 전체가 '캐릭터의 휴대폰 화면'
 *   잠금화면(비밀번호) → 홈 화면(앱 아이콘) → 앱 안 (메시지·전화·메모·사진·SNS·음성 메모)
 *   '기억'이 붙은 앱을 열면 「기억의 조각이 저장되었습니다!」 → 돌아갈 때 그 기억만 저장
 *
 * {
 *   type: 'phone', intro: '휴대폰을 발견했다.', time: '01:02', date: '12월 5일 금요일', wallpaper: 'night',
 *   lock: { code: '0612', hint: '그날의 날짜' },           // 없거나 비우면 잠금 없음
 *   notification: { app: 'MESSAGE', text: '수신인 불명: "지금 당장 지하실로..."' },
 *   apps: [{ app: 'notes', badge: 0, text: '12월 5일의 기록\n[[지하실 열쇠는 서재 책상]]에 있다.', memory: '지하실 열쇠의 위치', effects: [...] }]
 * }
 * 앱 글(text) 쓰는 법 — 한 줄에 하나
 *   messages: "이름: 내용"  ("나: 내용"은 내가 보낸 말)
 *   call:     "이름 · 시간 · 부재중"
 *   notes:    첫 줄 = 제목, 나머지 = 내용. [[강조할 말]]은 라벤더 형광펜
 *   gallery:  사진 설명
 *   sns:      "@아이디: 글"
 *   voice:    "제목 | 받아 적은 내용"
 */
import { cleanPhoneArrivals } from '../../engine/phone-arrivals.js';
import { el } from '../dom.js';
import { PHONE_APPS, PHONE_WALLPAPERS } from '../../engine/story.js?v=meteor1';
import { phoneMemoryApps } from '../../engine/player.js?v=meteor1';
import { phoneAttemptLimit, phoneHintForAttempt } from '../../engine/phone-lock.js';

export const APP_INFO = {
  messages: { icon: '💬', label: '메시지' },
  call: { icon: '📞', label: '전화' },
  notes: { icon: '📝', label: '메모' },
  gallery: { icon: '🖼', label: '사진' },
  sns: { icon: '#', label: 'SNS' },
  voice: { icon: '🎙', label: '음성 메모' },
};
const smartAsset = (name) => new URL(`../../../assets/smartphone/${name}.svg`, import.meta.url).href;
const smartGlyph = (name) => el('img', { class: 'vp-design-icon', src: smartAsset(name), alt: '', draggable: 'false' });
const VOICE_BARS = [.2,.37,.28,.56,.64,.39,.77,.92,.42,.65,.81,1,.58,.31,.71,.52,.29,.41];

const KEY_LETTERS = { 2: 'ABC', 3: 'DEF', 4: 'GHI', 5: 'JKL', 6: 'MNO', 7: 'PQRS', 8: 'TUV', 9: 'WXYZ' };

const lines = (text) => String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean);

/** [[강조]] → 형광펜 (글자는 textContent로만 넣어서 HTML이 실행되지 않음) */
function highlighted(text) {
  return String(text).split(/(\[\[[^\]]*\]\])/).filter(Boolean)
    .map((part) => (part.startsWith('[[') ? el('mark', { class: 'vp-mark', text: part.slice(2, -2) }) : part));
}

export function drawPhone(block, ctx) {
  const apps = (Array.isArray(block.apps) ? block.apps : []).filter((a) => PHONE_APPS.includes(a?.app));
  const memoryApps = new Set(phoneMemoryApps(block));
  const arrivals = cleanPhoneArrivals(block.arrivals);
  const staged = arrivals.length > 0;
  if (staged && !apps.some(app => app.app === 'messages')) apps.push({ app: 'messages', title: '카톡', text: '' });
  const chatIndex = staged ? apps.findIndex(app => app.app === 'messages') : -1;
  const received = [];
  const hasPin = Boolean(String(block.lock?.code ?? '').replace(/\D/g, ''));
  let arrivalTimer = 0, started = false, arrivalList = null, activeChat = null, viewed = 0;
  const card = el('section', { class: 'b-phone-card' },
    el('span', { class: 'pc-icon', 'aria-hidden': 'true', text: '📱' }),
    el('p', { class: 'pc-text', text: ctx.text(block.intro || '휴대폰을 발견했다.') }),
  );

  // 불러오기: 기록만 (몇 개의 기억을 얻었는지)
  if (ctx.chosen !== undefined) {
    const got = Array.isArray(ctx.opened) ? ctx.opened.length : 0;
    card.append(el('small', { class: 'pc-done', text: ctx.chosen === 1 ? '휴대폰의 잠금을 풀지 못했다' : got ? `✦ 기억 ${got}개를 얻었다` : ctx.phoneArrived ? '카톡을 열었다' : '휴대폰을 내려놓았다' }));
    ctx.append(card);
    return 1;
  }

  const opened = new Set();
  const openButton = el('button', { class: 'btn small pc-open', type: 'button', text: '📱 휴대폰 열기' });
  card.append(openButton);
  ctx.append(card);

  // ── 시트(휴대폰 화면) ──
  const wall = PHONE_WALLPAPERS.includes(block.wallpaper) ? block.wallpaper : 'night';
  const time = ctx.text(block.time || '01:02');
  const screen = el('div', { class: 'vp-screen' });
  const sheet = el('section', { class: `phone-sheet vp-device vp-wall-${wall}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': '휴대폰 화면' },
    el('span', { class: 'vp-camera', 'aria-hidden': 'true' }),
    el('div', { class: 'vp-status', 'aria-hidden': 'true' },
      el('span', { class: 'vp-time', text: time }),
      el('span', { class: 'vp-icons' }, ['light', 'dark'].map((tone) =>
        el('span', { class: `vp-status-${tone}` }, el('i', { class: 'vp-wifi' }), smartGlyph(`signal-${tone}`), smartGlyph(`battery-${tone}`)))),
    ),
    screen,
    el('div', { class: 'vp-indicator', 'aria-hidden': 'true' }),
  );
  const backdrop = el('div', { class: 'phone-backdrop vp-device-backdrop' },
    el('div', { class: 'vp-device-frame' }, sheet));
  backdrop.addEventListener('click', (e) => e.stopPropagation()); // 휴대폰을 만지는 동안 본문은 넘어가지 않음

  function show(view) {
    sheet.dataset.view = view.classList.contains('vp-appview') ? 'app'
      : view.classList.contains('vp-home') ? 'home' : view.classList.contains('vp-pin-lock') ? 'pin' : 'lock';
    if (!view.classList.contains('vp-alert-lock')) {
      arrivalList?.remove();
      arrivalList = null;
    }
    if (!view.classList.contains('vp-kakao-app')) activeChat = null;
    screen.replaceChildren(view);
    if (!ctx.reduceMotion) {
      view.classList.add('vp-in');
    }
  }

  const focus = () => sheet.querySelector('button:not([hidden]):not([hidden] *)')?.focus({ preventScroll: true });
  const openChat = () => {
    if (chatIndex < 0) return;
    show(appScreen(apps[chatIndex], chatIndex));
    focus();
  };
  const openFromAlert = () => {
    if (!ctx.phoneNext) return openChat();
    opened.add(chatIndex);
    finish(0, received.length, true);
  };
  const enterFromAlert = () => {
    if (hasPin) { show(lockScreen(true)); focus(); }
    else openFromAlert();
  };
  const notificationButton = (msg) => el('button', {
      class: 'vp-live-alert', type: 'button', onclick: enterFromAlert,
      'aria-label': `카톡 알림 · ${ctx.text(msg.from)}: ${ctx.text(msg.text)} · 대화 열기`,
    },
    el('span', { class: 'vp-kakao-glyph', 'aria-hidden': 'true' }, smartGlyph('messages')),
    el('span', { class: 'vp-live-alert-copy' },
      el('strong', { class: 'vp-live-alert-sender', text: ctx.text(msg.from) }),
      el('span', { class: 'vp-live-alert-text', text: ctx.text(msg.text) })),
    el('small', { class: 'vp-live-alert-time', text: '지금' }));
  function mountAlerts() {
    arrivalList = el('div', { class: ctx.reduceMotion ? 'vp-live-alerts vp-no-alert-motion' : 'vp-live-alerts',
      'aria-label': '새 카톡 알림', 'aria-live': 'polite' }, ...received.map(notificationButton));
    sheet.append(arrivalList);
  }

  function receive(msg, audible) {
    received.push(msg);
    if (arrivalList?.isConnected) {
      arrivalList.append(notificationButton(msg));
      arrivalList.scrollTop = arrivalList.scrollHeight;
    }
    if (activeChat?.chat.isConnected) {
      const body = activeChat.body;
      const follow = body.scrollHeight - body.scrollTop - body.clientHeight < 110;
      activeChat.chat.append(kakaoMessage(ctx.text(msg.from), ctx.text(msg.text)));
      if (follow) body.scrollTop = body.scrollHeight;
      viewed = received.length;
    }
    if (audible && !document.hidden) ctx.sound?.()?.phoneMessagePing?.();
  }

  function startArrivals() {
    if (started) return;
    started = true;
    if (ctx.reduceMotion || ctx.noTimer || ctx.readAll) {
      for (const msg of arrivals) receive(msg, false);
      return;
    }
    const queue = (i) => {
      if (i >= arrivals.length || finishing || !backdrop.isConnected) return;
      arrivalTimer = setTimeout(() => {
        if (finishing || !backdrop.isConnected) return;
        receive(arrivals[i], true);
        queue(i + 1);
      }, arrivals[i].delayMs);
    };
    queue(0);
  }

  function coverUntilWake() {
    sheet.dataset.view = 'off';
    screen.inert = true;
    const mask = el('div', { class: 'vp-screen-off' },
      el('button', { type: 'button', class: 'vp-wake', onclick: () => {
        mask.remove();
        sheet.dataset.view = 'lock';
        screen.inert = false;
        mountAlerts();
        focus();
        startArrivals();
      } }, el('span', { class: 'vp-wake-dot', 'aria-hidden': 'true' }), el('span', { text: '화면 켜기' })),
      el('button', { class: 'vp-off-exit', type: 'button', text: '스토리로 돌아가기', onclick: () => finish() }));
    sheet.append(mask);
    mask.querySelector('button').focus({ preventScroll: true });
  }

  // ── 1. 잠금화면 ──
  function lockScreen(toMessages = false, showArrivals = false) {
    const code = showArrivals ? '' : String(block.lock?.code ?? '').replace(/\D/g, '');
    const view = el('div', { class: code ? 'vp-lock vp-pin-lock' : 'vp-lock' },
      code ? el('p', { class: 'vp-lock-title', text: '잠금 해제' }) : null,
      el('p', { class: 'vp-date', text: ctx.text(block.date || '') }),
      el('p', { class: 'vp-clock', text: time }),
    );
    if (block.notification?.text) {
      view.append(el('div', { class: 'vp-banner' },
        el('span', { class: 'vp-banner-app' }, smartGlyph('messages'), ctx.text(block.notification.app || 'MESSAGE')),
        el('p', { class: 'vp-banner-text', text: ctx.text(block.notification.text) }),
      ));
    }
    if (!code) {
      if (showArrivals) view.classList.add('vp-alert-lock');
      view.append(el('button', { class: 'vp-unlock', type: 'button', text: '화면 열기', onclick: () => {
        show(showArrivals && hasPin ? lockScreen() : homeScreen());
        if (showArrivals) focus();
      } }));
      return view;
    }
    let typed = '';
    let wrong = ctx.tries?.() ?? 0;
    let pending = false;
    const max = phoneAttemptLimit(block.lock.maxTries);
    const dots = el('div', { class: 'vp-dots', 'aria-hidden': 'true' }, [...code].map(() => el('i')));
    const status = el('p', { class: 'vp-lock-msg' });
    const hint = el('p', { class: 'vp-step-hint', hidden: true });
    const live = el('div', { class: 'vp-lock-status', role: 'status', 'aria-atomic': 'true' }, status, hint);
    const end = el('button', { class: 'btn small primary vp-lockout-continue', type: 'button', hidden: true,
      text: '계속 읽기', onclick: () => finish(1) });
    const drawDots = () => dots.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i < typed.length));
    const exhausted = () => max !== null && wrong >= max;
    function drawStatus(focus = false) {
      const left = max == null || exhausted() ? '' : ` · 남은 시도 ${max - wrong}회`;
      const message = exhausted() ? '시도 횟수를 모두 사용했어요.' : wrong ? '비밀번호가 틀렸어요' : '비밀번호를 입력하세요';
      status.textContent = message + left;
      const clue = phoneHintForAttempt(block.lock, wrong);
      hint.textContent = clue ? `힌트: ${ctx.text(clue)}` : '';
      hint.hidden = !clue;
      if (exhausted()) {
        dots.hidden = true;
        pad.hidden = true;
        end.hidden = false;
        if (focus) end.focus({ preventScroll: true });
      }
    }
    const press = (digit) => {
      if (pending || exhausted() || typed.length >= code.length) return;
      typed += digit;
      drawDots();
      if (typed.length < code.length) return;
      pending = true;
      if (typed === code) {
        status.textContent = '잠금 해제';
        hint.hidden = true;
        const unlock = () => {
          if (!backdrop.isConnected) return;
          if (toMessages) openFromAlert();
          else { show(homeScreen()); focus(); }
        };
        if (ctx.reduceMotion) unlock(); else setTimeout(unlock, 250);
        return;
      }
      wrong = ctx.addTry?.() ?? wrong + 1;
      drawStatus(true);
      if (exhausted()) return;
      if (!ctx.reduceMotion) {
        dots.classList.remove('shake');
        void dots.offsetWidth;
        dots.classList.add('shake');
      }
      const reset = () => { typed = ''; pending = false; drawDots(); };
      if (ctx.reduceMotion) reset(); else setTimeout(reset, 380);
    };
    const key = (label, sub, onclick, extra = {}) => el('button', { class: 'vp-key', type: 'button', onclick, ...extra },
      el('span', { text: label }), sub ? el('small', { text: sub }) : null);
    const pad = el('div', { class: 'vp-keypad' },
      [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => key(String(n), KEY_LETTERS[n] ?? '', () => press(String(n)), { 'aria-label': String(n) })),
      el('span'),
      key('0', '', () => press('0'), { 'aria-label': '0' }),
      key('⌫', '', () => {
        if (!pending && !exhausted()) { typed = typed.slice(0, -1); drawDots(); }
      }, { 'aria-label': '지우기', class: 'vp-key vp-key-del' }),
    );
    view.append(live, dots, pad, end);
    drawStatus();

    return view;
  }

  // ── 2. 홈 화면 ──
  function homeScreen() {
    const icon = (app, index) => {
      const info = APP_INFO[app.app];
      const count = index === chatIndex ? received.length - viewed : !opened.has(index) && app.badge ? app.badge : 0;
      const badge = count ? el('span', { class: 'vp-badge', text: String(count) }) : null;
      return el('button', { class: `vp-app vp-app-${app.app}`, type: 'button', onclick: () => show(appScreen(app, index)) },
        el('span', { class: 'vp-app-icon', 'aria-hidden': 'true' }, smartGlyph(app.app), badge),
        el('span', { class: 'vp-app-label', text: ctx.text(index === chatIndex ? '카톡' : (app.title || info.label)) }),
      );
    };
    const dockKinds = ['call', 'messages'];
    const items = apps.map((app, index) => ({ app, index }));
    const dock = items.filter(({ app }) => dockKinds.includes(app.app)).slice(0, 4);
    const grid = items.filter((it) => !dock.includes(it));
    return el('div', { class: 'vp-home' },
      el('div', { class: 'vp-home-clock', 'aria-hidden': 'true' },
        el('p', { class: 'vp-date', text: ctx.text(block.date || '') }),
        el('p', { class: 'vp-clock', text: time })),
      el('div', { class: 'vp-grid' }, grid.map(({ app, index }) => icon(app, index))),
      dock.length ? el('div', { class: 'vp-dock' }, dock.map(({ app, index }) => icon(app, index))) : null,
      el('div', { class: 'vp-bottom' },
        el('button', { class: 'btn primary vp-return', type: 'button', text: '스토리로 돌아가기', onclick: () => finish() }),
      ),
    );
  }

  // ── 3. 앱 안 ──
  function appScreen(app, index) {
    const info = APP_INFO[app.app];
    const kakao = index === chatIndex;
    const title = kakao ? (block.chatRoom || arrivals[0].from || '카톡') : (app.title || info.label);
    const body = el('div', { class: `vp-app-body vp-body-${app.app}` });
    const chat = kakao ? kakaoThread(app, received, ctx) : null;
    body.append(chat ?? appContent(app, ctx));
    const view = el('div', { class: kakao ? 'vp-appview vp-kakao-app' : 'vp-appview' },
      el('header', { class: 'vp-nav' },
        el('button', { class: 'vp-back', type: 'button', 'aria-label': `${ctx.text(title)} · 홈으로 돌아가기`, onclick: () => { show(homeScreen()); focus(); } },
          smartGlyph('back'), el('span', { text: ctx.text(title) })),
      ),
      body,
    );
    if (memoryApps.has(index) && !opened.has(index)) {
      // 기억의 조각 토스트 (돌아갈 때 이 기억이 저장됨)
      const toast = el('div', { class: 'vp-memory', role: 'status' },
        el('span', { class: 'vp-memory-icon', 'aria-hidden': 'true', text: '✦' }),
        el('strong', { text: '기억의 조각이 저장되었습니다!' }),
        app.memory ? el('small', { text: ctx.text(app.memory) }) : null,
        el('button', { class: 'vp-memory-ok', type: 'button', text: '확인', onclick: () => toast.remove() }),
      );
      setTimeout(() => view.append(toast), ctx.reduceMotion ? 0 : 450);
    }
    opened.add(index);
    if (kakao) {
      activeChat = { chat, body };
      viewed = received.length;
      queueMicrotask(() => { if (body.isConnected) body.scrollTop = body.scrollHeight; });
    }
    return view;
  }

  // ── 돌아가기 ──
  let finishing = false;
  function finish(option = 0, phoneArrived, immediate = false) {
    if (finishing) return;
    finishing = true;
    clearTimeout(arrivalTimer);
    const done = () => {
      if (!backdrop.isConnected) return;
      backdrop.remove();
      if (!ctx.authorPreview) document.body.classList.remove('no-scroll');
      const got = [...opened].filter((i) => memoryApps.has(i)).length;
      openButton.remove();
      card.append(el('small', { class: 'pc-done', text: option === 1 ? '휴대폰의 잠금을 풀지 못했다' : got ? `✦ 기억 ${got}개를 얻었다` : phoneArrived ? '카톡을 열었다' : '휴대폰을 내려놓았다' }));
      ctx.onChoose(option, { opened: option === 0 ? [...opened] : [], phoneArrived });
    };
    if (ctx.reduceMotion || immediate) return done();
    backdrop.classList.add('leaving');
    setTimeout(done, 280);
  }

  function open() {
    if (!ctx.authorPreview) document.body.classList.add('no-scroll');
    ctx.stage.append(backdrop);
    show(lockScreen(false, staged));
    if (staged) coverUntilWake(); else focus();
  }
  ctx.onDispose?.(() => {
    finishing = true;
    clearTimeout(arrivalTimer);
    if (!backdrop.isConnected) return;
    backdrop.remove();
    if (!ctx.authorPreview) document.body.classList.remove('no-scroll');
  });
  openButton.addEventListener('click', () => { if (!backdrop.isConnected) open(); });
  open();
  return 1;
}

/**
 * 통화 앱: 독자가 실제로 받거나 거절한 통화(최근 것부터) + 작가가 써 둔 기록
 * 작가 줄: "이름 · 시간 · 부재중"
 */
function callLog(rows, ctx) {
  const mine = [...(ctx.calls?.() ?? [])].reverse().map((c) => {
    const who = ctx.character(c.from)?.name ?? '알 수 없음';
    const declined = c.result === 'declined';
    const label = c.dir === 'out' ? '발신' : declined ? '거절함' : '수신';
    return el('li', { class: `vp-mine${declined ? ' missed' : ''}` },
      el('span', { class: 'vp-li-icon', 'aria-hidden': 'true' }, smartGlyph('call-row')),
      el('span', { class: 'vp-li-main', text: who }),
      el('small', { text: [c.number ? ctx.text(c.number) : '', label, '방금'].filter(Boolean).join(' · ') }));
  });
  const written = rows.map((r) => {
    const [name, when = '', note = ''] = r.split(/\s*[·|]\s*/);
    const missed = /부재/.test(note);
    return el('li', { class: missed ? 'missed' : '' },
      el('span', { class: 'vp-li-icon', 'aria-hidden': 'true' }, smartGlyph('call-row')),
      el('span', { class: 'vp-li-main', text: name }),
      el('small', { text: [when, note].filter(Boolean).join(' · ') }));
  });
  if (!mine.length && !written.length) return null;
  return el('ul', { class: 'vp-list' }, ...mine, ...written);
}

function kakaoMessage(who, text) {
  const mine = who === '나';
  return el('div', { class: `vp-kakao-row${mine ? ' mine' : ''}` },
    who && !mine ? el('small', { class: 'vp-kakao-sender', text: who }) : null,
    el('p', { class: `vp-bubble${mine ? ' mine' : ''}`, text }));
}

function kakaoThread(app, received, ctx) {
  const previous = lines(ctx.text(app.text)).map(r => {
    const m = r.match(/^([^:：]+)[:：]\s*(.*)$/);
    return m ? { from: m[1].trim(), text: m[2] } : { from: '', text: r };
  });
  const live = received.map(r => ({ from:ctx.text(r.from), text:ctx.text(r.text) }));
  return el('div', { class: 'vp-chat vp-kakao-chat', role: 'log', 'aria-label': '카톡 대화' },
    ...[...previous,...live].map(r => kakaoMessage(r.from,r.text)));
}

/** 앱 종류별 내용 */
function appContent(app, ctx) {
  const rows = lines(ctx.text(app.text));
  const empty = el('p', { class: 'vp-empty', text: '내용이 없어요' });
  if (app.app === 'call') return callLog(rows, ctx) ?? empty;
  if (!rows.length) return empty;
  switch (app.app) {
    case 'messages': {
      const parsed = rows.map((r) => { const m = r.match(/^([^:：]+)[:：]\s*(.*)$/); return m ? { who: m[1].trim(), text: m[2] } : { who: '', text: r }; });
      const other = parsed.find((p) => p.who && p.who !== '나')?.who ?? '';
      return el('div', { class: 'vp-chat' },
        other ? el('p', { class: 'vp-chat-with', text: other }) : null,
        parsed.map((p) => el('p', { class: `vp-bubble${p.who === '나' ? ' mine' : ''}`, text: p.text })));
    }
    case 'notes': {
      const [title, ...rest] = rows;
      return el('article', { class: 'vp-note' },
        el('h3', {}, highlighted(title)),
        el('p', { class: 'vp-note-text' }, highlighted(rest.join('\n'))));
    }
    case 'gallery':
      return el('div', { class: 'vp-gallery' }, rows.map((caption, i) => el('figure', { class: `vp-photo vp-tone-${i % 4}` },
        el('img', { class: 'vp-photo-img', src: smartAsset(`photo-${i % 6}`), alt: '', draggable: 'false' }),
        el('figcaption', { text: caption }))));
    case 'sns':
      return el('div', { class: 'vp-feed' }, rows.map((r) => {
        const m = r.match(/^(@[^:：]+)[:：]\s*(.*)$/);
        return el('article', { class: 'vp-post' }, smartGlyph('feed-row'), el('strong', { text: m ? m[1] : '@unknown' }), el('p', { text: m ? m[2] : r }));
      }));
    case 'voice':
      return el('ul', { class: 'vp-list' }, rows.map((r) => {
        const [title, script = ''] = r.split(/\s*\|\s*/);
        const detail = el('p', { class: 'vp-voice-text', hidden: true, text: script || '(소리만 녹음되어 있다)' });
        const play = el('button', { class: 'vp-play', type: 'button', 'aria-label': `${title} 재생`, 'aria-expanded': 'false' }, smartGlyph('play'));
        play.addEventListener('click', () => {
          detail.hidden = !detail.hidden;
          play.setAttribute('aria-expanded', String(!detail.hidden));
          play.replaceChildren(detail.hidden ? smartGlyph('play') : el('span', { 'aria-hidden': 'true', text: '❚❚' }));
        });
        const wave = el('span', { class: 'vp-voice-wave', 'aria-hidden': 'true' },
          Array.from({ length: 27 }, (_, i) => el('i', { vars: { '--sp-wave-h': `${VOICE_BARS[i % VOICE_BARS.length] * 100}%` } })));
        return el('li', { class: 'vp-voice' }, play, el('span', { class: 'vp-li-main', text: title }), wave, detail);
      }));
    default:
      return empty;
  }
}
