/**
 * 음성 메시지: ▶ 재생을 누르면 파형이 움직이고 받아쓰기 글이 나와요 (실제 소리는 없음)
 * { type: 'voice', from, length?: '0:12', text }
 */
import { el, avatar } from '../dom.js';
import { paper3dOk, frameOf, clipOf, play3d } from '../gl/paper3d.js?v=fxs2';
import { voiceBars } from '../gl/props3d-b.js?v=ppr1';

export function drawVoice(block, ctx) {
  const who = ctx.character(block.from);
  const mine = block.from === 'me';
  const bars = el('span', { class: 'vc-wave', 'aria-hidden': 'true' },
    Array.from({ length: 22 }, (_, i) => el('span', { vars: { '--h': `${30 + ((i * 37) % 70)}%` } })));
  const transcript = el('p', { class: 'vc-text', text: ctx.text(block.text ?? '') });
  const play = el('button', { class: 'vc-play', type: 'button', 'aria-label': '음성 메시지 재생', text: '▶' });
  const bubble = el('div', { class: 'vc-bubble' }, play, bars, el('small', { class: 'vc-len', text: block.length || '0:10' }));
  const box = el('div', { class: `b-voice${mine ? ' mine' : ''}`, vars: { '--c': who.color } },
    mine ? null : avatar(who),
    el('div', { class: 'vc-main' }, el('span', { class: 'd-name', text: who.name }), bubble, transcript),
  );
  if (ctx.instant) {
    play.disabled = true;
    box.classList.add('played');
  } else {
    transcript.hidden = true;
    play.addEventListener('click', () => {
      play.disabled = true;
      box.classList.add('playing');
      // 3D 막대 (못 쓰면 원래 CSS 막대)
      let gl = null;
      if (paper3dOk(ctx)) {
        bars.classList.add('vc-3d');
        gl = play3d(voiceBars({ wave: bars, bars: [...bars.children], state: { at: performance.now(), ms: 1600 } }),
          frameOf(bars, { l: 12, r: 12, t: 18, b: 18 }, clipOf(ctx)), () => bars.classList.remove('vc-3d'));
        if (!gl) bars.classList.remove('vc-3d');
      }
      const done = () => {
        gl?.remove();
        box.classList.remove('playing');
        box.classList.add('played');
        transcript.hidden = false;
        ctx.scroll();
      };
      if (ctx.reduceMotion) done();
      else setTimeout(done, 1600);
    });
  }
  ctx.append(box);
}
