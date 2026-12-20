/**
 * 첫 화면: 읽던 작품, 공개 작품, 샘플 순으로 우선 안내. 메뉴: 홈 | 1차 | 2차 | 탐색 (2차: 전체 | 드림 | BL | GL)
 *
 * - 홈/1차/2차: 컴팩트 작품 목록 (새로운 순 / 많이 읽힌 순)
 * - 랭킹: 좋아요 순 / 많이 읽힌 순, 순위 숫자
 * - 탐색: 첫 문장 블라인드 뽑기 + 여운 키워드로 찾기
 *
 * 거르기(지뢰 태그·외모 묘사·형식·장르·AI 표지)는 이 브라우저에 저장돼요.
 * 탭·검색어·원작은 주소에 붙어서(?tab=…&q=…) 그대로 공유할 수 있어요.
 */
import { el } from '../reader/dom.js';
import { openSheet } from '../reader/screens.js';
import { createStorage } from '../engine/storage.js';
import { CATEGORIES, FORMATS, GENRES, TRIGGER_PRESETS, APPEARANCES, AFTERGLOW_KEYWORDS } from './catalog.js';
import { parseTags, searchTerm, normalizeFandom, pageHere } from './validate.js';
import { siteHeader, gnbIcon, inAppNotice } from './header.js?v=import2';
import { workRow, rowSkeletons, tagLine, coverArt, workTeaser, readingInfo, workThumb } from './work-row.js?v=sr3';
import { markCover, rememberCard, workHref } from './transition.js';
import { forgetRecent } from './recent.js';
import { homeEntry, readingHistory, SAMPLE_ENTRY } from './home-entry.js';
import { availableGenres, meaningfulRanking, splitFirstLines, DISCOVERY_PAGE } from './discovery.js';
import { FAN_SHELVES, fanShelfState } from './fan-shelf.js';
import * as api from './api.js?v=sr3';
import { homePortal, portalNav } from './home-portal.js?v=feedback2';
import { ORIGINAL_SHELVES, originalShelf, categoryHeader, categoryIntro, showCategoryPicks } from './category-home.js?v=sr3';

// 예전 주소로 들어오면: index.html?id= → 작품 상세, index.html?story= → 독자 화면
const params = new URLSearchParams(location.search);
if (params.has('id')) location.replace(`work.html${location.search}`);
else if (params.has('story')) location.replace(`read.html${location.search}`);

const app = document.getElementById('app');
const storage = createStorage();
const PAGE_SIZE = 20;

const TABS = [['home', '홈'], ['original', '1차'], ['fanfic', '2차'], ['explore', '탐색']];
const TAB_IDS = [...TABS.map(([id]) => id), 'ranking', 'all', 'library'];

const SAVED_KEYS = ['format', 'genre', 'excludeTags', 'hideAi', 'appearance', 'sort', 'rankBy'];
const saved = storage.get('filters', {}) ?? {};
const filters = {
  format: FORMATS[saved.format] ? saved.format : '',
  genre: GENRES.includes(saved.genre) ? saved.genre : '',
  excludeTags: Array.isArray(saved.excludeTags) ? parseTags(saved.excludeTags.join(',')) : [],
  hideAi: saved.hideAi === true,
  appearance: APPEARANCES[saved.appearance] ? saved.appearance : '',
  sort: saved.sort === 'popular' ? 'popular' : 'new',
  rankBy: saved.rankBy === 'popular' ? 'popular' : 'likes',
  q: searchTerm(params.get('q')),
  fandom: normalizeFandom(params.get('fandom')).slice(0, 50),
};
const requestedTab = params.get('tab');
let tab = requestedTab === 'dream' ? 'fanfic' : TAB_IDS.includes(requestedTab) ? requestedTab : 'home';
let fanShelf = fanShelfState(params);
let categoryGenre = originalShelf(params.get('section'));
let categorySort = params.get('order') === 'new' ? 'new' : 'popular';
if (tab === 'original') filters.fandom = '';
let page = 0;
let mine = null; // 내가 누른 반응 (로그인 안 했으면 null)
const meReady = api.getMe().catch(() => ({ user: null, profile: null }));

/** 지금 탭에 맞는 서버 조건 */
function query() {
  const category = tab === 'original' ? tab : '';
  const sort = tab === 'ranking' ? (filters.rankBy === 'popular' ? 'popular' : 'likes')
    : tab === 'original' || tab === 'fanfic' ? categorySort : filters.sort;
  return { ...filters, category, fandom: tab === 'original' ? '' : filters.fandom,
    categoryGenre: tab === 'original' ? categoryGenre : '', fanShelf: tab === 'fanfic' ? fanShelf : '', sort };
}

function filterCount() {
  return [filters.format, filters.genre, filters.excludeTags.length, filters.hideAi, filters.appearance].filter(Boolean).length;
}

/** 바꾸고 → 저장하고 → 주소 갱신하고 → 다시 그림 */
function update(changes) {
  Object.assign(filters, changes);
  storage.set('filters', Object.fromEntries(SAVED_KEYS.map((k) => [k, filters[k]])));
  syncUrl();
  render();
}

function browseUrl(nextTab = tab, nextShelf = fanShelf, nextGenre = categoryGenre) {
  const url = new URL(location.href);
  const switching = (tab === 'original' && nextTab === 'fanfic') || (tab === 'fanfic' && nextTab === 'original');
  for (const key of ['q', 'fandom']) {
    if (filters[key] && !switching && !(key === 'fandom' && nextTab === 'original')) url.searchParams.set(key, filters[key]);
    else url.searchParams.delete(key);
  }
  if (nextTab === 'home') url.searchParams.delete('tab');
  else url.searchParams.set('tab', nextTab);
  if (nextTab === 'fanfic' && nextShelf !== 'all') url.searchParams.set('section', nextShelf);
  else if (nextTab === 'original' && nextGenre) url.searchParams.set('section', nextGenre);
  else url.searchParams.delete('section');
  if ((nextTab === 'original' || nextTab === 'fanfic') && categorySort === 'new') url.searchParams.set('order', 'new');
  else url.searchParams.delete('order');
  return url;
}

function syncUrl(pushed = false) {
  if (pushed) history.pushState(null, '', browseUrl());
  else history.replaceState(null, '', browseUrl());
}

window.addEventListener('popstate', () => {
  const current = new URLSearchParams(location.search);
  const next = current.get('tab');
  tab = next === 'dream' ? 'fanfic' : TAB_IDS.includes(next) ? next : 'home';
  fanShelf = fanShelfState(current);
  categoryGenre = originalShelf(current.get('section'));
  categorySort = current.get('order') === 'new' ? 'new' : 'popular';
  filters.q = searchTerm(current.get('q'));
  filters.fandom = tab === 'original' ? '' : normalizeFandom(current.get('fandom')).slice(0, 50);
  searchInput.value = filters.q;
  searchRow.hidden = !filters.q;
  searchBtn.setAttribute('aria-expanded', String(!searchRow.hidden));
  render();
});

// ── 알림 (로그인 필요 등) ──
const toastBox = el('div', { class: 'app-toast', role: 'status', 'aria-live': 'polite', hidden: true });
let toastTimer = 0;
function toast(...content) {
  toastBox.replaceChildren(...content);
  toastBox.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastBox.hidden = true; }, 3200);
}
function needLogin(what, message) {
  if (message) return toast(message);
  const next = encodeURIComponent(pageHere(location, ''));
  toast(`${what}는 로그인하면 누를 수 있어요. `, el('a', { href: `account.html?next=${next}`, text: '로그인 →' }));
}

// ── GNB 도구: 검색 · 지뢰 필터 ──
const searchInput = el('input', { type: 'search', value: filters.q, placeholder: '제목·원작 검색', 'aria-label': '제목이나 원작으로 검색', enterkeyhint: 'search', maxlength: 30, autocomplete: 'off' });
const searchRow = el('form', { class: 'search-row', role: 'search', hidden: !filters.q },
  searchInput,
  el('button', { class: 'line-btn', type: 'submit', text: '검색' }),
);
searchRow.addEventListener('submit', (e) => {
  e.preventDefault();
  searchInput.blur(); // 휴대폰 키보드 내리기
  if (tab === 'explore' || tab === 'ranking' || tab === 'library') tab = 'all';
  update({ q: searchTerm(searchInput.value) });
});
const searchBtn = gnbIcon('search', '검색', { 'aria-expanded': String(!searchRow.hidden) });
searchBtn.addEventListener('click', () => {
  searchRow.hidden = !searchRow.hidden;
  searchBtn.setAttribute('aria-expanded', String(!searchRow.hidden));
  if (!searchRow.hidden) searchInput.focus();
});
const filterBadge = el('span', { class: 'gnb-badge', 'aria-hidden': 'true' });
const filterBtn = gnbIcon('filter', '지뢰·거르기 설정', { onclick: () => openFilters() });
filterBtn.append(filterBadge);
function drawFilterBadge() {
  const n = filterCount();
  filterBadge.textContent = n ? String(n) : '';
  filterBadge.hidden = !n;
  filterBtn.setAttribute('aria-label', n ? `지뢰·거르기 설정 (${n}개 적용 중)` : '지뢰·거르기 설정');
}

// ── 거르기 창 (아래에서 올라옴) ──
function segmented(label, options, value, onPick) {
  return el('div', { class: 'seg-field' },
    el('span', { class: 'field-label', text: label }),
    el('div', { class: 'seg-line', role: 'radiogroup', 'aria-label': label },
      options.map(([v, text]) => el('button', {
        type: 'button', role: 'radio', 'aria-checked': String(value === v), text,
        onclick: (e) => {
          for (const b of e.currentTarget.parentElement.children) b.setAttribute('aria-checked', String(b === e.currentTarget));
          onPick(v);
        },
      })),
    ),
  );
}

function openFilters() {
  openSheet('지뢰·거르기', (close) => {
    const presetSet = new Set(filters.excludeTags);
    const custom = el('input', { type: 'text', value: filters.excludeTags.filter((t) => !TRIGGER_PRESETS.includes(t)).join(', '), placeholder: '그 밖의 태그 (쉼표로 구분)', 'aria-label': '그 밖에 안 볼 지뢰 태그' });
    const collectTags = () => parseTags([...presetSet, ...parseTags(custom.value)].join(','));
    custom.addEventListener('change', () => update({ excludeTags: collectTags() }));
    const ai = el('input', { type: 'checkbox', checked: filters.hideAi });
    ai.addEventListener('change', () => update({ hideAi: ai.checked }));
    const genre = el('select', { 'aria-label': '장르' },
      el('option', { value: '', text: '전체 장르' }),
      GENRES.map((g) => el('option', { value: g, text: g })),
    );
    genre.value = filters.genre;
    genre.addEventListener('change', () => update({ genre: genre.value }));
    return [
      el('div', { class: 'filter-sheet' },
        el('span', { class: 'field-label', text: '이 지뢰 태그가 붙은 작품 숨기기' }),
        el('div', { class: 'chip-wrap' },
          TRIGGER_PRESETS.map((t) => el('button', {
            class: 'line-chip', type: 'button', 'aria-pressed': String(presetSet.has(t)), text: t,
            onclick: (e) => {
              if (presetSet.has(t)) presetSet.delete(t); else presetSet.add(t);
              e.currentTarget.setAttribute('aria-pressed', String(presetSet.has(t)));
              update({ excludeTags: collectTags() });
            },
          })),
        ),
        custom,
        segmented('드림주 외모 묘사', [['', '전체'], ['none', '없음 (자유 이입)'], ['described', '있음']], filters.appearance, (v) => update({ appearance: v })),
        segmented('형식', [['', '전체'], ...Object.entries(FORMATS)], filters.format, (v) => update({ format: v })),
        el('label', { class: 'field' }, el('span', { class: 'field-label', text: '장르' }), genre),
        el('label', { class: 'check' }, ai, el('span', { text: 'AI로 만든 표지 이미지 숨기기' })),
        el('button', { class: 'line-btn', type: 'button', text: '거르기 모두 풀기', onclick: () => {
          update({ format: '', genre: '', excludeTags: [], hideAi: false, appearance: '' });
          close();
        } }),
        el('p', { class: 'hint', text: '이 설정은 이 브라우저에만 저장돼요.' }),
      ),
    ];
  });
}

// ── 탭 ──
const tabBar = el('nav', { class: 'tab-bar', 'aria-label': '작품 분류' });
function changeTab(event, id) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button > 0) return;
  event.preventDefault();
  if (tab === id && (id !== 'home' || (!filters.q && !filters.fandom))) return;
  if (id === 'home') {
    filters.q = '';
    filters.fandom = '';
    searchInput.value = '';
    searchRow.hidden = true;
    searchBtn.setAttribute('aria-expanded', 'false');
  }
  if ((tab === 'original' && id === 'fanfic') || (tab === 'fanfic' && id === 'original')) {
    filters.q = '';
    filters.fandom = '';
    searchInput.value = '';
    searchRow.hidden = true;
    searchBtn.setAttribute('aria-expanded', 'false');
  }
  if (id === 'original') filters.fandom = '';
  tab = id;
  fanShelf = 'all';
  categoryGenre = '';
  syncUrl(true);
  render();
  (id === 'original' || id === 'fanfic' ? app.querySelector('.category-header h1')
    : tabBar.hidden ? app.querySelector('.portal-nav [aria-current="page"]') : tabBar.querySelector('[aria-current="page"]'))?.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
}
function drawTabs() {
  tabBar.replaceChildren(...TABS.map(([id, label]) => el('a', {
    class: 'tab', href: browseUrl(id, 'all').href, text: label,
    'aria-current': tab === id ? 'page' : tab === 'ranking' && id === 'explore' ? 'location' : null,
    onclick: (event) => changeTab(event, id),
  })));
}

function fanShelfNav() {
  return el('nav', { class: 'fan-shelves', 'aria-label': '2차 창작 분류' },
    FAN_SHELVES.map(([id, label]) => el('a', {
      class: 'fan-shelf', href: browseUrl('fanfic', id).href, text: label,
      'aria-current': fanShelf === id ? 'page' : null,
      onclick: (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button > 0) return;
        event.preventDefault();
        if (fanShelf === id) return;
        fanShelf = id;
        syncUrl(true);
        render();
        main.querySelector('.fan-shelf[aria-current="page"]')?.focus({ preventScroll: true });
      },
    })),
  );
}

// ── 목록 탭 ──
function originalShelfNav() {
  return el('nav', { class: 'fan-shelves', 'aria-label': '1차 창작 장르' },
    ORIGINAL_SHELVES.map(([id, label]) => el('a', {
      class: 'fan-shelf', href: browseUrl('original', 'all', id).href, text: label,
      'aria-current': categoryGenre === id ? 'page' : null,
      onclick: (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button > 0) return;
        event.preventDefault();
        if (categoryGenre === id) return;
        categoryGenre = id;
        syncUrl(true);
        render();
        main.querySelector('.fan-shelf[aria-current="page"]')?.focus({ preventScroll: true });
      },
    })),
  );
}

const main = el('main', { class: 'site-main home' });
let categoryPicks = null;
let list = null;
let status = null;
let more = null;
let frontUI = null;
let genresBar = null;
let listHint = null;

function activeBar() {
  const items = [
    filters.q && ['q', '검색: ' + filters.q, ''],
    filters.fandom && ['fandom', '원작: ' + filters.fandom, ''],
    filters.genre && ['genre', filters.genre, ''],
    filters.format && ['format', FORMATS[filters.format], ''],
    filters.appearance && ['appearance', APPEARANCES[filters.appearance], ''],
    filters.hideAi && ['hideAi', 'AI 표지 숨김', false],
    ...filters.excludeTags.map((tag) => ['excludeTags', tag + ' 제외', filters.excludeTags.filter((t) => t !== tag)]),
  ].filter(Boolean);
  if (!items.length) return null;
  return el('div', { class: 'active-bar', role: 'group', 'aria-label': '현재 적용된 조건' },
    items.map(([key, label, value]) => el('button', {
      class: 'line-chip', type: 'button', 'aria-label': label + ' 풀기', onclick: () => {
        if (key === 'q') searchInput.value = '';
        update({ [key]: value });
        (main.querySelector('.active-bar button') ?? filterBtn).focus({ preventScroll: true });
      },
    }, el('span', { text: label }), el('span', { 'aria-hidden': 'true', text: '×' }))),
  );
}

function populateGenreShortcuts(bar, rows) {
  if (!bar || filters.genre) return;
  const genres = availableGenres(rows);
  if (!genres.length) return;
  bar.replaceChildren(el('span', { class: 'genre-label', text: '장르로 보기' }),
    ...genres.map((genre) => el('button', { class: 'line-chip', type: 'button',
      'aria-label': genre + ' 작품만 보기', text: genre,
      onclick: () => {
        update({ genre });
        main.querySelector('.active-bar button[aria-label="' + genre + ' 풀기"]')?.focus({ preventScroll: true });
      },
    })));
  bar.hidden = false;
}

function sortLine(options, value, onPick) {
  return el('div', { class: 'sort-line', role: 'radiogroup', 'aria-label': '정렬' },
    options.map(([v, label]) => el('button', {
      type: 'button', role: 'radio', 'aria-checked': String(value === v), text: label,
      onclick: () => value !== v && onPick(v),
    })),
  );
}

function rowOptions(rank) {
  return { mine, onNeedLogin: needLogin, hideAi: filters.hideAi, rank };
}

/** 로그인했으면 새로 불러온 작품들에 내가 누른 반응을 표시 */
async function loadMine(rows) {
  const me = await meReady;
  if (!me.profile) return;
  const got = await api.myReactions(rows.map((r) => r.id)).catch(() => null);
  if (!got) return;
  if (!mine) mine = got;
  else for (const k of api.REACTIONS) for (const id of got[k]) mine[k].add(id);
}

async function loadPage() {
  const currentList = list;
  const currentFront = frontUI;
  const firstPage = page === 0;
  const currentGenres = genresBar;
  const currentPicks = categoryPicks;
  const currentListHint = listHint;
  more.hidden = true;
  status.textContent = '';
  const loading = rowSkeletons(firstPage ? 4 : 2);
  currentList.append(...loading);
  try {
    const rows = await api.listWorks(query(), { page, pageSize: PAGE_SIZE });
    if (currentList !== list || tab === 'explore') return;
    if (currentFront && firstPage) {
      updateFeature(currentFront, rows);
      if (!filterCount() && meaningfulRanking(rows, 'popular')) currentFront.shelf.append(shelf(currentFront.featuredId));
    }
    if (currentPicks && firstPage) {
      showCategoryPicks(currentPicks, rows, { fan: tab === 'fanfic', hideAi: filters.hideAi });
      const ranked = categorySort === 'popular' && meaningfulRanking(rows, 'popular');
      currentList.classList.toggle('ranked', ranked);
      const heading = currentList.parentElement?.querySelector('.list-title');
      if (heading) heading.textContent = ranked ? '많이 읽힌 작품' : '작품 목록';
    }
    await loadMine(rows);
    if (currentList !== list || tab === 'explore') return; // 늦은 검색 응답이 이미 바뀐 탭을 덮지 않게
    loading.forEach((n) => n.remove());
    if (firstPage) {
      populateGenreShortcuts(currentGenres, rows);
      if (tab === 'ranking') {
        const hasComparison = meaningfulRanking(rows, filters.rankBy);
        currentList.classList.toggle('ranked', hasComparison);
        currentListHint.hidden = !rows.length || hasComparison;
      }
    }
    const listed = currentFront?.featuredId ? rows.filter((row) => row.id !== currentFront.featuredId) : rows;
    const start = list.childElementCount;
    const ranked = currentList.classList.contains('ranked');
    list.append(...listed.map((w, i) => workRow(w, rowOptions(ranked ? start + i + 1 : null))));
    page += 1;
    more.hidden = rows.length < PAGE_SIZE;
    more.textContent = '더 보기';
    if (currentFront) currentFront.catalog.hidden = !list.childElementCount && more.hidden && Boolean(currentFront.featuredId);
    if (!list.childElementCount && !currentFront?.featuredId) {
      status.textContent = filters.q ? `“${filters.q}”에 맞는 작품이 없어요. 다른 말로 검색해 보세요.`
        : filterCount() || filters.fandom || categoryGenre || (tab === 'fanfic' && fanShelf !== 'all') ? '조건에 맞는 작품이 없어요. 거르기 설정을 풀어 보세요.'
          : tab === 'ranking' ? '랭킹에 표시할 작품이 아직 없어요.'
            : '아직 올라온 작품이 없어요.';
    }
  } catch (e) {
    if (currentList !== list || tab === 'explore') return;
    if (currentFront && firstPage) updateFeature(currentFront, []);
    loading.forEach((n) => n.remove());
    status.textContent = e.message || '작품 목록을 불러오지 못했어요.';
    more.hidden = false;
    more.textContent = '다시 시도';
  }
}

const LIST_TITLES = { all: '모든 작품', home: '모든 작품', original: '1차 창작', fanfic: '2차 창작', ranking: '랭킹' };

function listView() {
  page = 0;
  const category = tab === 'original' || tab === 'fanfic';
  categoryPicks = category && !filters.q && !filters.fandom && !categoryGenre && fanShelf === 'all'
    ? el('section', { class: 'category-featured', hidden: true }) : null;
  list = el('ul', { class: 'row-list' });
  status = el('p', { class: 'empty-state', 'aria-live': 'polite' });
  more = el('button', { class: 'line-btn wide', type: 'button', text: '더 보기', hidden: true, onclick: () => loadPage() });
  const sorter = tab === 'ranking'
    ? sortLine([['likes', '좋아요 순'], ['popular', '많이 읽힌 순']], filters.rankBy, (v) => update({ rankBy: v }))
    : sortLine([['new', '새로운 순'], ['popular', '많이 읽힌 순']], category ? categorySort : filters.sort, (v) => {
      if (!category) return update({ sort: v });
      categorySort = v;
      syncUrl(true);
      render();
      main.querySelector('.sort-line [aria-checked="true"]')?.focus({ preventScroll: true });
    });
  // 검색할 때는 검색 결과를 가장 먼저 보여 줘요.
  const front = tab === 'all' && !filters.q && !filters.fandom;
  const shelfTitle = tab === 'fanfic' && fanShelf !== 'all'
    ? FAN_SHELVES.find(([id]) => id === fanShelf)?.[1] : '';
  const listTitle = el('h2', { class: 'list-title', text: filters.q && category ? '검색 결과' : shelfTitle ? shelfTitle + ' 작품' : category ? '작품 목록' : LIST_TITLES[tab] ?? '작품' });
  listHint = el('p', { class: 'hint catalog-rank-hint', text: '비교할 수 있는 작품과 기록이 아직 적어 순위 없이 보여 줘요.', hidden: true });
  genresBar = !category && tab !== 'ranking' && !filters.q && !filters.fandom
    ? el('nav', { class: 'genre-shortcuts', 'aria-label': '공개 작품 장르', hidden: true }) : null;
  const catalog = el('section', { class: 'home-catalog' }, el('div', { class: 'list-head' }, listTitle, sorter), listHint, list, status, more);
  const featureSlot = front ? el('div', { class: 'home-feature-slot', 'aria-busy': 'true' }) : null;
  const shelfSlot = front ? el('div', { class: 'home-shelf-slot' }) : null;
  const sampleLink = front ? el('a', { class: 'home-howto sample-link', href: SAMPLE_ENTRY.href, text: '샘플 체험 · ' + SAMPLE_ENTRY.title }) : null;
  frontUI = front ? { slot: featureSlot, shelf: shelfSlot, catalog, listTitle, sampleLink, entry: null, featuredId: null } : null;
  if (frontUI) {
    const initial = homeEntry(storage);
    if (initial.kind === 'resume') updateFeature(frontUI, []);
    else featureSlot.append(el('section', { class: 'home-feature feature-pending', 'aria-label': '공개 작품을 불러오는 중' },
      el('p', { class: 'feature-eyebrow', text: 'DREAM 서가' }),
      el('p', { class: 'feature-title', text: '작품을 불러오는 중' })));
  }
  main.replaceChildren(...[
    category ? categoryIntro(tab === 'fanfic', tab === 'fanfic' ? fanShelfNav() : originalShelfNav(), filters.q, (value) => {
      filters.q = searchTerm(value);
      searchInput.value = filters.q;
      syncUrl(true);
      render();
      main.querySelector('.list-title')?.scrollIntoView({ block: 'nearest' });
    }) : null,
    category ? el('div', { class: 'category-filter' }, el('button', { type: 'button', class: 'line-chip',
      text: filterCount() ? `거르기 설정 · ${filterCount()}` : '거르기 설정', onclick: openFilters })) : null,
    activeBar(), categoryPicks, featureSlot, genresBar, catalog,
    front ? resumeShelf() : null,
    shelfSlot,
    sampleLink,
    front ? el('button', { class: 'home-howto', type: 'button', text: '읽는 방법', onclick: openHowTo }) : null,
    tab === 'ranking' ? el('a', { class: 'home-howto', href: '?tab=explore', text: '탐색으로 돌아가기', onclick: (event) => changeTab(event, 'explore') }) : null,
  ].filter(Boolean));
  loadPage();
}

function updateFeature(view, rows) {
  const entry = homeEntry(storage, rows);
  if (view.entry?.kind !== entry.kind || view.entry?.id !== entry.id) view.slot.replaceChildren(featureStory(entry));
  view.entry = entry;
  view.featuredId = entry.kind === 'public' ? entry.id : null;
  view.slot.setAttribute('aria-busy', 'false');
  view.sampleLink.hidden = entry.kind === 'sample' || Boolean(entry.sample);
  view.listTitle.textContent = view.featuredId ? '다른 작품' : LIST_TITLES.home;
}

/** 홈 주 동작을 하나로: 이어 읽기, 공개 작품 상세, 또는 동봉 샘플. */
function featureStory(entry) {
  const returning = entry.kind === 'resume';
  const publicWork = entry.kind === 'public';
  const eyebrow = returning ? '읽던 이야기' : publicWork ? '공개 작품' : '인터랙티브 소설 · ' + entry.genre;
  const tagline = returning ? '읽던 자리에서 다시 시작해요.' : publicWork ? workTeaser(entry.work) : entry.hook;
  const action = returning ? '이어 읽기' : publicWork ? '읽기 시작' : '짧게 체험하기';
  const work = entry.work;
  const warnings = publicWork && Array.isArray(work.warnings) ? work.warnings.filter((x) => typeof x === 'string' && x.trim()) : [];
  const mainLink = el('a', {
    class: 'feature-read', href: entry.startHref ?? entry.href,
    'aria-describedby': warnings.length ? 'feature-warning' : null,
  }, action, el('span', { 'aria-hidden': 'true', text: '→' }));
  const infoLink = publicWork ? el('a', { class: 'feature-info-link', href: entry.href, text: '작품 정보' }) : null;
  if (infoLink) infoLink.addEventListener('click', () => {
    markCover(infoLink.closest('.home-feature')?.querySelector('.feature-art .row-thumb'));
    rememberCard(filters.hideAi && work.cover_source === 'ai' ? { ...work, cover_path: null } : work);
  });
  const visual = publicWork
    ? el('div', { class: 'feature-art', 'aria-hidden': 'true' }, workThumb(work, { hideAi: filters.hideAi })) : null;
  return el('section', { class: 'home-feature' + (visual ? ' feature-with-art' : ''), 'aria-labelledby': 'feature-title' },
    el('div', { class: 'feature-copy' },
      el('p', { class: 'feature-eyebrow', text: eyebrow }),
      el('h1', { class: 'feature-title', id: 'feature-title', text: entry.title }),
      publicWork ? readingInfo(work, 'feature-reading-info') : null,
      tagline ? el('p', { class: 'feature-summary', text: tagline }) : null,
      warnings.length ? el('p', { class: 'feature-warning', id: 'feature-warning' },
        el('strong', { text: '읽기 전에' }), ' ', warnings.join(' · ')) : null,
      el('div', { class: 'feature-actions' }, mainLink, infoLink)),
    visual,
  );
}

function openHowTo() {
  openSheet('어떻게 읽나요?', () => [
    el('ol', { class: 'howto' },
      el('li', {}, el('strong', { text: '화면을 탭하면 다음 문장' }), el('span', { text: '한 줄씩 나와요. 대화는 카톡처럼 말풍선으로 도착해요.' })),
      el('li', {}, el('strong', { text: '선택지와 퍼즐은 직접' }), el('span', { text: '고르는 답, 푸는 비밀번호에 따라 다음 장면이 달라져요.' })),
      el('li', {}, el('strong', { text: '엔딩은 여러 개' }), el('span', { text: '읽던 자리는 이 브라우저에 저장돼요. 다른 선택으로 다시 읽어 다른 엔딩을 모아 보세요.' })),
    ),
    el('p', { class: 'hint', text: '지뢰 태그가 걱정되면 위쪽 거르기 단추에서 안 볼 태그를 골라 두세요.' }),
  ]);
}

// ── '지금 많이 읽는' 서가 (가로로 밀어서 보기) ──
function shelfCard(w, { href = workHref(w.id), sub = [w.author?.nickname ?? '알 수 없음', w.series_total ? `${w.series_total}화` : null].filter(Boolean).join(' · '), onRemove = null } = {}) {
  const src = api.coverUrl(w.cover_path);
  const hideCover = !src || (filters.hideAi && w.cover_source === 'ai');
  const img = hideCover ? coverArt(w, src ? 'AI 표지 숨김' : null, 'shelf-cover')
    : el('img', { class: 'shelf-cover', src, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
  if (!hideCover) img.addEventListener('error', () => img.replaceWith(coverArt(w, null, 'shelf-cover')), { once: true });
  const link = el('a', { class: 'shelf-link', href },
    img,
    el('span', { class: 'shelf-title', text: w.title }),
    el('span', { class: 'shelf-author', text: sub }),
  );
  link.addEventListener('click', () => {
    markCover(link.querySelector('.shelf-cover'));
    rememberCard(hideCover ? { ...w, cover_path: null } : w);
  });
  return el('li', { class: 'shelf-item' }, link,
    onRemove ? el('button', { class: 'shelf-remove', type: 'button', 'aria-label': `${w.title} 목록에서 빼기`, text: '✕', onclick: onRemove }) : null);
}

// ── '이어 읽던 작품': 이 브라우저에서 읽다 만 작품 (누르면 읽던 자리로 바로) ──
function resumeShelf(includeSample = false) {
  const rows = readingHistory(storage).filter((r) => includeSample || !r.sample);
  if (!rows.length) return null;
  const track = el('ul', { class: 'shelf-track resume-track', 'aria-label': '이어 읽던 작품' });
  const box = el('details', { class: 'shelf resume reading-history' },
    el('summary', { class: 'list-title', text: '읽던 작품 목록' }), track);
  track.append(...rows.map((r) => {
    const w = { ...r, author: { nickname: r.author } };
    return shelfCard(w, {
      href: r.href,
      sub: '읽던 자리부터',
      onRemove: r.sample ? null : () => {
        forgetRecent(storage, r.id);
        render();
        const again = main.querySelector('.reading-history');
        if (again) {
          again.open = true;
          again.querySelector('summary')?.focus();
        } else main.querySelector('.feature-read, #library-title')?.focus();
      },
    });
  }));
  return box;
}

function shelf(featuredId) {
  const track = el('ul', { class: 'shelf-track', 'aria-label': '지금 많이 읽는 작품' },
    Array.from({ length: 4 }, () => el('li', { class: 'shelf-item skeleton', 'aria-hidden': 'true' }, el('div', { class: 'shelf-cover empty' }))));
  const box = el('section', { class: 'shelf', 'aria-labelledby': 'shelf-title' },
    el('div', { class: 'list-head' }, el('h2', { class: 'list-title', id: 'shelf-title', text: '지금 많이 읽는' })),
    track,
  );
  api.listWorks({ ...query(), sort: 'popular' }, { page: 0, pageSize: 10 }).then((rows) => {
    const other = rows.filter((row) => row.id !== featuredId);
    if (other.length < 3) return box.remove(); // 같은 작품을 연달아 반복하지 않음
    track.replaceChildren(...other.map((work) => shelfCard(work)));
  }).catch(() => box.remove());
  return box;
}

// ── 탐색 탭 ──
function blindCard(w) {
  const reveal = el('div', { class: 'blind-reveal', hidden: true },
    el('h2', { class: 'row-title', text: w.title }),
    el('p', { class: 'row-tags', text: `${w.author?.nickname ?? '알 수 없음'} · ${tagLine(w)}` }),
    el('a', { class: 'line-btn', href: workHref(w.id), text: '작품 보러 가기' }),
  );
  const open = el('button', { class: 'line-btn', type: 'button', text: '이 문장의 작품 보기' });
  open.addEventListener('click', () => {
    reveal.hidden = false;
    open.remove();
    reveal.querySelector('a')?.focus();
  });
  return el('li', { class: 'blind-card' },
    el('p', { class: 'blind-hook', text: w.hook }),
    el('p', { class: 'row-tags', text: [CATEGORIES[w.category], w.fandom ? `#${w.fandom}` : null, FORMATS[w.format]].filter(Boolean).join(' · ') }),
    open,
    reveal,
  );
}

async function fillBlind(box, status, reshuffle, ranking, exists = () => true) {
  box.replaceChildren(...rowSkeletons(2));
  status.textContent = '';
  reshuffle.disabled = true;
  try {
    const rows = await api.blindHooks(query(), DISCOVERY_PAGE + 1);
    if (!exists()) return;
    const { cards, hasMore } = splitFirstLines(rows);
    box.replaceChildren(...cards.map(blindCard));
    box.dataset.size = String(cards.length);
    reshuffle.hidden = !hasMore;
    ranking.hidden = !meaningfulRanking(rows) && !meaningfulRanking(rows, 'popular');
    if (!cards.length) status.textContent = filterCount() || filters.fandom
      ? '지금 조건에서 볼 수 있는 첫 문장이 없어요. 거르기 설정을 풀어 보세요.'
      : '아직 등록된 첫 문장이 없어요.';
  } catch (e) {
    if (!exists()) return;
    box.replaceChildren();
    status.textContent = '첫 문장을 불러오지 못했어요. 작품 목록에서 계속 찾을 수 있어요.';
    reshuffle.hidden = true;
    ranking.hidden = true;
  } finally {
    reshuffle.disabled = false;
  }
}

async function fillKeyword(keyword, box, status, valid = () => true) {
  box.replaceChildren(...rowSkeletons(3));
  status.textContent = '';
  try {
    const rows = await api.afterglowWorks(keyword, query());
    await loadMine(rows);
    if (!valid() || !box.isConnected) return;
    box.replaceChildren(...rows.map((w) => workRow(w, rowOptions(null))));
    if (!rows.length) status.textContent = `아직 #${keyword} 키워드를 받은 작품이 없어요.`;
  } catch (e) {
    if (!valid() || !box.isConnected) return;
    box.replaceChildren();
    status.textContent = e.message;
  }
}

function exploreView() {
  const blindList = el('ul', { class: 'blind-list' });
  const blindStatus = el('p', { class: 'empty-state', 'aria-live': 'polite' });
  const reshuffle = el('button', { class: 'line-btn', type: 'button', text: '다른 문장 뽑기', hidden: true });
  const keywordList = el('ul', { class: 'row-list' });
  const keywordStatus = el('p', { class: 'empty-state', 'aria-live': 'polite' });
  const chips = el('div', { class: 'chip-wrap', role: 'group', 'aria-label': '여운 키워드' });
  let picked = '';
  let pickRequest = 0;
  const counts = new Map();
  const drawChips = () => chips.replaceChildren(...AFTERGLOW_KEYWORDS.filter((k) => counts.has(k)).map((k) => el('button', {
    class: 'line-chip', type: 'button', 'aria-pressed': String(picked === k),
    onclick: () => {
      picked = picked === k ? '' : k;
      const request = ++pickRequest;
      drawChips();
      chips.querySelectorAll('button')[AFTERGLOW_KEYWORDS.filter((x) => counts.has(x)).indexOf(k)]?.focus({ preventScroll: true });
      if (picked) {
        fillKeyword(picked, keywordList, keywordStatus, () => request === pickRequest);
      } else {
        keywordList.replaceChildren();
        keywordStatus.textContent = '';
      }
    },
  }, '#' + k, el('span', { class: 'chip-count', text: String(counts.get(k)) }))));
  const keywords = el('section', { class: 'explore-section explore-voted', 'aria-labelledby': 'afterglow-title', hidden: true },
    el('h2', { class: 'section-label', id: 'afterglow-title', text: '여운 키워드로 찾기' }),
    el('p', { class: 'hint', text: '엔딩을 본 독자들이 남긴 키워드예요.' }),
    chips, keywordList, keywordStatus);
  api.afterglowKeywords().then((rows) => {
    if (!keywords.isConnected) return;
    for (const r of rows) if (AFTERGLOW_KEYWORDS.includes(r.keyword) && r.votes > 0) counts.set(r.keyword, r.votes);
    drawChips();
    keywords.hidden = !counts.size;
  }).catch(() => {});
  const ranking = el('a', { class: 'archive-link', href: '?tab=ranking',
    onclick: (e) => changeTab(e, 'ranking'), text: '작품 랭킹 보기 →', hidden: true });
  const source = el('section', { class: 'explore-section explore-first-lines', 'aria-labelledby': 'blind-title' },
    el('div', { class: 'section-head' },
      el('h1', { class: 'section-label', id: 'blind-title', text: '첫 문장으로 고르기' }),
      reshuffle),
    el('p', { class: 'hint', text: '제목 대신 이야기의 첫인상을 읽고, 마음에 들면 작품을 열어 보세요.' }),
    blindList, blindStatus);
  main.replaceChildren(...[
    activeBar(), source, keywords,
    el('div', { class: 'explore-archive' },
      el('a', { class: 'archive-link', href: '?tab=all', onclick: (e) => changeTab(e, 'all'), text: '작품 목록 보기 →' }),
      el('a', { class: 'archive-link', href: SAMPLE_ENTRY.href, text: '샘플 체험' }),
      ranking),
  ].filter(Boolean));
  const refresh = () => fillBlind(blindList, blindStatus, reshuffle, ranking, () => source.isConnected);
  reshuffle.addEventListener('click', refresh);
  refresh();
}

// ── 그리기 ──
const bottomSlot = el('div', { class: 'portal-nav-slot' });
const categoryHeaderSlot = el('div', { class: 'category-header-slot' });
function libraryView() {
  const saved = resumeShelf(true);
  if (saved) saved.open = true;
  const bookmarkList = el('ul', { class: 'shelf-track resume-track', 'aria-label': '북마크한 작품' });
  const message = el('p', { class: 'hint', role: 'status' });
  main.replaceChildren(el('h1', { class: 'list-title', id: 'library-title', tabindex: '-1', text: '내 서재' }),
    saved ?? el('p', { class: 'hint', text: '이 기기에 읽다 만 작품이 없어요.' }),
    el('section', { class: 'home-catalog' }, el('h2', { class: 'section-title', text: '북마크' }), bookmarkList, message));
  meReady.then(async (me) => {
    if (!bookmarkList.isConnected) return;
    if (!me.profile) {
      message.append(el('a', { href: 'account.html?next=index.html%3Ftab%3Dlibrary', text: '로그인하면 북마크한 작품을 볼 수 있어요.' }));
      return;
    }
    message.textContent = '북마크를 불러오는 중…';
    const rows = await api.listBookmarkedWorks();
    if (!bookmarkList.isConnected) return;
    message.textContent = rows.length ? '' : '아직 북마크한 작품이 없어요.';
    bookmarkList.append(...rows.map((work) => shelfCard(work, { sub: work.author?.nickname ?? '' })));
  }).catch(() => { if (bookmarkList.isConnected) message.textContent = '북마크를 불러오지 못했어요.'; });
}

function render() {
  const landing = tab === 'home' && !filters.q && !filters.fandom;
  app.classList.toggle('portal-landing', landing);
  const category = tab === 'original' || tab === 'fanfic';
  app.classList.toggle('category-landing', category);
  app.classList.toggle('category-fanfic', tab === 'fanfic');
  tabBar.hidden = landing || category;
  drawTabs();
  drawFilterBadge();
  const href = (id) => {
    const url = browseUrl(id, 'all');
    if (id === 'home') ['q', 'fandom'].forEach((key) => url.searchParams.delete(key));
    return url.href;
  };
  categoryHeaderSlot.hidden = !category;
  if (category) {
    const fan = tab === 'fanfic';
    const header = categoryHeader(fan, href('home'), browseUrl(fan ? 'original' : 'fanfic', 'all', '').href, changeTab);
    header.hidden = false;
    categoryHeaderSlot.replaceChildren(header);
  }
  bottomSlot.replaceChildren(portalNav(category ? 'explore' : tab, href, changeTab, category));
  if (landing) {
    // A previous catalogue request must not append into detached markup.
    list = null;
    const recent = readingHistory(storage)[0];
    const cover = recent && !(filters.hideAi && recent.cover_source === 'ai') ? api.coverUrl(recent.cover_path) : null;
    main.replaceChildren(homePortal(recent, href, changeTab, cover));
  } else if (tab === 'library') {
    list = null;
    libraryView();
  } else if (tab === 'explore') exploreView();
  else listView();
}

function start() {
  const tools = [searchBtn, filterBtn];
  const header = siteHeader(null, tools, { brand: 'DREAM' });
  app.replaceChildren(...[header, categoryHeaderSlot, searchRow, tabBar,
    inAppNotice({ reason: '읽기는 괜찮지만, 로그인이나 읽은 기록 저장이 안 될 수 있어요.' }),
    main, bottomSlot, toastBox].filter(Boolean));
  if (requestedTab === 'dream' || (tab === 'original' && params.has('fandom'))) syncUrl(); // 예전 드림 주소도 계속 열려요.
  render();
  meReady.then((me) => header.replaceWith(siteHeader(me, tools, { brand: 'DREAM' }))).catch(() => {});
}

start();
