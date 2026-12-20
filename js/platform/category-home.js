import { el } from '../reader/dom.js';
import { coverUrl } from './api.js?v=st1';
import { workGenres, readingTime } from './work-row.js?v=st1';
import { workHref } from './transition.js';

export const ORIGINAL_SHELVES = /** @type {const} */ ([
  ['', '전체'], ['공포', '공포'], ['추리·미스터리', '추리'], ['로맨스', '로맨스'], ['판타지', '판타지'],
]);

export function originalShelf(value) {
  return ORIGINAL_SHELVES.some(([id]) => id === value) ? value : '';
}

const paths = {
  back: 'm10 6-6 6 6 6m-6-6h16',
  door: 'M2 22h3V2h14v20h3M8 22V4l8 3v16l-8-2m6-7h.1',
  search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-2 4 6 6',
  memo: 'M5 3h14v13l-5 5H5zm9 18v-5h5M8 8h8M8 12h7',
  dial: 'M3 3h18v18H3zM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm-4-2v2l2 1',
  stars: 'M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5zM19 3v4m-2-2h4',
  book: 'M3 5h6l3 2 3-2h6v14h-6l-3 2-3-2H3zm9 2v14',
};
function glyph(label) {
  const ns = 'http://www.w3.org/2000/svg';
  const icon = document.createElementNS(ns, 'svg');
  for (const [key, value] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.25',
    'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' })) icon.setAttribute(key, value);
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', paths[label]);
  icon.append(path);
  return icon;
}

export function categoryHeader(fan, home, switchHref, navigate) {
  const other = fan ? 'original' : 'fanfic';
  return el('header', { class: 'category-header', hidden: true },
    el('a', { class: 'category-back', href: home, 'aria-label': '첫 홈으로', onclick: (e) => navigate(e, 'home') }, glyph('back')),
    el('h1', { tabindex: '-1', text: fan ? '2차 창작' : '1차 창작' }),
    el('a', { class: 'category-switch', href: switchHref, text: fan ? '1차로 전환' : '2차로 전환', onclick: (e) => navigate(e, other) }));
}

export function categoryIntro(fan, chips, q, onSearch) {
  const placeholder = fan ? '원작명, 작품명, 키워드로 검색' : '작품명, 작가명, 키워드로 검색';
  const input = el('input', { type: 'search', value: q, placeholder, 'aria-label': placeholder,
    enterkeyhint: 'search', maxlength: 30, autocomplete: 'off' });
  return el('div', { class: 'category-intro' },
    el('section', { class: 'category-door' },
      el('p', { class: 'category-eyebrow' }, el('span', { text: fan ? '02' : '01' }),
        el('i', { 'aria-hidden': 'true' }), fan ? '2차 창작' : '1차 창작'),
      el('h2', { text: fan ? '좋아하는 세계로' : '새로운 세계로' }), glyph('door'), chips),
    el('form', { class: 'category-search', role: 'search', onsubmit: (e) => {
      e.preventDefault();
      input.blur();
      onSearch(input.value);
    } },
    el('button', { type: 'submit', 'aria-label': '작품 검색' }, glyph('search')), input,
    q ? el('button', { type: 'button', 'aria-label': '검색어 지우기', text: '×', onclick: () => onSearch('') }) : null));
}

/** Use an authored cover when available; title artwork is only a catalogue fallback. */
function displayCover(work, hideAi, fan) {
  const seed = [...String(work.id ?? work.title ?? '')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 19);
  const icons = fan ? ['stars', 'book', 'memo'] : ['door', 'memo', 'dial'];
  const fallback = el('span', { class: `category-book tone-${seed % 3}`, 'aria-hidden': 'true' },
    el('span', { class: 'category-book-title', text: work.title }), glyph(icons[Math.floor(seed / 3) % icons.length]));
  const src = hideAi && work.cover_source === 'ai' ? null : coverUrl(work.cover_path);
  if (!src) return fallback;
  return el('img', { src, class: 'category-book category-real-cover', alt: '', loading: 'lazy', decoding: 'async',
    onerror: (e) => e.currentTarget.replaceWith(fallback) });
}

export function showCategoryPicks(slot, rows, { fan, hideAi }) {
  const picks = rows.slice(0, 3);
  slot.hidden = picks.length === 0;
  slot.replaceChildren(...(picks.length ? [
    el('h2', { class: 'category-heading', text: '처음이라면 이 작품부터' }),
    el('ul', { class: 'category-picks' }, picks.map((work) =>
      el('li', {}, el('a', { href: workHref(work.id) },
        displayCover(work, hideAi, fan),
        el('strong', { text: work.title }),
        el('span', { class: 'category-book-meta', text: (() => {
          const labels = workGenres(work);
          return [fan && work.fandom ? work.fandom : null, labels[0], readingTime(work)].filter(Boolean).join(' · ');
        })() }))))),
  ] : []));
}
