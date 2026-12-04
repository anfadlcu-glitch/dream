// 엔딩 카드: 엔딩 제목·설명 + 도감 기록 + 다음 행동 버튼
import { el } from '../dom.js';

const KIND_LABELS = { true: 'TRUE END', happy: 'HAPPY END', normal: 'NORMAL END', bad: 'BAD END' };

/** 엔딩 달성률 (서버에 올라간 작품만). 숫자는 늦게 도착하니 자리만 먼저 만들어 둠 */
function rateLine(ctx, endingId, isNew) {
  if (!ctx.endingRate) return null;
  const line = el('p', { class: 'e-rate', 'aria-live': 'polite' });
  Promise.resolve(ctx.endingRate(endingId, isNew))
    .then((text) => { if (text) line.textContent = text; else line.remove(); })
    .catch(() => line.remove());
  return line;
}

export function drawEnding(block, ctx) {
  const ending = ctx.story.endings[block.endingId] ?? { title: '엔딩' };
  const order = Object.keys(ctx.story.endings).indexOf(block.endingId) + 1;
  const isNew = ctx.onEnding(block.endingId);

  ctx.append(
    el('section', { class: `b-ending kind-${ending.kind ?? 'normal'}` },
      el('p', { class: 'e-label', text: `${KIND_LABELS[ending.kind] ?? 'ENDING'}${order > 0 ? ` · ${order}` : ''}` }),
      el('h2', { class: 'e-title', text: ctx.text(ending.title) }),
      ending.description ? el('p', { class: 'e-desc', text: ctx.text(ending.description) }) : null,
      isNew ? el('p', { class: 'e-new', text: '✦ 엔딩 도감에 새로 등록되었어요' }) : null,
      rateLine(ctx, block.endingId, isNew),
      el('div', { class: 'e-actions' },
        el('button', { class: 'btn primary', type: 'button', text: '엔딩 도감 보기', onclick: ctx.actions.collection }),
        el('button', { class: 'btn', type: 'button', text: '처음부터 다시 하기', onclick: ctx.actions.restart }),
        el('button', { class: 'btn ghost', type: 'button', text: '타이틀로', onclick: ctx.actions.title }),
      ),
    ),
  );
}
