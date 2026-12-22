/**
 * 서버 채팅방 (디코 느낌): 채널 머리 + 프사·이름·시각으로 묶인 메시지가 차례로 올라와요
 *   { type: 'guild', server, channel, input?, items: [{ from, text, time?, reply?: { from, text }, reactions?: [{ label, count }] } | { divider }] }
 *
 * - 말이 올라오기 전 '○○님이 입력하고 있어요…'가 떠요
 * - 같은 사람이 이어서 말하면 프사·이름 없이 한 묶음으로
 * - 답장은 위에 원래 말이 작게, @닉네임 멘션은 강조 (독자 이름이 멘션되면 그 말 전체가 노랗게)
 * - 반응을 누르면 독자도 하나 더할 수 있어요 / 채팅 입력(켜기)이면 독자도 메시지를 쳐요 (이 화면에서만, 저장 안 함)
 * - 실제 서비스 이름·로고는 넣지 않은 가상의 채팅방이에요
 */
import { el } from '../dom.js';
import { applyPaint } from '../block-paint.js?v=ppr1';

const nickTone = (nick) => { let h = 0; for (const ch of nick) h = (h * 31 + ch.codePointAt(0)) | 0; return Math.abs(h) % 8; };

function svg(d, cls) {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('class', cls);
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', d);
  s.append(p);
  return s;
}
const HASH = 'M10 3L8 21M16 3l-2 18M4 8.5h17M3 15.5h17';
const PLUS = 'M12 5v14M5 12h14';
const REPLY = 'M5 18V12a5 5 0 0 1 5-5h9';

export function drawGuild(block, ctx) {
  const items = Array.isArray(block.items) ? block.items : [];
  const me = ctx.character?.('me')?.name || '나';
  const channel = ctx.text(block.channel || '일반');
  const typing = el('div', { class: 'gd-typing', 'aria-live': 'polite' });
  const list = el('div', { class: 'gd-list', role: 'log', 'aria-label': `#${channel} 채팅` });
  const field = el('input', { class: 'gd-field', type: 'text', maxlength: '200', placeholder: `#${channel}에 메시지 보내기`, 'aria-label': '메시지 입력', enterkeyhint: 'send' });
  const form = block.input ? el('form', { class: 'gd-form' },
    el('span', { class: 'gd-plus', 'aria-hidden': 'true' }, svg(PLUS, 'gd-ico')), field) : null;
  const card = el('section', { class: `b-guild${ctx.instant ? '' : ' enter'}`, 'aria-label': `${ctx.text(block.server || '')} #${channel}` },
    el('header', { class: 'gd-head' },
      svg(HASH, 'gd-ico gd-hash'),
      el('b', { text: channel }),
      block.server ? el('span', { class: 'gd-server', text: ctx.text(block.server) }) : null),
    list,
    el('div', { class: 'gd-bottom' }, form ?? el('div', { class: 'gd-form gd-locked' }, el('span', { text: `#${channel}` })), typing));
  applyPaint(card, 'guild', block.paint);
  ctx.append(card);

  let lastFrom = null;
  let lastTime = null;
  /** @멘션을 강조해서 글 조각으로 */
  function textWithMentions(text) {
    const out = [];
    let at = 0;
    for (const m of text.matchAll(/@([^\s@]{1,20})/g)) {
      if (m.index > at) out.push(text.slice(at, m.index));
      out.push(el('span', { class: 'gd-mention', text: m[0] }));
      at = m.index + m[0].length;
    }
    if (at < text.length) out.push(text.slice(at));
    return out;
  }
  function post(it, { mine = false, animate = !ctx.instant } = {}) {
    if (it.divider !== undefined) {
      list.append(el('div', { class: 'gd-divider', role: 'separator' }, el('span', { text: ctx.text(it.divider) })));
      lastFrom = null;
      return;
    }
    const from = mine ? me : ctx.text(it.from);
    const text = mine ? it.text : ctx.text(it.text);
    const time = it.time ? ctx.text(it.time) : '';
    const grouped = from === lastFrom && !it.reply && time === lastTime;
    lastFrom = from; lastTime = time;
    const mentionsMe = !mine && text.split(/\s+/).some((w) => w.startsWith(`@${me}`)); // @하루, @하루야 모두
    const reactions = (it.reactions ?? []).map((r) => {
      let on = false;
      const count = el('span', { text: String(r.count) });
      return el('button', { type: 'button', class: 'gd-react', 'aria-pressed': 'false', onclick: (e) => {
        on = !on;
        e.currentTarget.setAttribute('aria-pressed', String(on));
        count.textContent = String(r.count + (on ? 1 : 0));
      } }, el('span', { class: 'gd-react-label', text: ctx.text(r.label) }), count);
    });
    const tone = mine ? 'me' : String(nickTone(from));
    const msg = el('div', { class: `gd-msg${grouped ? ' grouped' : ''}${mentionsMe ? ' mention-me' : ''}${mine ? ' mine' : ''}${animate ? ' in' : ''}` },
      it.reply ? el('div', { class: 'gd-reply' },
        svg(REPLY, 'gd-ico gd-reply-line'),
        el('span', { class: `gd-mini gd-c${nickTone(ctx.text(it.reply.from))}`, 'aria-hidden': 'true', text: Array.from(ctx.text(it.reply.from))[0] ?? '?' }),
        el('b', { class: `gd-t${nickTone(ctx.text(it.reply.from))}`, text: ctx.text(it.reply.from) }),
        el('span', { class: 'gd-reply-text', text: ctx.text(it.reply.text) })) : null,
      el('div', { class: 'gd-row' },
        grouped ? el('span', { class: 'gd-gap', 'aria-hidden': 'true' }) : el('span', { class: `gd-avatar gd-c${tone}`, 'aria-hidden': 'true', text: Array.from(from)[0] ?? '?' }),
        el('div', { class: 'gd-body' },
          grouped ? null : el('div', { class: 'gd-name-row' },
            el('b', { class: `gd-name gd-t${tone}`, text: from }),
            time ? el('time', { class: 'gd-time', text: `오늘 ${time}` }) : null),
          el('p', { class: 'gd-text' }, textWithMentions(text)),
          reactions.length ? el('div', { class: 'gd-reacts' }, reactions) : null)));
    list.append(msg);
    list.scrollTop = list.scrollHeight;
  }

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = field.value.trim().slice(0, 200);
      if (!text) return;
      field.value = '';
      post({ text }, { mine: true, animate: true });
    });
  }

  if (ctx.instant) {
    for (const it of items) post(it);
    return undefined;
  }

  let alive = true;
  ctx.onDispose?.(() => { alive = false; });
  const pause = (ms) => ctx.wait(ctx.reduceMotion ? Math.min(ms, 250) : ms);
  return (async () => {
    for (const it of items) {
      if (!alive || !card.isConnected) break;
      if (it.from !== undefined && !ctx.reduceMotion) {
        // 입력 중…: 말이 길수록 조금 더 오래
        typing.replaceChildren(el('span', { class: 'gd-dots', 'aria-hidden': 'true' }, el('i'), el('i'), el('i')),
          el('span', {}, el('b', { text: ctx.text(it.from) }), '님이 입력하고 있어요…'));
        await pause(Math.min(2200, 550 + Array.from(it.text).length * 40));
        typing.replaceChildren();
      }
      post(it);
      await pause(it.divider !== undefined ? 400 : 350);
    }
    typing.replaceChildren();
  })();
}
