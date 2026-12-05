/**
 * 전화: 수신 화면 → [받기] (→ 통화 자막이 한 줄씩) / [거절]
 * { type: 'call', from: 'haru', lines: [{ from: 'haru'|'me', text }], decline?: { effects, goto } }
 * 엔진에서는 선택지처럼 다뤄요: 0번 = 받기, 1번 = 거절 (decline이 있을 때만)
 * 내 대사는 오른쪽, 상대 대사는 왼쪽 말풍선
 * typing: true → 말풍선이 톡 떠오르며 한 글자씩 / sfx: true → 인물마다 다른 목소리로 "알랄랄라"
 */
import { el, avatar, typeText } from '../dom.js';
import { voicePitch } from '../sfx.js';
import { visibleOptions } from '../../engine/player.js';

export function drawCall(block, ctx) {
  const caller = ctx.character(block.from);
  const lines = el('div', { class: 'call-lines' });
  const status = el('p', { class: 'call-status', text: '전화가 왔어요' });
  const actions = el('div', { class: 'call-actions' });
  const card = el('section', { class: 'b-call ringing', 'aria-label': `${caller.name}의 전화`, vars: { '--c': caller.color } },
    el('div', { class: 'call-top' },
      el('div', { class: 'call-avatar' }, avatar(caller)),
      el('strong', { class: 'call-name', text: caller.name }),
      status,
    ),
    lines,
    actions,
  );

  const showLine = async (line, live = false) => {
    const mine = line.from === 'me';
    const id = line.from || block.from;
    const speaker = ctx.character(id);
    const typing = live && block.typing;
    const words = el('span', { class: 'call-words', text: typing ? '' : ctx.text(line.text ?? '') });
    lines.append(el('p', { class: `call-line${mine ? ' mine' : ''}${typing && !ctx.reduceMotion ? ' pop' : ''}`, vars: { '--c': speaker.color } },
      el('span', { class: 'call-speaker', text: speaker.name }),
      words,
    ));
    if (!typing) return;
    ctx.scroll();
    const sound = block.sfx ? ctx.sound?.() : null;
    const pitch = voicePitch(id);
    let n = 0;
    // 두 글자에 한 번 '음절' 소리 → 알 랄 랄 라
    await typeText(words, ctx.text(line.text ?? ''), ctx, { speed: 55, onChar: sound ? (ch) => (n++ % 2 === 0) && sound.babble(ch, pitch) : null });
  };
  const allLines = Array.isArray(block.lines) ? block.lines.filter((l) => l && l.text) : [];

  // 불러오기로 다시 그릴 때: 결과만
  if (ctx.chosen !== undefined) {
    card.classList.remove('ringing');
    if (ctx.chosen === 1) {
      card.classList.add('declined');
      status.textContent = '거절한 전화';
    } else {
      card.classList.add('ended');
      status.textContent = '통화 종료';
      allLines.forEach((l) => showLine(l));
    }
    ctx.append(card);
    return 1;
  }

  const options = visibleOptions(block, ctx.vars);
  const accept = el('button', { class: 'call-btn accept', type: 'button', 'aria-label': '전화 받기' }, el('span', { 'aria-hidden': 'true', text: '📞' }), '받기');
  const decline = options.some((o) => o.index === 1)
    ? el('button', { class: 'call-btn decline', type: 'button', 'aria-label': '전화 거절' }, el('span', { 'aria-hidden': 'true', text: '✕' }), '거절')
    : null;
  actions.append(...[decline, accept].filter(Boolean));

  accept.addEventListener('click', () => {
    actions.remove();
    card.classList.remove('ringing');
    card.classList.add('connected');
    status.textContent = '통화 중';
    ctx.animate(async () => {
      for (const line of allLines) {
        await ctx.wait(block.typing ? 450 : Math.min(500 + String(line.text).length * 40, 1800));
        await showLine(line, true);
        ctx.scroll();
      }
      await ctx.wait(400);
      card.classList.replace('connected', 'ended');
      status.textContent = '통화 종료';
    }).then(() => ctx.onChoose(0));
  });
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
