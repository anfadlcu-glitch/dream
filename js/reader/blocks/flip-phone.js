/**
 * 폴더폰: 가상 휴대폰과 같은 데이터([폴더폰] = [폰] + model: 'flip')를 2000년대 폴더폰으로 보여 줘요.
 *
 *   닫힌 채로 아래에서 스윽 올라옴 (겉면 작은 화면에 시각·새 문자 표시)
 *   → 탭하면 위 덮개가 열리며 큰 화면 + 아래 키패드
 *   → 방향키·확인·소프트키·통화·종료·숫자키로 대기화면 → (비밀번호) → 메뉴 → 문자함·통화목록·메모·앨범·음성녹음
 *   종료 키(대기화면에서) 또는 '닫고 돌아가기' → 덮개가 닫히고 내려감
 *
 * 화면 안 항목은 손가락으로 눌러도 되고, 컴퓨터에선 키보드 방향키·Enter·Backspace·숫자로도 돼요.
 */
import { el } from '../dom.js';
import { PHONE_APPS, PHONE_WALLPAPERS } from '../../engine/story.js?v=meteor1';
import { phoneMemoryApps } from '../../engine/player.js?v=meteor1';
import { phoneAttemptLimit, phoneHintForAttempt } from '../../engine/phone-lock.js';

/** 폴더폰 메뉴 이름·아이콘 (그 시절 이름) */
const FLIP_APPS = {
  messages: { icon: '✉', label: '문자' },
  call: { icon: '☎', label: '통화목록' },
  notes: { icon: '✎', label: '메모장' },
  gallery: { icon: '▣', label: '앨범' },
  sns: { icon: '◎', label: '미니홈피' },
  voice: { icon: '●', label: '음성녹음' },
};
/** 키패드: 숫자 · 천지인 · 영문 */
const KEYS = [
  ['1', 'ㅣ', '.QZ'], ['2', '·', 'ABC'], ['3', 'ㅡ', 'DEF'],
  ['4', 'ㄱㅋ', 'GHI'], ['5', 'ㄴㄹ', 'JKL'], ['6', 'ㄷㅌ', 'MNO'],
  ['7', 'ㅂㅍ', 'PRS'], ['8', 'ㅅㅎ', 'TUV'], ['9', 'ㅈㅊ', 'WXY'],
  ['*', '', ''], ['0', 'ㅇㅁ', ''], ['#', '', ''],
];

const lines = (text) => String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
function highlighted(text) {
  return String(text).split(/(\[\[[^\]]*\]\])/).filter(Boolean)
    .map((part) => (part.startsWith('[[') ? el('mark', { class: 'ff-mark', text: part.slice(2, -2) }) : part));
}

// Older authored call transcripts use two full-width spaces between [[speaker]] turns.
export function spaceCallTranscript(note) {
  if (!/^\[\[[^\[\]\r\n]{1,30}\]\]\s+\S/.test(note)) return note;
  return note.replace(/\u3000{2,}(?=\[\[[^\[\]\r\n]{1,30}\]\]\s+\S)/g, '\n\n');
}

export function drawFlipPhone(block, ctx) {
  const apps = (Array.isArray(block.apps) ? block.apps : []).filter((a) => PHONE_APPS.includes(a?.app));
  const memoryApps = new Set(phoneMemoryApps(block));
  const card = el('section', { class: 'b-phone-card' },
    el('span', { class: 'pc-icon', 'aria-hidden': 'true', text: '📟' }),
    el('p', { class: 'pc-text', text: ctx.text(block.intro || '폴더폰을 발견했다.') }));
  if (ctx.chosen !== undefined) {
    const got = Array.isArray(ctx.opened) ? ctx.opened.length : 0;
    card.append(el('small', { class: 'pc-done', text: ctx.chosen === 1 ? '폴더폰의 잠금을 풀지 못했다' : got ? `✦ 기억 ${got}개를 얻었다` : '폴더폰을 닫았다' }));
    ctx.append(card);
    return 1;
  }
  const opened = new Set();
  const openButton = el('button', { class: 'btn small pc-open', type: 'button', text: '📟 폴더폰 열기' });
  card.append(openButton);
  ctx.append(card);

  const wall = PHONE_WALLPAPERS.includes(block.wallpaper) ? block.wallpaper : 'night';
  const time = ctx.text(block.time || '01:02');
  const date = ctx.text(block.date || '');
  const code = String(block.lock?.code ?? '').replace(/\D/g, '');
  const max = code ? phoneAttemptLimit(block.lock.maxTries) : null;
  const unread = apps.reduce((n, a) => n + (a.app === 'messages' ? a.badge || 0 : 0), 0) || (block.notification?.text ? 1 : 0);
  const beep = (key) => ctx.sound?.()?.keyBeep?.(key);

  // ── 겉모습 ──
  const lcd = el('div', { class: `ff-lcd vp-wall-${wall}`, role: 'region', 'aria-live': 'polite', 'aria-label': '폴더폰 화면' });
  const softL = el('span', { class: 'ff-soft-label' });
  const softC = el('span', { class: 'ff-soft-label center' });
  const softR = el('span', { class: 'ff-soft-label' });
  const status = el('div', { class: 'ff-status', 'aria-hidden': 'true' },
    el('span', { class: 'ff-ant' }, el('b', { text: 'Y' }), el('i'), el('i'), el('i'), el('i')),
    el('span', { class: 'ff-status-mid' }, unread ? el('span', { class: 'ff-env', text: '✉' }) : null),
    el('span', { class: 'ff-status-time', text: time }),
    el('span', { class: 'ff-bat' }, el('i'), el('i'), el('i')));
  const screenFace = el('div', { class: 'ff-face ff-inner' },
    el('span', { class: 'ff-speaker', 'aria-hidden': 'true' }),
    el('div', { class: 'ff-lcd-frame' }, status, lcd, el('div', { class: 'ff-softbar', 'aria-hidden': 'true' }, softL, softC, softR)),
    el('span', { class: 'ff-brand', 'aria-hidden': 'true', text: 'DREAM' }));
  const outerFace = el('div', { class: 'ff-face ff-outer', 'aria-hidden': 'true' },
    el('span', { class: 'ff-cam' }),
    el('div', { class: 'ff-sub' },
      el('span', { class: 'ff-sub-time', text: time }),
      el('span', { class: 'ff-sub-date', text: date }),
      unread ? el('span', { class: 'ff-sub-msg', text: `✉ ${unread}` }) : null),
    el('span', { class: 'ff-outer-logo', text: 'DREAM' }));
  const lid = el('div', { class: 'ff-lid' }, screenFace, outerFace);

  const key = (cls, label, action, inner) => el('button', { class: `ff-key ${cls}`, type: 'button', 'aria-label': label, 'data-key': action }, inner);
  const keypad = el('div', { class: 'ff-base' },
    el('div', { class: 'ff-nav' },
      key('soft l', '왼쪽 소프트키', 'softL', el('span', { class: 'ff-dash' })),
      el('div', { class: 'ff-dpad' },
        key('dir up', '위', 'up', el('span', { text: '▲' })),
        key('dir left', '왼쪽', 'left', el('span', { text: '◀' })),
        key('ok', '확인', 'ok', el('span', { text: 'OK' })),
        key('dir right', '오른쪽', 'right', el('span', { text: '▶' })),
        key('dir down', '아래', 'down', el('span', { text: '▼' }))),
      key('soft r', '오른쪽 소프트키', 'softR', el('span', { class: 'ff-dash' })),
      key('call', '통화', 'call', el('span', { text: '통화' })),
      key('clr', '취소', 'clear', el('span', { text: 'C' })),
      key('end', '종료', 'end', el('span', { text: '종료' }))),
    el('div', { class: 'ff-num' }, KEYS.map(([n, ko, en]) => key('n', n === '*' ? '별표' : n === '#' ? '샵' : n, n,
      el('span', { class: 'ff-n' }, el('b', { text: n }), ko ? el('small', { class: 'ko', text: ko }) : null, en ? el('small', { class: 'en', text: en }) : null)))),
    el('span', { class: 'ff-mic', 'aria-hidden': 'true' }));
  const device = el('div', { class: 'ff-device closed' }, el('div', { class: 'ff-hinge-wrap' }, lid, el('span', { class: 'ff-hinge', 'aria-hidden': 'true' })), keypad);
  const tapHint = el('p', { class: 'ff-tap', text: '눌러서 열기' });
  const closeButton = el('button', { class: 'btn small ff-leave', type: 'button', text: '닫고 돌아가기' });
  const stage = el('div', { class: 'ff-stage', role: 'dialog', 'aria-modal': 'true', 'aria-label': '폴더폰' }, device, el('div', { class: 'ff-under' }, tapHint, closeButton));
  const backdrop = el('div', { class: 'ff-backdrop' }, stage);
  backdrop.addEventListener('click', (e) => e.stopPropagation());

  // ── 화면 상태 ──
  /** @type {any} */
  let view = { name: 'standby' };
  let toast = null;
  let typed = '';
  let wrong = ctx.tries?.() ?? 0;
  let unlocked = !code;
  let lockMsg = '';
  const exhausted = () => max !== null && wrong >= max;
  // 같은 종류 앱은 메뉴 하나로 모아요 (문자 줄이 여러 개면 문자함 하나에 여러 통)
  const menuItems = [];
  apps.forEach((app, index) => {
    let group = menuItems.find((g) => g.kind === app.app);
    if (!group) { group = { kind: app.app, title: app.title, badge: 0, entries: [] }; menuItems.push(group); }
    group.badge += app.badge || 0;
    group.entries.push({ app, index });
  });
  const groupOpened = (g) => g.entries.every((en) => opened.has(en.index));

  function setSoft(l, c, r) { softL.textContent = l; softC.textContent = c; softR.textContent = r; }
  function go(next) { view = next; toast = null; draw(); }
  function lcdTitle(text) { return el('div', { class: 'ff-title' }, text); }

  function draw() {
    const body = [];
    const v = view;
    if (v.name === 'standby') {
      setSoft('메뉴', '', '');
      body.push(el('div', { class: 'ff-standby' },
        el('p', { class: 'ff-clock', text: time }),
        el('p', { class: 'ff-date', text: date }),
        block.notification?.text ? el('p', { class: 'ff-noti' }, el('b', { text: `✉ ${ctx.text(block.notification.app || '새 문자')}` }), el('span', { text: ctx.text(block.notification.text) })) : null,
        unread && !block.notification?.text ? el('p', { class: 'ff-noti' }, el('b', { text: `✉ 새 문자 ${unread}건` })) : null));
    } else if (v.name === 'lock') {
      setSoft('', exhausted() ? '확인' : '확인', '지움');
      const clue = phoneHintForAttempt(block.lock, wrong);
      body.push(lcdTitle('잠금 해제'), el('div', { class: 'ff-lock' },
        el('p', { text: exhausted() ? '입력 횟수를 모두 사용했습니다.' : '비밀번호를 입력하세요' }),
        el('p', { class: 'ff-pin', 'aria-label': `${typed.length}자리 입력` }, [...code].map((_, i) => el('i', { text: i < typed.length ? '*' : '_' }))),
        lockMsg ? el('p', { class: 'ff-warn', text: lockMsg }) : null,
        max !== null && !exhausted() ? el('p', { class: 'ff-small', text: `남은 횟수 ${max - wrong}회` }) : null,
        clue ? el('p', { class: 'ff-small', text: `힌트: ${ctx.text(clue)}` }) : null));
    } else if (v.name === 'menu') {
      setSoft('선택', '확인', '이전');
      const cur = menuItems[v.sel];
      body.push(lcdTitle(cur ? ctx.text(cur.title || FLIP_APPS[cur.kind].label) : '메뉴'),
        el('div', { class: 'ff-menu' }, menuItems.map((it, i) => el('button', { class: `ff-menu-item${i === v.sel ? ' sel' : ''}`, type: 'button', tabindex: -1,
          onclick: () => { view.sel = i; press('ok'); } },
        el('span', { class: 'ff-menu-icon', 'aria-hidden': 'true', text: FLIP_APPS[it.kind].icon }),
        el('small', { text: String(i + 1) }),
        !groupOpened(it) && it.badge ? el('span', { class: 'ff-menu-badge', text: String(it.badge) }) : null))),
        menuItems.length ? null : el('p', { class: 'ff-empty', text: '메뉴가 비어 있습니다' }));
    } else if (v.name === 'list') {
      setSoft('열기', '확인', '이전');
      body.push(lcdTitle(v.title), v.items.length
        ? el('ol', { class: 'ff-list' }, v.items.map((it, i) => el('li', { class: `${i === v.sel ? 'sel' : ''}${it.missed ? ' missed' : ''}`, onclick: () => { view.sel = i; press('ok'); } },
          el('span', { class: 'ff-li-icon', 'aria-hidden': 'true', text: it.icon }),
          el('span', { class: 'ff-li-main' }, el('b', { text: it.title }), it.sub ? el('small', { text: it.sub }) : null))))
        : el('p', { class: 'ff-empty', text: '저장된 내용이 없습니다' }));
    } else if (v.name === 'read') {
      setSoft(v.items.length > 1 ? '다음' : '', '', '이전');
      const it = v.items[v.sel];
      body.push(lcdTitle(`${v.title} ${v.items.length > 1 ? `${v.sel + 1}/${v.items.length}` : ''}`.trim()),
        el('div', { class: 'ff-read' },
          it.head ? el('p', { class: 'ff-read-head', text: it.head }) : null,
          el('p', { class: 'ff-read-text' }, highlighted(it.body)),
          it.foot ? el('p', { class: 'ff-small', text: it.foot }) : null));
    } else if (v.name === 'album') {
      setSoft('보기', '확인', '이전');
      body.push(lcdTitle(`앨범 ${v.items.length ? `${v.sel + 1}/${v.items.length}` : ''}`),
        el('div', { class: 'ff-album' }, v.items.map((it, i) => el('button', { class: `ff-thumb ff-tone-${i % 4}${i === v.sel ? ' sel' : ''}`, type: 'button', tabindex: -1, 'aria-label': it.caption,
          onclick: () => { view.sel = i; press('ok'); } }, el('span', { text: '📷' })))));
    } else if (v.name === 'photo') {
      setSoft('이전 사진', '', '목록');
      body.push(lcdTitle(`사진 ${v.sel + 1}/${v.items.length}`), el('figure', { class: `ff-photo ff-tone-${v.sel % 4}` },
        el('span', { class: 'ff-photo-img', 'aria-hidden': 'true', text: '📷' }), el('figcaption', { text: v.items[v.sel].caption })));
    } else if (v.name === 'voice') {
      setSoft(v.playing ? '정지' : '재생', '', '이전');
      const it = v.items[v.sel];
      body.push(lcdTitle('음성녹음 재생'), el('div', { class: 'ff-voice' },
        el('p', { class: 'ff-read-head', text: it.title }),
        el('div', { class: `ff-progress${v.playing ? ' on' : ''}` }, el('i')),
        el('p', { class: 'ff-small', text: v.playing ? '▶ 재생 중...' : '■ 정지' }),
        v.playing || v.heard ? el('p', { class: 'ff-read-text', text: it.script || '(소리만 녹음되어 있다)' }) : null));
    }
    if (toast) body.push(toast);
    lcd.replaceChildren(...body.filter(Boolean));
    lcd.querySelector('.sel')?.scrollIntoView({ block: 'nearest' });
  }

  // ── 앱 열기 ──
  /** 기억이 붙은 앱 내용을 처음 보면 토스트 */
  function reveal(index) {
    if (index === undefined || index === null) return;
    if (memoryApps.has(index) && !opened.has(index)) {
      const app = apps[index];
      toast = el('div', { class: 'ff-toast', role: 'status' },
        el('b', { text: '✦ 기억의 조각 저장' }),
        app.memory ? el('span', { text: ctx.text(app.memory) }) : null,
        el('small', { text: '[확인]' }));
    }
    opened.add(index);
  }
  const rowsOf = (entries) => entries.flatMap((en) => lines(ctx.text(en.app.text)).map((row) => ({ row, index: en.index })));

  function openApp(group) {
    const label = ctx.text(group.title || FLIP_APPS[group.kind].label);
    const rows = rowsOf(group.entries);
    let next;
    if (group.kind === 'messages') {
      const items = rows.map(({ row, index }) => { const m = row.match(/^([^:：]+)[:：]\s*(.*)$/); return { who: m ? m[1].trim() : '', text: m ? m[2] : row, index }; })
        .map((m) => ({ index: m.index, icon: m.who === '나' ? '↗' : '✉', title: m.who === '나' ? '보낸 문자' : m.who || '알 수 없음', sub: m.text, head: m.who === '나' ? '보낸 문자' : `보낸사람: ${m.who || '알 수 없음'}`, body: m.text }));
      next = { name: 'list', title: label === '문자' ? '받은 문자함' : label, items, sel: 0, then: 'read' };
    } else if (group.kind === 'call') {
      const mine = [...(ctx.calls?.() ?? [])].reverse().map((c) => {
        const who = ctx.character(c.from)?.name ?? '알 수 없음';
        const declined = c.result === 'declined';
        return { icon: c.dir === 'out' ? '↗' : declined ? '✕' : '↙', title: who, sub: c.dir === 'out' ? '발신' : declined ? '거절' : '수신', missed: declined, head: who, body: c.dir === 'out' ? '발신 통화' : declined ? '거절한 전화' : '받은 전화' };
      });
      const written = rows.map(({ row, index }) => {
        const [name, when = '', note = ''] = row.split(/\s*[·|]\s*/);
        const missed = /부재/.test(note);
        return { index, icon: missed ? '↙' : '↗', title: name, sub: [when, note].filter(Boolean).join(' · '), missed, head: name, body: [when, spaceCallTranscript(note)].filter(Boolean).join('\n') || '통화 기록' };
      });
      group.entries.forEach((en) => { if (!lines(ctx.text(en.app.text)).length) reveal(en.index); });
      next = { name: 'list', title: label, items: [...mine, ...written], sel: 0, then: 'read' };
    } else if (group.kind === 'notes') {
      const items = group.entries.map((en) => {
        const [title = '메모', ...rest] = lines(ctx.text(en.app.text));
        return { index: en.index, icon: '✎', title, sub: rest[0] ?? '', head: title, body: rest.join('\n') || title };
      });
      next = items.length === 1 ? { name: 'read', title: label, items, sel: 0 } : { name: 'list', title: label, items, sel: 0, then: 'read' };
    } else if (group.kind === 'gallery') {
      next = { name: 'album', items: rows.map(({ row, index }) => ({ caption: row, index })), sel: 0 };
    } else if (group.kind === 'sns') {
      const items = rows.map(({ row, index }) => { const m = row.match(/^(@[^:：]+)[:：]\s*(.*)$/); return { index, icon: '◎', title: m ? m[1] : '@unknown', sub: m ? m[2] : row, head: m ? m[1] : '@unknown', body: m ? m[2] : row }; });
      next = { name: 'list', title: label, items, sel: 0, then: 'read' };
    } else {
      const items = rows.map(({ row, index }) => { const [title, script = ''] = row.split(/\s*\|\s*/); return { index, icon: '●', title, sub: '', script }; });
      next = { name: 'list', title: label, items, sel: 0, then: 'voice' };
    }
    next.menuSel = view.sel;
    view = next;
    toast = null;
    if (next.name === 'read') reveal(next.items[0]?.index);
    draw();
  }

  // ── 키 ──
  function tryCode() {
    if (typed === code) {
      unlocked = true;
      typed = '';
      lockMsg = '';
      return go({ name: 'menu', sel: 0 });
    }
    wrong = ctx.addTry?.() ?? wrong + 1;
    typed = '';
    lockMsg = '비밀번호가 틀렸습니다';
    if (!ctx.reduceMotion) { lcd.classList.remove('ff-buzz'); void lcd.offsetWidth; lcd.classList.add('ff-buzz'); }
    draw();
  }

  function press(k) {
    if (!device.classList.contains('open')) return;
    const v = view;
    if (toast) { toast = null; draw(); if (k === 'ok' || k === 'softL' || k === 'clear') return; }
    if (k === 'end') {
      if (v.name === 'standby') return close(0);
      return go({ name: 'standby' });
    }
    if (v.name === 'standby') {
      if (['ok', 'softL'].includes(k)) return unlocked ? go({ name: 'menu', sel: 0 }) : go({ name: 'lock' });
      if (/^[0-9]$/.test(k) && !unlocked) { go({ name: 'lock' }); return press(k); }
      return;
    }
    if (v.name === 'lock') {
      if (exhausted()) { if (['ok', 'softL'].includes(k)) close(1); return; }
      if (/^[0-9]$/.test(k) && typed.length < code.length) {
        typed += k;
        lockMsg = '';
        draw();
        if (typed.length === code.length) setTimeout(() => { if (view.name === 'lock') tryCode(); }, ctx.reduceMotion ? 0 : 220);
        return;
      }
      if (k === 'softR' || k === 'clear') { if (typed) { typed = typed.slice(0, -1); draw(); } else go({ name: 'standby' }); return; }
      if (k === 'ok' && typed.length === code.length) tryCode();
      return;
    }
    if (v.name === 'menu') {
      const n = menuItems.length;
      if (!n) { if (['softR', 'clear'].includes(k)) go({ name: 'standby' }); return; }
      const cols = 3;
      if (k === 'right') v.sel = (v.sel + 1) % n;
      else if (k === 'left') v.sel = (v.sel - 1 + n) % n;
      else if (k === 'down') v.sel = Math.min(n - 1, v.sel + cols);
      else if (k === 'up') v.sel = Math.max(0, v.sel - cols);
      else if (/^[1-9]$/.test(k) && Number(k) <= n) { v.sel = Number(k) - 1; return openApp(menuItems[v.sel]); }
      else if (['ok', 'softL'].includes(k)) return openApp(menuItems[v.sel]);
      else if (['softR', 'clear'].includes(k)) return go({ name: 'standby' });
      return draw();
    }
    const backToMenu = () => go({ name: 'menu', sel: v.menuSel ?? 0 });
    if (v.name === 'list') {
      const n = v.items.length;
      if (k === 'down' && n) v.sel = (v.sel + 1) % n;
      else if (k === 'up' && n) v.sel = (v.sel - 1 + n) % n;
      else if (['ok', 'softL', 'right'].includes(k) && n) {
        go(v.then === 'voice' ? { name: 'voice', items: v.items, sel: v.sel, playing: true, parent: v }
          : { name: 'read', title: v.title, items: v.items, sel: v.sel, parent: v });
        reveal(v.items[v.sel].index);
        return draw();
      } else if (['softR', 'clear', 'left'].includes(k)) return backToMenu();
      return draw();
    }
    if (v.name === 'read') {
      const text = lcd.querySelector('.ff-read');
      if (k === 'down') return text?.scrollBy({ top: 40 });
      if (k === 'up') return text?.scrollBy({ top: -40 });
      if ((k === 'right' || k === 'softL') && v.items.length > 1) { v.sel = (v.sel + 1) % v.items.length; reveal(v.items[v.sel].index); return draw(); }
      if (['softR', 'clear', 'left'].includes(k)) return v.parent ? go({ ...v.parent, sel: v.sel }) : backToMenu();
      return;
    }
    if (v.name === 'album') {
      const n = v.items.length;
      if (!n) { if (['softR', 'clear'].includes(k)) backToMenu(); return; }
      if (k === 'right') v.sel = (v.sel + 1) % n;
      else if (k === 'left') v.sel = (v.sel - 1 + n) % n;
      else if (k === 'down') v.sel = Math.min(n - 1, v.sel + 3);
      else if (k === 'up') v.sel = Math.max(0, v.sel - 3);
      else if (['ok', 'softL'].includes(k)) { go({ name: 'photo', items: v.items, sel: v.sel, menuSel: v.menuSel }); reveal(v.items[v.sel].index); return draw(); }
      else if (['softR', 'clear'].includes(k)) return backToMenu();
      return draw();
    }
    if (v.name === 'photo') {
      const n = v.items.length;
      if (k === 'right' || k === 'down') { v.sel = (v.sel + 1) % n; reveal(v.items[v.sel].index); return draw(); }
      if (k === 'left' || k === 'up' || k === 'softL') { v.sel = (v.sel - 1 + n) % n; reveal(v.items[v.sel].index); return draw(); }
      if (['softR', 'clear', 'ok'].includes(k)) return go({ name: 'album', items: v.items, sel: v.sel, menuSel: v.menuSel });
      return;
    }
    if (v.name === 'voice') {
      if (['ok', 'softL'].includes(k)) { v.playing = !v.playing; v.heard = true; return draw(); }
      if (['softR', 'clear', 'left'].includes(k)) return go({ ...v.parent, sel: v.sel });
    }
  }

  keypad.addEventListener('click', (e) => {
    const btn = /** @type {HTMLElement|null} */ (/** @type {Element} */ (e.target).closest('[data-key]'));
    if (!btn) return;
    const k = btn.dataset.key ?? '';
    beep(k);
    if (!ctx.reduceMotion) { btn.classList.remove('hit'); void btn.offsetWidth; btn.classList.add('hit'); }
    press(k);
  });
  const KEYMAP = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', Backspace: 'clear', Escape: 'end' };
  const onKey = (e) => {
    if (!backdrop.isConnected || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!device.classList.contains('open')) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); unfold(); }
      return;
    }
    const k = KEYMAP[/** @type {keyof typeof KEYMAP} */ (e.key)] ?? (/^[0-9*#]$/.test(e.key) ? e.key : null);
    if (!k) return;
    e.preventDefault();
    beep(k);
    keypad.querySelector(`[data-key="${CSS.escape(k)}"]`)?.classList.add('hit');
    setTimeout(() => keypad.querySelector(`[data-key="${CSS.escape(k)}"]`)?.classList.remove('hit'), 140);
    press(k);
  };

  // ── 열고 닫기 ──
  function unfold() {
    if (device.classList.contains('open')) return;
    device.classList.remove('closed');
    device.classList.add('open');
    tapHint.hidden = true;
    device.removeAttribute('role');
    device.removeAttribute('tabindex');
    device.removeAttribute('aria-label');
    beep('open');
    go({ name: 'standby' });
    setTimeout(() => keypad.querySelector('[data-key="ok"]')?.focus({ preventScroll: true }), ctx.reduceMotion ? 0 : 500);
  }
  device.addEventListener('click', (e) => { if (!device.classList.contains('open')) { e.stopPropagation(); unfold(); } });

  let closing = false;
  function close(option) {
    if (closing) return;
    closing = true;
    const done = () => {
      if (!backdrop.isConnected) return;
      backdrop.remove();
      if (!ctx.authorPreview) document.body.classList.remove('no-scroll');
      document.removeEventListener('keydown', onKey);
      const got = [...opened].filter((i) => memoryApps.has(i)).length;
      openButton.remove();
      card.append(el('small', { class: 'pc-done', text: option === 1 ? '폴더폰의 잠금을 풀지 못했다' : got ? `✦ 기억 ${got}개를 얻었다` : '폴더폰을 닫았다' }));
      ctx.onChoose(option, { opened: option === 0 ? [...opened] : [] });
    };
    if (ctx.reduceMotion) return done();
    device.classList.remove('open');
    device.classList.add('closed');
    setTimeout(() => backdrop.classList.add('leaving'), 420);
    setTimeout(done, 760);
  }
  closeButton.addEventListener('click', () => close(exhausted() && !unlocked ? 1 : 0));

  function open() {
    closing = false;
    device.classList.remove('open');
    device.classList.add('closed');
    tapHint.hidden = false;
    backdrop.classList.remove('leaving');
    if (!ctx.authorPreview) document.body.classList.add('no-scroll');
    ctx.stage.append(backdrop);
    document.addEventListener('keydown', onKey);
    device.setAttribute('tabindex', '0');
    device.setAttribute('role', 'button');
    device.setAttribute('aria-label', '닫힌 폴더폰. 눌러서 열기');
    setTimeout(() => device.focus({ preventScroll: true }), 50);
  }
  ctx.onDispose?.(() => {
    document.removeEventListener('keydown', onKey);
    if (!backdrop.isConnected) return;
    backdrop.remove();
    if (!ctx.authorPreview) document.body.classList.remove('no-scroll');
  });
  openButton.addEventListener('click', () => { if (!backdrop.isConnected) open(); });
  open();
  return 1;
}
