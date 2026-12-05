/**
 * 메신저(카톡형)
 * - 상대 메시지: "입력 중..." 표시 후 시간차로 도착
 * - 내 메시지: 옆에 노란 "1"(안 읽음). 상대가 답장하면 "1"이 사라짐(읽음)
 * - 화면을 탭하면 남은 메시지가 한 번에 나옴 (renderer의 빨리감기)
 * - typing: true → 말풍선이 톡 떠오르고 글자가 한 글자씩 써짐
 * - sfx: true → 글자가 써질 때 "토도독" 소리 (독자가 효과음을 끄면 조용)
 * - 메시지마다: delay(ms) = [느림]/[빠름], hesitate = [망설임] → "..."가 1.2초 떴다가 사라진 뒤 도착 (썼다 지웠다)
 */
import { el, avatar, typeText } from '../dom.js';

export const HESITATE_MS = 1200;

export async function drawMessenger(block, ctx) {
  const list = el('div', { class: 'm-list' });
  const room = el('section', { class: 'b-messenger', 'aria-label': '메신저' },
    el('header', { class: 'm-head', text: ctx.text(block.room ?? '메신저') }),
    list,
  );
  ctx.append(room);

  let lastFrom = null;
  for (const msg of Array.isArray(block.messages) ? block.messages : []) {
    if (msg?.divider !== undefined) { // [다음 날] / [날짜: …] 가운데 구분선
      list.append(el('div', { class: 'm-divider', role: 'separator', text: ctx.text(String(msg.divider)) }));
      lastFrom = null;
      continue;
    }
    const mine = msg.from === 'me';
    const text = ctx.text(msg.text);
    const delay = typeof msg.delay === 'number' ? msg.delay : mine ? 500 : Math.min(600 + text.length * 45, 2200);

    if (msg.hesitate && !ctx.instant) {
      const dots = el('div', { class: `m-row hesitate${mine ? ' mine' : ''}` },
        el('span', { class: 'm-bubble', role: 'img', 'aria-label': '망설이는 중' }, el('span', { class: 'hesitate-dots', 'aria-hidden': 'true', text: '...' })));
      list.append(dots);
      ctx.scroll();
      await ctx.wait(HESITATE_MS);
      dots.remove();
      await ctx.wait(400);
    }

    if (!ctx.instant) {
      if (mine) {
        await ctx.wait(delay);
      } else {
        const typing = el('div', { class: 'm-row typing' }, el('span', { class: 'm-bubble' }, '입력 중', el('span', { class: 'dots', 'aria-hidden': 'true' })));
        list.append(typing);
        ctx.scroll();
        await ctx.wait(delay);
        typing.remove();
      }
    }

    // 상대가 말하면 내 메시지들은 '읽음' 처리 → 1 사라짐
    if (!mine) for (const n of list.querySelectorAll('.unread')) n.remove();

    const who = mine ? null : ctx.character(msg.from);
    const continued = lastFrom === msg.from; // 같은 사람이 연달아 보내면 이름 생략
    lastFrom = msg.from;

    const bubble = el('span', { class: 'm-bubble', text: block.typing ? '' : text });
    const popping = block.typing && !ctx.instant && !ctx.reduceMotion;
    list.append(
      el('div', { class: `m-row${mine ? ' mine' : ''}${continued ? ' cont' : ''}${popping ? ' pop' : ''}`, vars: who ? { '--c': who.color } : undefined },
        !mine && !continued ? avatar(who) : null,
        el('div', { class: 'm-col' },
          !mine && !continued ? el('span', { class: 'm-name', text: who.messengerName }) : null,
          el('div', { class: 'm-line' },
            bubble,
            el('span', { class: 'm-meta' },
              mine ? el('span', { class: 'unread', 'aria-label': '안 읽음', text: '1' }) : null,
              msg.time ? el('span', { class: 'm-time', text: msg.time }) : null,
            ),
          ),
        ),
      ),
    );
    ctx.scroll();
    if (block.typing) {
      const sound = block.sfx ? ctx.sound?.() : null;
      await typeText(bubble, text, ctx, { onChar: sound ? () => sound.tick() : null, speed: 42 });
    }
  }
}
