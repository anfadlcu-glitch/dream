/**
 * 노래 재생 화면 (실제 소리는 없음): 제목·가수, 재생 막대, 가사 몇 줄
 * { type: 'music', title, artist?, lines: ['가사 한 줄', ...] }
 */
import { el } from '../dom.js';

export function drawMusic(block, ctx) {
  const lines = (Array.isArray(block.lines) ? block.lines : []).filter((l) => String(l ?? '').trim());
  ctx.append(el('section', { class: `b-music${ctx.instant || ctx.reduceMotion ? '' : ' enter playing'}`, 'aria-label': '노래' },
    el('div', { class: 'mu-top' },
      el('span', { class: 'mu-disc', 'aria-hidden': 'true', text: '♪' }),
      el('div', {},
        el('strong', { class: 'mu-title', text: ctx.text(block.title || '제목 없는 노래') }),
        block.artist ? el('small', { class: 'mu-artist', text: ctx.text(block.artist) }) : null,
      ),
    ),
    el('span', { class: 'mu-bar', 'aria-hidden': 'true' }, el('span', { class: 'mu-fill' })),
    lines.length ? el('div', { class: 'mu-lyrics' }, lines.map((l) => el('p', { text: ctx.text(l) }))) : null,
  ));
}
