/**
 * 작품 한 줄 (목록용, 컴팩트)
 *
 *  ┌──────┐ 제목 (15px, 한 줄)
 *  │ 56×76│ 소개 두 줄 (13px)
 *  └──────┘ 드림 · #원작 · 로맨스 · 인터랙티브 · 2,400자 · 약 4분 (11.5px)
 *  [눈] 1.2만  [♡] 12  [↪] 3  [북마크] 5
 *
 * 작가 글(제목·소개·태그)은 전부 textContent로만 넣어요 (HTML로 해석 안 됨).
 */
import { el } from '../reader/dom.js';
import { CATEGORIES, FORMATS, COVER_SOURCES } from './catalog.js';
import { compactCount, formatStats, textStats } from '../engine/summary.js';
import * as api from './api.js';
import { markCover, rememberCard, workHref } from './transition.js';

/** 표지 없을 때: 제목 첫 글자 (분류마다 다른 어두운 면) */
function placeholder(w, note) {
  return el('div', { class: `row-thumb empty cat-${w.category}`, 'aria-hidden': 'true' },
    el('span', { class: 'thumb-letter', text: Array.from(w.title ?? '?')[0] ?? '?' }),
    note ? el('span', { class: 'thumb-note', text: note }) : null,
  );
}

export function workThumb(w, { hideAi = false } = {}) {
  const src = api.coverUrl(w.cover_path);
  if (!src) return placeholder(w);
  if (hideAi && w.cover_source === 'ai') return placeholder(w, 'AI 표지 숨김');
  const img = el('img', { class: 'row-thumb', src, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
  img.addEventListener('error', () => img.replaceWith(placeholder(w)), { once: true });
  return img;
}

/** 장르·태그·분량 한 줄 */
export function tagLine(w) {
  return [
    CATEGORIES[w.category],
    w.fandom ? `#${w.fandom}` : null,
    ...(w.genres ?? []).slice(0, 2),
    FORMATS[w.format],
    w.chars ? formatStats(textStats(w.chars)) : null,
  ].filter(Boolean).join(' · ');
}

const REACTION_LABEL = { likes: '좋아요', reposts: '리포스트', bookmarks: '북마크' };

/**
 * 메타 바: 조회수 · 좋아요 · 댓글 · 리포스트 · 북마크 (누르면 바로 바뀌고, 실패하면 되돌림)
 * @param w 작품
 * @param mine 내가 누른 것 { likes: Set, reposts: Set, bookmarks: Set }
 * @param onNeedLogin 로그인 안 한 사람이 눌렀을 때
 */
export function metaBar(w, mine, onNeedLogin) {
  const toggle = (kind) => {
    const on = mine?.[kind]?.has(w.id) ?? false;
    const count = el('span', { class: 'meta-num', text: compactCount(w[kind]) });
    const button = el('button', {
      class: `meta-btn meta-${kind}`, type: 'button', 'aria-pressed': String(on),
      'aria-label': `${REACTION_LABEL[kind]} ${w[kind] ?? 0}`,
    }, el('span', { class: `meta-icon icon-${kind}`, 'aria-hidden': 'true' }), count);
    button.addEventListener('click', async () => {
      if (!mine) return onNeedLogin(REACTION_LABEL[kind]);
      const next = button.getAttribute('aria-pressed') !== 'true';
      const set = () => {
        button.setAttribute('aria-pressed', String(next));
        w[kind] = Math.max(0, Number(w[kind] ?? 0) + (next ? 1 : -1));
        count.textContent = compactCount(w[kind]);
        button.setAttribute('aria-label', `${REACTION_LABEL[kind]} ${w[kind]}`);
        if (next) mine[kind].add(w.id); else mine[kind].delete(w.id);
      };
      set();
      button.disabled = true;
      try {
        await api.setReaction(kind, w.id, next);
      } catch (e) {
        // 실패하면 원래대로
        const back = !next;
        button.setAttribute('aria-pressed', String(back));
        w[kind] = Math.max(0, Number(w[kind] ?? 0) + (back ? 1 : -1));
        count.textContent = compactCount(w[kind]);
        if (back) mine[kind].add(w.id); else mine[kind].delete(w.id);
        onNeedLogin(null, e.message);
      } finally {
        button.disabled = false;
      }
    });
    return button;
  };
  return el('div', { class: 'meta-bar' },
    el('span', { class: 'meta-views', 'aria-label': `조회 ${w.plays ?? 0}` },
      el('span', { class: 'meta-icon icon-views', 'aria-hidden': 'true' }), compactCount(w.plays)),
    toggle('likes'),
    w.comments_off ? null : el('a', { class: 'meta-btn meta-comments', href: `${workHref(w.id)}#comments`, 'aria-label': `댓글 ${w.comments ?? 0}` },
      el('span', { class: 'meta-icon icon-comments', 'aria-hidden': 'true' }), el('span', { class: 'meta-num', text: compactCount(w.comments) })),
    toggle('reposts'),
    toggle('bookmarks'),
  );
}

/**
 * @param w 작품 (work_list 한 줄)
 * @param opts { mine, onNeedLogin, hideAi, rank }
 */
export function workRow(w, { mine = null, onNeedLogin = () => {}, hideAi = false, rank = null } = {}) {
  const aiNote = w.cover_source === 'ai' && w.cover_path && !hideAi ? `표지 ${COVER_SOURCES.ai}` : null;
  const thumb = workThumb(w, { hideAi });
  const link = el('a', { class: 'row-link', href: workHref(w.id) });
  // 누르면 이 썸네일이 상세 화면 표지로 커지며 이어짐
  link.addEventListener('click', () => {
    markCover(link.querySelector('.row-thumb'));
    rememberCard(hideAi && w.cover_source === 'ai' ? { ...w, cover_path: null } : w);
  });
  link.append(...[
      rank ? el('span', { class: 'row-rank', text: String(rank) }) : null,
      thumb,
      el('div', { class: 'row-body' },
        el('h3', { class: 'row-title', text: w.title }),
        w.summary ? el('p', { class: 'row-summary', text: w.summary }) : null,
        el('p', { class: 'row-tags' },
          el('span', { class: 'row-author', text: w.author?.nickname ?? '알 수 없음' }),
          ` · ${tagLine(w)}`,
          aiNote ? ` · ${aiNote}` : '',
        ),
        w.warnings?.length ? el('p', { class: 'row-warn', text: `지뢰 ${w.warnings.join(', ')}` }) : null,
      ),
  ].filter(Boolean)); // append는 null을 "null" 글자로 넣어서 빼 줌
  return el('li', { class: 'work-row' }, link, metaBar(w, mine, onNeedLogin));
}

export function rowSkeletons(n = 5) {
  return Array.from({ length: n }, () => el('li', { class: 'work-row skeleton', 'aria-hidden': 'true' },
    el('div', { class: 'row-link' },
      el('div', { class: 'row-thumb empty' }),
      el('div', { class: 'row-body' }, el('i', { class: 'bar mid' }), el('i', { class: 'bar' }), el('i', { class: 'bar short' }))),
  ));
}
