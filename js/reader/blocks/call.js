/**
 * 전화: 수신 화면 → [받기] (→ 통화 자막이 한 줄씩) / [거절]
 * { type: 'call', from: 'haru', lines: [{ from: 'haru'|'me', text }], decline?: { effects, goto } }
 * 엔진에서는 선택지처럼 다뤄요: 0번 = 받기, 1번 = 거절 (decline이 있을 때만)
 * 내 대사는 오른쪽, 상대 대사는 왼쪽 말풍선
 * typing: true → 말풍선이 톡 떠오르며 한 글자씩 / sfx: true → 인물마다 다른 목소리로 "알랄랄라"
 *
 * 글쓰기 [전화: 해원] (엔진 2.0):
 * - open: true  → 통화가 끝나도 '통화 중'으로 남아, 아래 선택지·이어지는 대사가 같은 통화 화면에 붙어요
 * - cont: true  → 받기/거절 없이, 열려 있는 통화 화면에 대사만 이어 붙임 (없으면 새 통화 화면)
 * - outgoing    → 내가 건 전화: "연결 중…" 뒤에 저절로 연결
 * - number      → 발신자 아래 전화번호
 * - theme: 'light' → 밝은 통화 화면 (원고: 화면: 밝게)
 * - 통화 줄: { text } 대사 / { note } 통화 속 지문 / { fx: 'noise'|'cut' } 잡음·끊김 / { pause: ms } 정적
 * - callend 블록 → 열린 통화 화면을 '통화 종료'(cut이면 '통화가 끊겼어요')로
 */
import { el, avatar, typeText } from '../dom.js';
import { fillRich, hasRich, typeRich } from '../styled-text.js?v=ppr1';
import { voicePitch } from '../sfx.js';
import { visibleOptions } from '../../engine/player.js?v=stg13';

/** 지금 열려 있는(통화 중인) 통화 화면 */
export function openCallCard(ctx) {
  const cards = ctx.stage?.querySelectorAll?.('.b-call.open');
  return cards?.length ? cards[cards.length - 1] : null;
}

/** 통화 화면 닫기: 장면이 바뀌거나 [전화종료] */
export function closeCallCard(card, cut = false) {
  if (!card) return;
  card.classList.remove('open', 'connected', 'ringing', 'dialing');
  card.classList.add('ended');
  if (cut) card.classList.add('cut');
  const status = card.querySelector('.call-status');
  if (status) status.textContent = cut ? '통화가 끊겼어요' : '통화 종료';
}

function makeCard(block, ctx, statusText) {
  const caller = ctx.character(block.from);
  const status = el('p', { class: 'call-status', text: statusText });
  const card = el('section', { class: block.theme === 'light' ? 'b-call is-light' : 'b-call', 'aria-label': `${caller.name}와(과)의 통화`, vars: { '--c': caller.color } },
    el('div', { class: 'call-top' },
      el('div', { class: 'call-avatar' }, avatar(caller)),
      el('strong', { class: 'call-name', text: caller.name }),
      block.number ? el('small', { class: 'call-number', text: ctx.text(block.number) }) : null,
      status,
    ),
    el('div', { class: 'call-lines', 'aria-live': 'polite' }),
  );
  return { card, status, lines: /** @type {HTMLElement} */ (card.querySelector('.call-lines')), caller };
}

/** 통화 줄 하나를 바로 그림 (불러오기·빨리감기: 기다리지 않고 순서대로) */
function staticLine(block, ctx, linesBox, line) {
  if (line.pause) return linesBox.append(el('p', { class: 'call-pause done', 'aria-label': '말이 없다', text: '……' }));
  if (line.fx) return linesBox.append(el('p', { class: `call-fx fx-${line.fx}`, text: line.fx === 'noise' ? '치지직…' : '— 뚝, 뚜… 신호가 잠깐 끊겼다 —' }));
  if (line.note !== undefined) return linesBox.append(noteLine(ctx, line.note));
  if (line.text) showLine(block, ctx, linesBox, line, false);
}

/** 통화 줄들을 차례로 (live = 시간차·타자 연출) */
async function playLines(block, ctx, linesBox, card, live) {
  const all = Array.isArray(block.lines) ? block.lines : [];
  if (!live) {
    for (const line of all) if (line) staticLine(block, ctx, linesBox, line);
    return;
  }
  for (const line of all) {
    if (!line) continue;
    if (line.pause) {
      // 정적: 상대가 말을 잇지 못하는 시간 (점 세 개가 깜빡이다가 '……'로 남음)
      const hold = el('p', { class: 'call-pause', 'aria-label': '말이 없다' }, el('i'), el('i'), el('i'));
      linesBox.append(hold);
      if (live) {
        ctx.scroll();
        await ctx.wait(line.pause);
      }
      hold.replaceChildren('……');
      hold.classList.add('done');
      continue;
    }
    if (line.fx) {
      const text = line.fx === 'noise' ? '치지직…' : '— 뚝, 뚜… 신호가 잠깐 끊겼다 —';
      linesBox.append(el('p', { class: `call-fx fx-${line.fx}`, text }));
      if (live && !ctx.reduceMotion) {
        card.classList.add(line.fx === 'noise' ? 'noise' : 'dropout');
        ctx.vibrate?.(line.fx === 'noise' ? [20, 30, 20] : [80]);
        ctx.scroll();
        await ctx.wait(line.fx === 'noise' ? 700 : 1100);
        card.classList.remove('noise', 'dropout');
      }
      continue;
    }
    if (line.note !== undefined) {
      if (live) await ctx.wait(350);
      const typers = [];
      linesBox.append(noteLine(ctx, line.note, live && !ctx.reduceMotion ? typers : undefined));
      if (live) ctx.scroll();
      if (typers.length) await typeRich(typers, ctx);
      continue;
    }
    if (!line.text) continue;
    if (live) await ctx.wait(block.typing ? 450 : Math.min(500 + String(line.text).length * 40, 1800));
    await showLine(block, ctx, linesBox, line, live);
    if (live) ctx.scroll();
  }
}

/** 통화 속 지문 ({{글꾸: …}} 꾸미기 가능) */
function noteLine(ctx, note, typers) {
  return fillRich(el('p', { class: 'call-note' }), note, ctx.text, typers);
}

async function showLine(block, ctx, linesBox, line, live) {
  const mine = line.from === 'me';
  const id = line.from || block.from;
  const speaker = ctx.character(id);
  const rich = hasRich(line.text);
  const typing = live && block.typing && !rich;
  /** @type {Array<any>} */
  const typers = [];
  const words = rich ? fillRich(el('span', { class: 'call-words' }), line.text, ctx.text, live && !ctx.reduceMotion ? typers : undefined)
    : el('span', { class: 'call-words', text: typing ? '' : ctx.text(line.text ?? '') });
  linesBox.append(el('p', { class: `call-line${mine ? ' mine' : ''}${typing && !ctx.reduceMotion ? ' pop' : ''}`, vars: { '--c': speaker.color } },
    el('span', { class: 'call-speaker', text: speaker.name }),
    words,
  ));
  if (typers.length) { ctx.scroll(); await typeRich(typers, ctx); }
  if (!typing) return;
  ctx.scroll();
  const sound = block.sfx ? ctx.sound?.() : null;
  const pitch = voicePitch(id);
  let n = 0;
  // 두 글자에 한 번 '음절' 소리 → 알 랄 랄 라
  await typeText(words, ctx.text(line.text ?? ''), ctx, { speed: 55, onChar: sound ? (ch) => (n++ % 2 === 0) && sound.babble(ch, pitch) : null });
}

export function drawCall(block, ctx) {
  if (block.cont) return drawCallCont(block, ctx);
  const { card, status, lines } = makeCard(block, ctx, block.outgoing ? '연결 중…' : '전화가 왔어요');
  card.classList.add(block.outgoing ? 'dialing' : 'ringing');
  const actions = el('div', { class: 'call-actions' });
  card.append(actions);

  // 불러오기로 다시 그릴 때: 결과만
  if (ctx.chosen !== undefined) {
    card.classList.remove('ringing', 'dialing');
    if (ctx.chosen === 1) {
      card.classList.add('declined');
      status.textContent = '거절한 전화';
    } else {
      playLines(block, ctx, lines, card, false);
      if (block.open) {
        card.classList.add('connected', 'open');
        status.textContent = '통화 중';
      } else {
        card.classList.add('ended');
        status.textContent = '통화 종료';
      }
    }
    ctx.append(card);
    return 1;
  }

  const connect = () => {
    actions.remove();
    card.classList.remove('ringing', 'dialing');
    card.classList.add('connected');
    if (block.open) card.classList.add('open');
    status.textContent = '통화 중';
    ctx.animate(async () => {
      await playLines(block, ctx, lines, card, true);
      if (block.open) return; // 통화는 계속: 아래 선택지·대사가 이 화면에 붙음
      await ctx.wait(400);
      card.classList.replace('connected', 'ended');
      status.textContent = '통화 종료';
    }).then(() => ctx.onChoose(0));
  };

  // 내가 건 전화: 신호가 가다가 저절로 연결
  if (block.outgoing) {
    ctx.append(card);
    setTimeout(() => { if (card.isConnected) connect(); }, ctx.reduceMotion || ctx.skipping?.() ? 300 : 1600);
    return 1;
  }

  const options = visibleOptions(block, ctx.vars);
  const accept = el('button', { class: 'call-btn accept', type: 'button', 'aria-label': '전화 받기' }, el('span', { 'aria-hidden': 'true', text: '📞' }), '받기');
  const decline = options.some((o) => o.index === 1)
    ? el('button', { class: 'call-btn decline', type: 'button', 'aria-label': '전화 거절' }, el('span', { 'aria-hidden': 'true', text: '✕' }), '거절')
    : null;
  actions.append(...[decline, accept].filter(Boolean));
  if (!ctx.reduceMotion) ctx.vibrate?.([200, 100, 200]);

  accept.addEventListener('click', connect);
  decline?.addEventListener('click', () => {
    actions.remove();
    card.classList.remove('ringing');
    card.classList.add('declined');
    status.textContent = '거절한 전화';
    ctx.onChoose(1);
  });

  ctx.append(card);
  accept.focus({ preventScroll: true });
  return options.length;
}

/** 통화 중 이어지는 대사: 열린 통화 화면에 붙임 (없으면 새 '통화 중' 화면) */
async function drawCallCont(block, ctx) {
  let card = openCallCard(ctx);
  /** @type {HTMLElement | null | undefined} */
  let lines = card?.lastElementChild?.classList.contains('call-lines') ? /** @type {HTMLElement} */ (card.lastElementChild) : null;
  if (card && !lines) {
    // 선택지 뒤에 이어지는 대사는 선택지 아래에
    lines = el('div', { class: 'call-lines', 'aria-live': 'polite' });
    card.append(lines);
  }
  if (!card || !lines) {
    const made = makeCard(block, ctx, '통화 중');
    card = made.card;
    lines = made.lines;
    card.classList.add('connected', 'open');
    ctx.append(card);
  }
  await playLines(block, ctx, lines, card, !ctx.instant);
  ctx.scroll();
}

/** [전화종료]: 열린 통화 화면을 닫음 */
export function drawCallEnd(block, ctx) {
  const card = openCallCard(ctx);
  if (!card) return;
  closeCallCard(card, block.cut === true);
  if (block.cut && !ctx.instant && !ctx.reduceMotion) {
    ctx.vibrate?.([120]);
    card.classList.add('dropout');
    setTimeout(() => card.classList.remove('dropout'), 600);
  }
}
