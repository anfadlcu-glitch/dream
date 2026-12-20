// 장면 전환 '타이틀'(영화 타이틀 카드)과 '웹툰칸'(새 칸이 밀려 들어오는 해설 상자).
// 진행은 막지 않고 잠깐 화면을 덮었다가 사라져요. 지나간 뒤에는 글 사이에 작은 기록이 남아요.
import { el } from '../dom.js';

/** 연출 안쪽 그림 (리더 덮개 · 편집기 미리보기 공통) */
export function cutCardParts(block, ctx) {
  const text = ctx.text(block.text ?? '');
  if (block.style === 'title') {
    return [
      el('i', { class: 'cc-bar top' }), el('i', { class: 'cc-bar bottom' }),
      el('div', { class: 'cc-title-box' },
        block.kicker ? el('p', { class: 'cc-kicker', text: ctx.text(block.kicker) }) : null,
        el('p', { class: 'cc-big', text }),
        el('i', { class: 'cc-rule' }),
        block.sub ? el('p', { class: 'cc-sub', text: ctx.text(block.sub) }) : null),
    ];
  }
  const scene = ['day', 'dusk', 'rain'].includes(block.scene) ? block.scene : 'night';
  return [
    el('i', { class: 'cc-prev' }),
    el('div', { class: `cc-panel cc-${scene}` },
      el('i', { class: 'cc-sky' }), el('i', { class: 'cc-orb' }), el('i', { class: 'cc-hills' }),
      scene === 'rain' ? el('i', { class: 'cc-rain' }) : null,
      el('p', { class: 'cc-caption', text })),
  ];
}

/** 글 사이 기록 */
export function cutCardRecord(block, ctx) {
  const text = ctx.text(block.text ?? '');
  if (block.style === 'title') {
    return el('p', { class: 'cc-record cc-record-title' },
      block.kicker ? el('small', { text: ctx.text(block.kicker) }) : null,
      el('b', { text }),
      block.sub ? el('small', { text: ctx.text(block.sub) }) : null);
  }
  return el('p', { class: 'cc-record cc-record-panel', text });
}

/** 편집기 미리보기: 상자 안에서 다시 재생 */
export function cutCardStage(block, ctx) {
  return el('div', { class: `cc-stage cc-is-${block.style}`, 'aria-hidden': 'true' }, ...cutCardParts(block, ctx));
}
