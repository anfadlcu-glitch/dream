// 엔딩 카드: 엔딩 제목·설명 + 도감 기록 + 다음 행동 버튼
import { el } from '../dom.js';
import { afterwordText } from '../../engine/afterword.js?v=1';
import { restoreReplayCheckpoint } from '../../engine/replay.js?v=stg20';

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

/** 따로 올린 연재 회차의 엔딩: 다음 화 · 이전 화 · 목록 */
function episodeLinks(ctx) {
  const near = !ctx.instant ? ctx.actions.linkedEpisode?.() : null;
  if (!near) return null;
  return el('div', { class: 'e-episode' },
    near.next ? el('p', { class: 'episode-next-title', text: `다음 화 · ${near.next.label}` }) : null,
    el('div', { class: 'episode-finish-actions episode-nav' },
      near.prev ? el('a', { class: 'btn ghost ep-nav-prev', href: near.prev.href, text: `‹ ${near.prev.no}화` }) : el('span', { class: 'ep-nav-gap' }),
      near.list ? el('a', { class: 'btn ghost', href: near.list, text: '목록' }) : null,
      near.next ? el('a', { class: 'btn primary ep-nav-next', href: near.next.href, text: '다음 화 ›' }) : el('span', { class: 'ep-nav-gap' })));
}

/** 「작가의 말」 글 부분 */
export function afterwordNote(story, text) {
  const note = afterwordText(story);
  if (!note) return null;
  const author = String(story.meta.author ?? '').trim();
  return el('section', { class: 'b-afterword', 'aria-label': '작가의 말' },
    el('h2', { class: 'aw-title', text: '작가의 말' }),
    el('p', { class: 'aw-text', text: text(note) }),
    author ? el('p', { class: 'aw-author', text: author }) : null);
}

/** 엔딩 카드 대신 작가의 말. 어떤 엔딩을 봤는지는 도감에 조용히 기록해 둬요 */
export function drawAfterword(ctx, endingId = '') {
  const note = afterwordNote(ctx.story, ctx.text);
  if (!note) return false;
  if (endingId && !ctx.instant) ctx.onEnding(endingId);
  const ending = ctx.story.endings[endingId];
  const extras = !ctx.instant && ctx.endingExtras
    ? ctx.endingExtras({ endingId, ending: ending ?? { title: '' }, order: 0, title: '', rate: Promise.resolve(null), lastChoice: null, afterword: true })
    : [];
  note.append(...[
    episodeLinks(ctx),
    el('div', { class: 'e-actions' },
      el('button', { class: 'btn', type: 'button', text: '처음부터 다시 읽기', onclick: ctx.actions.restart }),
      el('button', { class: 'btn ghost', type: 'button', text: '타이틀로', onclick: ctx.actions.title })),
    ...extras].filter(Boolean));
  ctx.append(note);
  return true;
}

export function drawEnding(block, ctx) {
  if (drawAfterword(ctx, block.endingId)) return;
  const ending = ctx.story.endings[block.endingId] ?? { title: '엔딩' };
  const order = Object.keys(ctx.story.endings).indexOf(block.endingId) + 1;
  const isNew = !ctx.instant && ctx.onEnding(block.endingId);
  const total = Object.keys(ctx.story.endings).length;
  const fromCount = ctx.seenCount?.();
  const seen = Number.isFinite(fromCount) ? Math.min(total, Math.max(0, Math.floor(fromCount))) : null;
  const checkpoint = typeof ctx.actions.replay === 'function' && restoreReplayCheckpoint(ctx.story, ctx.replayCheckpoint)
    ? ctx.replayCheckpoint
    : null;
  const { line, rate } = rateLine(ctx.instant ? {} : ctx, block.endingId, isNew);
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
      seen !== null && total > 0 ? el('p', { class: 'e-rate e-collection-count', text: `엔딩 도감 ${seen}/${total} · ${total - seen}개 남음` }) : null,
      line,
      episodeLinks(ctx),
      el('div', { class: 'e-actions' },
        checkpoint ? el('button', { class: 'btn primary e-replay', type: 'button', text: '마지막 갈림길로', onclick: () => ctx.actions.replay(checkpoint) }) : null,
        el('button', { class: checkpoint ? 'btn' : 'btn primary', type: 'button', text: '엔딩 도감 보기', onclick: ctx.actions.collection }),
        el('button', { class: 'btn', type: 'button', text: '처음부터 다시 하기', onclick: ctx.actions.restart }),
        el('button', { class: 'btn ghost', type: 'button', text: '타이틀로', onclick: ctx.actions.title }),
      ),
      ...extras,
    ),
  );
}
