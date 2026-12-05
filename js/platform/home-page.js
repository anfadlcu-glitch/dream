/**
 * 첫 화면: 읽던 작품, 공개 작품, 샘플 순으로 우선 안내. 메뉴: 홈 | 1차 | 2차 | 드림 | 탐색
 *
 * - 홈/1차/2차/드림: 컴팩트 작품 목록 (새로운 순 / 많이 읽힌 순)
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
import { siteHeader, gnbIcon, inAppNotice } from './header.js';
import { workRow, rowSkeletons, tagLine, coverArt, workTeaser, readingInfo } from './work-row.js';
import { markCover, rememberCard } from './transition.js';
import { forgetRecent } from './recent.js';
import { homeEntry, readingHistory, SAMPLE_ENTRY } from './home-entry.js';
import * as api from './api.js';
import { workHref } from './transition.js';

// 예전 주소로 들어오면: index.html?id= → 작품 상세, index.html?story= → 독자 화면
const params = new URLSearchParams(location.search);
if (params.has('id')) location.replace(`work.html${location.search}`);
else if (params.has('story')) location.replace(`read.html${location.search}`);

const app = document.getElementById('app');
const storage = createStorage();
const PAGE_SIZE = 20;

const TABS = [['home', '홈'], ['original', '1차'], ['fanfic', '2차'], ['dream', '드림'], ['explore', '탐색']];
const TAB_IDS = [...TABS.map(([id]) => id), 'ranking'];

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
let tab = TAB_IDS.includes(params.get('tab')) ? params.get('tab') : 'home';
let page = 0;
let mine = null; // 내가 누른 반응 (로그인 안 했으면 null)
const meReady = api.getMe().catch(() => ({ user: null, profile: null }));

/** 지금 탭에 맞는 서버 조건 */
function query() {
  const category = CATEGORIES[tab] ? tab : '';
  const sort = tab === 'ranking' ? (filters.rankBy === 'popular' ? 'popular' : 'likes') : filters.sort;
  return { ...filters, category, sort };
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

function syncUrl() {
  const url = new URL(location.href);
  for (const key of ['q', 'fandom']) {
    if (filters[key]) url.searchParams.set(key, filters[key]);
    else url.searchParams.delete(key);
  }
  if (tab === 'home') url.searchParams.delete('tab');
  else url.searchParams.set('tab', tab);
  history.replaceState(null, '', url);
}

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
  if (tab === 'explore' || tab === 'ranking') tab = 'home';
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
  if (tab === id) return;
  tab = id;
  syncUrl();
  render();
  window.scrollTo({ top: 0 });
}
function drawTabs() {
  tabBar.replaceChildren(...TABS.map(([id, label]) => el('a', {
    class: 'tab', href: id === 'home' ? './' : `?tab=${id}`, text: label,
    'aria-current': tab === id ? 'page' : tab === 'ranking' && id === 'explore' ? 'location' : null,
    onclick: (event) => changeTab(event, id),
  })));
}

// ── 목록 탭 ──
const main = el('main', { class: 'site-main home' });
let list = null;
let status = null;
let more = null;
let frontUI = null;

function activeBar() {
  const items = [
    filters.q && ['q', `검색: ${filters.q}`],
    filters.fandom && ['fandom', `원작: ${filters.fandom}`],
  ].filter(Boolean);
  if (!items.length) return null;
  return el('div', { class: 'active-bar' },
    items.map(([key, label]) => el('button', { class: 'line-chip', type: 'button', 'aria-label': `${label} 풀기`, onclick: () => {
      if (key === 'q') searchInput.value = '';
      update({ [key]: '' });
    } }, el('span', { text: label }), el('span', { 'aria-hidden': 'true', text: ' ✕' }))),
  );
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
  more.hidden = true;
  status.textContent = '';
  const loading = rowSkeletons(firstPage ? 4 : 2);
  currentList.append(...loading);
  try {
    const rows = await api.listWorks(query(), { page, pageSize: PAGE_SIZE });
    if (currentList !== list || tab === 'explore') return;
    if (currentFront && firstPage) {
      updateFeature(currentFront, rows);
      if (!filterCount() && rows.length >= 3) currentFront.shelf.append(shelf(currentFront.featuredId));
    }
    await loadMine(rows);
    if (currentList !== list || tab === 'explore') return; // 늦은 검색 응답이 이미 바뀐 탭을 덮지 않게
    loading.forEach((n) => n.remove());
    const listed = currentFront?.featuredId ? rows.filter((row) => row.id !== currentFront.featuredId) : rows;
    const start = list.childElementCount;
    list.append(...listed.map((w, i) => workRow(w, rowOptions(tab === 'ranking' ? start + i + 1 : null))));
    page += 1;
    more.hidden = rows.length < PAGE_SIZE;
    more.textContent = '더 보기';
    if (currentFront) currentFront.catalog.hidden = !list.childElementCount && more.hidden && Boolean(currentFront.featuredId);
    if (!list.childElementCount && !currentFront?.featuredId) {
      status.textContent = filters.q ? `“${filters.q}”에 맞는 작품이 없어요. 다른 말로 검색해 보세요.`
        : filterCount() || filters.fandom ? '조건에 맞는 작품이 없어요. 거르기 설정을 풀어 보세요.'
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

const LIST_TITLES = { home: '모든 작품', original: '1차 창작', fanfic: '2차 창작', dream: '드림', ranking: '랭킹' };

function listView() {
  page = 0;
  list = el('ul', { class: `row-list${tab === 'ranking' ? ' ranked' : ''}` });
  status = el('p', { class: 'empty-state', 'aria-live': 'polite' });
  more = el('button', { class: 'line-btn wide', type: 'button', text: '더 보기', hidden: true, onclick: () => loadPage() });
  const sorter = tab === 'ranking'
    ? sortLine([['likes', '좋아요 순'], ['popular', '많이 읽힌 순']], filters.rankBy, (v) => update({ rankBy: v }))
    : sortLine([['new', '새로운 순'], ['popular', '많이 읽힌 순']], filters.sort, (v) => update({ sort: v }));
  // 검색할 때는 검색 결과를 가장 먼저 보여 줘요.
  const front = tab === 'home' && !filters.q && !filters.fandom;
  const listTitle = el('h2', { class: 'list-title', text: LIST_TITLES[tab] ?? '작품' });
  const catalog = el('section', { class: 'home-catalog' }, el('div', { class: 'list-head' }, listTitle, sorter), list, status, more);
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
    activeBar(), featureSlot, catalog,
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
  const action = returning ? '이어 읽기' : publicWork ? '작품 보기' : '짧게 체험하기';
  const readLink = el('a', { class: 'feature-read', href: entry.href }, action, el('span', { 'aria-hidden': 'true', text: '→' }));
  if (publicWork) readLink.addEventListener('click', () => {
    const work = entry.work;
    rememberCard(filters.hideAi && work.cover_source === 'ai' ? { ...work, cover_path: null } : work);
  });
  return el('section', { class: 'home-feature', 'aria-labelledby': 'feature-title' },
    el('p', { class: 'feature-eyebrow', text: eyebrow }),
    el('h1', { class: 'feature-title', id: 'feature-title', text: entry.title }),
    publicWork ? readingInfo(entry.work, 'feature-reading-info') : null,
    tagline ? el('p', { class: 'feature-summary', text: tagline }) : null,
    el('div', { class: 'feature-actions' }, readLink),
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
function shelfCard(w, { href = workHref(w.id), sub = w.author?.nickname ?? '알 수 없음', onRemove = null } = {}) {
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
function resumeShelf() {
  const rows = readingHistory(storage).filter((r) => !r.sample);
  if (!rows.length) return null;
  const track = el('ul', { class: 'shelf-track resume-track', 'aria-label': '이어 읽던 작품' });
  const box = el('details', { class: 'shelf resume reading-history' },
    el('summary', { class: 'list-title', text: '읽던 작품 목록' }), track);
  track.append(...rows.map((r) => {
    const w = { ...r, author: { nickname: r.author } };
    return shelfCard(w, {
      href: r.href,
      sub: '읽던 자리부터',
      onRemove: () => {
        forgetRecent(storage, r.id);
        render();
        const again = main.querySelector('.reading-history');
        if (again) {
          again.open = true;
          again.querySelector('summary')?.focus();
        } else main.querySelector('.feature-read')?.focus();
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
    el('h3', { class: 'row-title', text: w.title }),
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

async function fillBlind(box, status) {
  box.replaceChildren(...rowSkeletons(2));
  status.textContent = '';
  try {
    const rows = await api.blindHooks(query(), 8);
    box.replaceChildren(...rows.map(blindCard));
    if (!rows.length) status.textContent = '아직 첫 문장이 등록된 작품이 없어요.';
  } catch (e) {
    box.replaceChildren();
    status.textContent = e.message;
  }
}

async function fillKeyword(keyword, box, status) {
  box.replaceChildren(...rowSkeletons(3));
  status.textContent = '';
  try {
    const rows = await api.afterglowWorks(keyword, query());
    await loadMine(rows);
    box.replaceChildren(...rows.map((w) => workRow(w, rowOptions(null))));
    if (!rows.length) status.textContent = `아직 #${keyword} 키워드를 받은 작품이 없어요.`;
  } catch (e) {
    box.replaceChildren();
    status.textContent = e.message;
  }
}

function exploreView() {
  const blindList = el('ul', { class: 'blind-list' });
  const blindStatus = el('p', { class: 'empty-state', 'aria-live': 'polite' });
  const reshuffle = el('button', { class: 'line-btn', type: 'button', text: '다른 문장 뽑기', onclick: () => fillBlind(blindList, blindStatus) });

  const keywordList = el('ul', { class: 'row-list' });
  const keywordStatus = el('p', { class: 'empty-state', 'aria-live': 'polite', text: '키워드를 고르면 그 여운을 남긴 작품이 나와요.' });
  const counts = new Map();
  let picked = '';
  const chips = el('div', { class: 'chip-wrap', role: 'group', 'aria-label': '여운 키워드' });
  const drawChips = () => chips.replaceChildren(...AFTERGLOW_KEYWORDS.map((k) => el('button', {
    class: 'line-chip', type: 'button', 'aria-pressed': String(picked === k),
    onclick: () => {
      picked = picked === k ? '' : k;
      drawChips();
      if (picked) fillKeyword(picked, keywordList, keywordStatus);
      else {
        keywordList.replaceChildren();
        keywordStatus.textContent = '키워드를 고르면 그 여운을 남긴 작품이 나와요.';
      }
    },
  }, `#${k}`, counts.get(k) ? el('span', { class: 'chip-count', text: String(counts.get(k)) }) : null)));
  drawChips();
  api.afterglowKeywords().then((rows) => {
    for (const r of rows) counts.set(r.keyword, r.votes);
    drawChips();
  }).catch(() => {});

  main.replaceChildren(
    el('section', { class: 'explore-section', 'aria-labelledby': 'blind-title' },
      el('div', { class: 'section-head' },
        el('h2', { class: 'section-label', id: 'blind-title', text: '첫 문장 블라인드 뽑기' }),
        reshuffle,
      ),
      el('p', { class: 'hint', text: '제목도 작가도 가리고, 첫 두 줄만 보고 골라 보세요.' }),
      blindList,
      blindStatus,
    ),
    el('section', { class: 'explore-section', 'aria-labelledby': 'afterglow-title' },
      el('h2', { class: 'section-label', id: 'afterglow-title', text: '여운 키워드로 찾기' }),
      el('p', { class: 'hint', text: '엔딩을 본 독자들이 남긴 감상 키워드예요.' }),
      chips,
      keywordList,
      keywordStatus,
    ),
    el('section', { class: 'explore-section explore-archive', 'aria-labelledby': 'explore-more' },
      el('h2', { class: 'section-label', id: 'explore-more', text: '더 둘러보기' }),
      el('a', { class: 'archive-link', href: '?tab=ranking', onclick: (event) => changeTab(event, 'ranking'), text: '작품 랭킹 보기 →' }),
    ),
  );
  fillBlind(blindList, blindStatus);
}

// ── 그리기 ──
function render() {
  drawTabs();
  drawFilterBadge();
  if (tab === 'explore') exploreView();
  else listView();
}

function start() {
  const tools = [searchBtn, filterBtn];
  const header = siteHeader(null, tools, { brand: 'DREAM' });
  app.replaceChildren(...[header, searchRow, tabBar,
    inAppNotice({ reason: '읽기는 괜찮지만, 로그인이나 읽은 기록 저장이 안 될 수 있어요.' }),
    main, toastBox].filter(Boolean));
  render();
  meReady.then((me) => header.replaceWith(siteHeader(me, tools, { brand: 'DREAM' }))).catch(() => {});
}

start();
