// 엔딩 카드: 엔딩 제목·설명 + 도감 기록 + 다음 행동 버튼
import { el } from '../dom.js';

// 대문자 영어 대신 한국어 (독자가 바로 읽게)
const KIND_LABELS = { true: '트루 엔딩', happy: '해피 엔딩', normal: '엔딩', bad: '배드 엔딩' };

/** 엔딩 달성률 (서버에 올라간 작품만). 숫자는 늦게 도착하니 자리만 먼저 만들어 둠 */
function rateLine(ctx, endingId, isNew) {
  if (!ctx.endingRate) return { line: null, rate: Promise.resolve(null) };
  const line = el('p', { class: 'e-rate', 'aria-live': 'polite' });
  const rate = Promise.resolve(ctx.endingRate(endingId, isNew)).catch(() => null);
  rate.then((text) => { if (text) line.textContent = text; else line.remove(); });
  return { line, rate };
}

export function drawEnding(block, ctx) {
  const ending = ctx.story.endings[block.endingId] ?? { title: '엔딩' };
  const order = Object.keys(ctx.story.endings).indexOf(block.endingId) + 1;
  const isNew = ctx.onEnding(block.endingId);
  const total = Object.keys(ctx.story.endings).length;
  const seen = ctx.seenCount ? ctx.seenCount() : null;
  const left = seen === null ? 0 : Math.max(0, total - seen);
  const { line, rate } = rateLine(ctx, block.endingId, isNew);
  // 엔딩 카드 이미지·여운 키워드·응원 쪽지 등 (지난 기록을 다시 그릴 때는 생략)
  const extras = !ctx.instant && ctx.endingExtras
    ? ctx.endingExtras({ endingId: block.endingId, ending, order, title: ctx.text(ending.title), rate, lastChoice: ctx.lastChoice?.() ?? null })
    : [];

  ctx.append(
    el('section', { class: `b-ending kind-${ending.kind ?? 'normal'}` },
      el('p', { class: 'e-label', text: `${KIND_LABELS[ending.kind] ?? '엔딩'}${order > 0 ? ` ${order}` : ''}${total > 1 ? ` · 전체 ${total}개` : ''}` }),
      el('h2', { class: 'e-title', text: ctx.text(ending.title) }),
      ending.description ? el('p', { class: 'e-desc', text: ctx.text(ending.description) }) : null,
      isNew ? el('p', { class: 'e-new', text: '엔딩 도감에 새로 등록되었어요' }) : null,
      line,
      // 아직 못 본 엔딩이 남았으면 '다른 엔딩 찾기'가 가장 큰 단추, 다 모았으면 도감
      el('div', { class: 'e-actions' },
        left > 0
          ? el('button', { class: 'btn primary', type: 'button', text: `다른 엔딩 찾기 (${left}개 남음)`, onclick: ctx.actions.restart })
          : el('button', { class: 'btn primary', type: 'button', text: '엔딩 도감 보기', onclick: ctx.actions.collection }),
        left > 0
          ? el('button', { class: 'btn', type: 'button', text: '엔딩 도감 보기', onclick: ctx.actions.collection })
          : el('button', { class: 'btn', type: 'button', text: '처음부터 다시 하기', onclick: ctx.actions.restart }),
        el('button', { class: 'btn ghost', type: 'button', text: '타이틀로', onclick: ctx.actions.title }),
      ),
      ...extras,
    ),
  );
}
