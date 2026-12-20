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
import * as api from './api.js?v=st1';
import { markCover, rememberCard, workHref } from './transition.js';
import { statusBadge, workStatus } from './work-status.js?v=st1';

/** 작품마다 늘 같은 표지 색 (분류마다 두 가지 중 하나) */
export function coverTone(w) {
  let n = 0;
  for (const ch of String(w.id ?? w.title ?? '')) n = (n + ch.charCodeAt(0)) % 997;
  return n % 2 + 1;
}

/**
 * 표지 없을 때: 분류 색의 '책 표지'. 작은 목록에서는 첫 글자, 큰 자리(서가·상세)에서는 제목이 보여요 (CSS가 고름)
 * @param {string} [className] row-thumb / shelf-cover / detail-cover
 */
export function coverArt(w, note, className = 'row-thumb') {
  const cat = ['dream', 'fanfic', 'original'].includes(w.category) ? w.category : 'original';
  return el('div', { class: `${className} empty cover-art cat-${cat} tone-${coverTone(w)}`, 'aria-hidden': 'true' },
    el('span', { class: 'thumb-letter', text: Array.from(w.title ?? '?')[0] ?? '?' }),
    el('span', { class: 'cover-title', text: w.title ?? '' }),
    el('span', { class: 'cover-cat', text: CATEGORIES[cat] }),
    note ? el('span', { class: 'thumb-note', text: note }) : null,
  );
}
const placeholder = (w, note) => coverArt(w, note);

export function workThumb(w, { hideAi = false } = {}) {
  const src = api.coverUrl(w.cover_path);
  if (!src) return placeholder(w);
  if (hideAi && w.cover_source === 'ai') return placeholder(w, 'AI 표지 숨김');
  const img = el('img', { class: 'row-thumb', src, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
  img.addEventListener('error', () => img.replaceWith(placeholder(w)), { once: true });
  return img;
}

/** 작품의 대략적인 분량. 글자 수 데이터가 없으면 시간을 꾸며 넣지 않아요. */
export function readingTime(w) {
  const { minutes } = textStats(w.chars);
  return minutes ? `약 ${minutes}분` : null;
}

/** 모바일 카드의 짧은 장르 두 개. 둘 다 없으면 분류만 적어요. */
export function workGenres(w) {
  const values = Array.isArray(w.genres) ? w.genres.filter((value) => typeof value === 'string').map((value) => value.trim()).filter(Boolean) : [];
  const genres = [...new Set(values)].slice(0, 2);
  return genres.length ? genres : CATEGORIES[w.category] ? [CATEGORIES[w.category]] : [];
}

export function shortInfo(w) {
  return [...workGenres(w), readingTime(w)].filter(Boolean).join(' · ');
}

export function readingInfo(w, className = 'row-reading-info') {
  const genres = workGenres(w);
  const time = readingTime(w);
  if (!genres.length && !time) return null;
  return el('p', { class: className },
    genres.flatMap((genre, index) => [index ? ' ' : null, el('span', { class: 'reading-genre', text: genre })]),
    time ? ' ' : null,
    time ? el('span', { class: 'reading-estimate', title: '글자 수 기준의 예상 시간. 선택에 따라 달라져요.', text: time }) : null);
}

/** 카드에서는 소개 한 줄을 먼저 쓰고, 소개가 없으면 공개 첫 문장만 써요. */
export function workTeaser(w) {
  return String(w.summary ?? '').trim() || String(w.hook ?? '').trim().split(/\r?\n/, 1)[0];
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
const UP_DAYS = 3;
/** 연재 묶음이면 "7화 · UP" (연재중·완결은 제목 옆 딱지가 알려 줘요) */
export function seriesLine(w) {
  if (!w.series_total) return null;
  const latest = Date.parse(w.latest_at ?? '');
  const up = !w.series_done && Number.isFinite(latest) && Date.now() - latest < UP_DAYS * 86400000;
  return el('p', { class: 'row-series' },
    el('span', { class: 'row-series-count', text: `${w.series_total}화` }),
    up ? el('span', { class: 'row-up', text: 'UP' }) : null);
}

export function workRow(w, { mine = null, onNeedLogin = () => {}, hideAi = false, rank = null } = {}) {
  const aiNote = w.cover_source === 'ai' && w.cover_path && !hideAi ? `표지 ${COVER_SOURCES.ai}` : null;
  const thumb = workThumb(w, { hideAi });
  const link = el('a', { class: 'row-link', href: workHref(w.id) });
  // 누르면 이 썸네일이 상세 화면 표지로 커지며 이어짐
  link.addEventListener('click', () => {
    markCover(link.querySelector('.row-thumb'));
    rememberCard(hideAi && w.cover_source === 'ai' ? { ...w, cover_path: null } : w);
  });
  const teaser = workTeaser(w);
  const secondary = [
    w.author?.nickname ?? w.author_nickname,
    w.genres?.[0] ? CATEGORIES[w.category] : null,
    w.fandom ? `#${w.fandom}` : null,
    w.format === 'general' ? FORMATS.general : null,
    aiNote,
  ].filter(Boolean).join(' · ');
  link.append(...[
      rank ? el('span', { class: 'row-rank', text: String(rank) }) : null,
      thumb,
      el('div', { class: 'row-body' },
        el('div', { class: 'row-title-line' }, el('h3', { class: 'row-title', text: w.title }), statusBadge(workStatus(w))),
        seriesLine(w),
        readingInfo(w),
        teaser ? el('p', { class: 'row-summary', text: teaser }) : null,
        secondary ? el('p', { class: 'row-tags', title: tagLine(w), text: secondary }) : null,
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
