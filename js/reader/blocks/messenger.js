/**
 * 메신저(카톡형)
 * - 상대 메시지: 작가가 정한 대기 시간 후 "입력 중..."이 보이고 문자가 도착
 * - 내 메시지: 옆에 노란 "1"(안 읽음). 상대가 입력을 시작하면 "1"이 사라짐(입력 표시가 없으면 도착 시).
 * - 화면을 탭하면 남은 메시지가 한 번에 나옴 (renderer의 빨리감기)
 * - typing: true → 말풍선이 톡 떠오르고 글자가 한 글자씩 써짐
 * - sfx: true → 글자가 써질 때 "토도독" 소리 (독자가 효과음을 끄면 조용)
 * - 메시지마다: delay(ms) = [느림]/[빠름], hesitate = [망설임] → 입력 표시, 0.4초 공백, 입력 표시, 도착 (썼다 지웠다)
 * - readAfter(ms): 내 메시지의 '1'이 그만큼 뒤에 사라짐 ("(3초 뒤 읽음)")
 * - withPrevious: 같은 묶음의 말풍선은 한 번에 도착. readAll 마커: 답장으로 1을 없애지 않고 이 지점에서 해제.
 * - look: 방 꾸미기 (말풍선 색·글꼴·배경·글씨 크기·1/시간/프로필 보이기). 정해진 이름만 클래스로 (CSS는 tokens.css)
 */
import { el, avatar, setMarkedText, typeText } from '../dom.js?v=chatprofile1';
import { applyPaint } from '../block-paint.js?v=ppr1';
import { messengerNotices } from './messenger-notices.js?v=kakao-room2';
import { makeMessengerThreads } from "./messenger-threads.js";
import { MESSENGER_LOOK } from '../../engine/story.js?v=stg16';

import { formatKakaoDate } from '../../engine/kakao-date.js';

export const HESITATE_MS = 1200;

const refresher = new WeakMap();
const KEEP_MESSAGES = 3;

export function refreshMessengerCuts(scope) {
  for (const room of scope.querySelectorAll('.b-messenger')) refresher.get(room)?.();
}

function makeMessageCut(room, list, older, ctx) {
  const rows = [];
  const markers = [];
  let opened = false;
  function update() {
    const compact = !!ctx.oneCut?.();
    if (!compact) opened = false;
    let cutoff = compact ? Math.max(0, rows.length - KEEP_MESSAGES) : 0;
    while (cutoff > 0 && rows[cutoff]?.dataset.sameBeat === 'true') cutoff--;
    const clipped = cutoff > 0 && !opened;
    older.hidden = cutoff === 0;
    older.setAttribute('aria-expanded', String(opened && cutoff > 0));
    older.textContent = opened ? '이전 메시지 접기' : `이전 메시지 ${cutoff}개`;
    rows.forEach((node, index) => {
      node.classList.toggle('m-cut-first', clipped && index === cutoff);
      node.hidden = clipped && index < cutoff;
    });
    let nearest = -1;
    markers.forEach(({ nextIndex }, index) => { if (nextIndex <= cutoff) nearest = index; });
    markers.forEach(({ node, nextIndex }, index) => {
      node.hidden = clipped && nextIndex <= cutoff && index !== nearest;
    });
  }
  older.addEventListener('click', () => {
    const { top } = older.getBoundingClientRect();
    opened = !opened;
    update();
    if (older.getBoundingClientRect().top !== top) older.focus({ preventScroll: true });
  });
  refresher.set(room, update);
  return {
    revealHistory() { opened = true; update(); },
    message(node) { rows.push(node); list.append(node); update(); },
    marker(node) { markers.push({ node, nextIndex: rows.length }); list.append(node); update(); },
  };
}

/** 방 꾸미기 → 클래스 이름들 (엔진이 이미 걸렀지만, 여기서도 정해진 이름만) */
export function lookClasses(look) {
  if (!look || typeof look !== 'object') return '';
  const names = [];
  for (const [key, short] of /** @type {const} */ ([['theme', 'mt'], ['font', 'mf'], ['bg', 'mb'], ['size', 'ms']])) {
    if (MESSENGER_LOOK[key].includes(look[key])) names.push(`${short}-${look[key]}`);
  }
  if (look.avatar === false) names.push('no-avatar');
  return names.join(' ');
}

/** 지금 시각 "오후 3:12" (보낸 시간을 따로 안 쓴 방에서 시간 보이기를 켰을 때) */
export function clockText(date = new Date()) {
  const h = date.getHours();
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(date.getMinutes()).padStart(2, '0')}`;
}

// Stories can deliberately show the sender’s unread counter on an incoming bubble.
export function messengerReceipt(message, { explicitRead = false, show = true, instant = false } = {}) {
  const mine = message.from === 'me';
  const held = message.keepUnread === true;
  const readAfter = !held && !explicitRead && mine && typeof message.readAfter === 'number' ? message.readAfter : null;
  return { visible: show && message.hideUnread !== true && (mine || held) && !(readAfter !== null && instant), held, readAfter };
}

function makeDateMarker(label, cut, list) {
  const { text, isDate } = formatKakaoDate(label);
  if (!isDate) return el('div', { class: 'm-divider m-cut-record', role: 'separator' }, el('span', { class: 'm-date-pill', text }));
  const summary = el('summary', { class: 'm-date-pill', 'aria-label': `${text}, 날짜로 이동` }, text, el('span', { 'aria-hidden': 'true', text: ' ›' }));
  const options = el('div', { class: 'm-date-options', role: 'group', 'aria-label': '날짜로 이동' });
  const picker = el('details', { class: 'm-date-picker' }, summary, options);
  picker.addEventListener('click', (event) => event.stopPropagation());
  picker.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && picker.open) {
      event.preventDefault(); event.stopPropagation(); picker.open = false; summary.focus();
    }
  });
  picker.addEventListener('toggle', () => {
    if (!picker.open) return;
    for (const other of list.querySelectorAll('.m-date-picker[open]')) if (other !== picker) other.open = false;
    options.replaceChildren(...Array.from(list.querySelectorAll('[data-m-date]'), (target) => {
      const option = el('button', { type: 'button', text: target.dataset.mDate });
      option.addEventListener('click', () => {
        picker.open = false;
        cut.revealHistory();
        target.querySelector('summary')?.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'center' });
      });
      return option;
    }));
  });
  return el('div', { class: 'm-divider m-cut-record', 'data-m-date': text }, picker);
}

export async function drawMessenger(block, ctx) {
  const list = el('div', { class: 'm-list' });
  const look = block.look ?? {};
  const typewriter = look.animation === 'typewriter' || (look.animation !== 'pop' && block.typing);
  const pop = look.animation === 'pop' || typewriter;
  const notices = messengerNotices(block.notices, ctx);
  const older = el('button', { class: 'm-cut-toggle', type: 'button', 'aria-expanded': 'false', hidden: true });
  const room = el('section', { class: `b-messenger ${lookClasses(look)}`.trim(), 'aria-label': '메신저' },
    el('header', { class: 'm-head', text: ctx.text(block.room ?? '메신저') }),
    notices.host, older, list,
  );
  const cut = makeMessageCut(room, list, older, ctx);
  const threads = makeMessengerThreads(room, block.threads, ctx);
  applyPaint(room, 'messenger', look.paint);
  ctx.append(room);

  const messages = [...(ctx.phonePrelude ?? []), ...(Array.isArray(block.messages) ? block.messages : [])];
  const explicitRead = messages.some((msg) => msg?.readAll === true);
  let lastFrom = null;
  let bundled = false;
  const pendingDates = [];
  const pendingThreadNotices = [];
  for (const [index, msg] of messages.entries()) {
    if (msg?.readAll === true) {
      const unread = [...list.querySelectorAll('.unread:not(.read)')];
      if (unread.length && !ctx.instant && !ctx.reduceMotion && !ctx.skipping?.()) await ctx.wait(520);
      for (const n of unread) {
        if (ctx.instant || ctx.reduceMotion || ctx.skipping?.()) n.remove();
        else {
          n.setAttribute('aria-hidden', 'true');
          n.classList.add('read');
        }
      }
      if (unread.length && !ctx.instant && !ctx.reduceMotion && !ctx.skipping?.()) await ctx.wait(400);
      bundled = false;
      continue;
    }
    if (msg?.divider !== undefined) { // [다음 날] / [날짜: …] 가운데 구분선
      pendingDates.push(ctx.text(String(msg.divider)));
      lastFrom = null;
      bundled = false;
      continue;
    }
    const ready = ctx.instant || msg.preloaded || (msg.phoneArrival && (ctx.noTimer || ctx.readAll));
    const sameBeat = bundled && msg.withPrevious === true;
    bundled = messages[index + 1]?.withPrevious === true && typeof messages[index + 1]?.text === 'string';
    const group = sameBeat || bundled;
    const mine = msg.from === 'me';
    const text = ctx.text(msg.text);
    const delay = typeof msg.delay === 'number' ? msg.delay : mine ? 500 : Math.min(600 + text.length * 45, 2200);

    if (threads.hidden(msg)) {
      if (!ready && !sameBeat) await ctx.wait(delay);
      threads.publish(msg);
      if (msg.id) pendingThreadNotices.push(msg);
      continue;
    }

    if (!ready && !sameBeat && !ctx.skipping?.()) {
      // A per-message hesitation cue explicitly opts in, even if ordinary room hints are off.
      const canShowTyping = msg.hesitate === true || (look.hideTyping !== true && (!mine || typeof msg.typingDuration === 'number'));
      if (msg.phoneArrival || !canShowTyping) {
        await ctx.wait(delay);
        if (msg.phoneArrival && !ctx.skipping?.()) ctx.sound?.()?.phoneMessagePing?.();
      } else {
        const authoredDelay = typeof msg.delay === 'number';
        if (authoredDelay && delay > 0) await ctx.wait(delay);
        const duration = Number.isFinite(msg.typingDuration)
          ? Math.max(100, Math.min(8000, msg.typingDuration))
          : authoredDelay || msg.hesitate ? HESITATE_MS : delay;
        const showTyping = async () => {
          if (ctx.skipping?.()) return;
          // The read receipt changes only when typing really becomes visible.
          if (!mine && !explicitRead) for (const n of list.querySelectorAll('.unread:not([data-keep-unread]):not([data-timed-read])')) n.remove();
          const typing = el('div', { class: `m-row typing${mine ? ' mine' : ''}` },
            el('span', { class: 'm-bubble' }, '입력 중', el('span', { class: 'dots', 'aria-hidden': 'true' })));
          list.append(typing);
          ctx.scroll();
          try { await ctx.wait(duration); }
          finally { typing.remove(); }
        };
        await showTyping();
        if (msg.hesitate && !ctx.skipping?.()) {
          await ctx.wait(400);
          await showTyping();
        }
      }
    }

    // 상대가 말하면 내 메시지들은 '읽음' 처리 → 1 사라짐
    if (!mine && !explicitRead) for (const n of list.querySelectorAll('.unread:not([data-keep-unread]):not([data-timed-read])')) n.remove();

    const who = mine ? null : ctx.character(msg.from);
    const continued = lastFrom === msg.from; // 같은 사람이 연달아 보내면 이름 생략
    lastFrom = msg.from;

    const bubble = el('span', { class: 'm-bubble' });
    if (!typewriter || group || ready || msg.phoneArrival) setMarkedText(bubble, text);
    // 안 읽음 '1': 방에서 숨겼으면 없음. (3초 뒤 읽음)이면 그 시간 뒤 사라짐 (불러오기·빨리감기에서는 이미 읽은 것으로)
    const { visible, held, readAfter } = messengerReceipt(msg, { explicitRead, show: look.read !== false, instant: ctx.instant });
    const unread = visible
      ? el('span', { class: 'unread', 'aria-label': '안 읽음', 'data-keep-unread': held || null, 'data-timed-read': readAfter !== null || null, text: '1' }) : null;
    const popping = pop && !ready && !ctx.reduceMotion && !ctx.skipping?.();
    if (!ctx.instant && msg.cutAmbience === true) ctx.cutAmbient?.();
    for (const label of pendingDates.splice(0)) cut.marker(makeDateMarker(label, cut, list));
    cut.message(
      el('div', { class: `m-row m-cut-record${mine ? ' mine' : ''}${continued ? ' cont' : ''}${popping ? ' pop' : ''}`, vars: who ? { '--c': who.color } : undefined, 'data-same-beat': sameBeat ? 'true' : null },
        !mine && !continued && look.avatar !== false ? avatar(who, ctx.story?.assets?.[who.avatarAsset]) : null,
        el('div', { class: 'm-col' },
          !mine ? el('span', { class: continued ? 'm-name m-cut-name' : 'm-name', text: who.messengerName }) : null,
          el('div', { class: 'm-line' },
            bubble,
            el('span', { class: 'm-meta' },
              unread,
              msg.time || look.time ? el('span', { class: 'm-time', text: msg.time || clockText() }) : null,
            ),
          ),
          threads.button(msg),
        ),
      ),
    );
    threads.publish(msg);
    for (const prior of pendingThreadNotices.splice(0)) notices.reveal(prior.id, prior.text);
    notices.reveal(msg.id, msg.text);
    if (!bundled) ctx.scroll();
    if (group && !sameBeat && !ready && !msg.phoneArrival && typewriter && block.sfx) ctx.typingTick?.();
    if (typewriter && !group && !ready && !msg.phoneArrival) {
      const sound = block.sfx ? ctx.sound?.() : null;
      await typeText(bubble, text, ctx, { onChar: sound ? () => sound.tick() : null, speed: 42 });
    }
    // 다 보낸 뒤부터 재요 (기다리는 동안 독자는 계속 읽을 수 있음)
    if (unread && readAfter !== null) setTimeout(() => unread.classList.add('read'), readAfter);
  }
}
