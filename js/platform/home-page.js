/**
 * 첫 화면: 공개 작품 목록 + 거르기(분류·형식·장르·지뢰 태그·AI 이미지)
 * 거르기 설정은 이 브라우저에 저장돼요.
 */
import { el } from '../reader/dom.js';
import { createStorage } from '../engine/storage.js';
import { CATEGORIES, FORMATS, GENRES, COVER_SOURCES } from './catalog.js';
import { parseTags } from './validate.js';
import { siteHeader, inAppNotice } from './header.js';
import * as api from './api.js';

// 예전 주소(index.html?story=...)로 들어오면 독자 화면으로 보냄
const params = new URLSearchParams(location.search);
if (params.has('story') || params.has('id')) location.replace(`read.html${location.search}`);

const app = document.getElementById('app');
const storage = createStorage();
const PAGE_SIZE = 20;
const filters = { category: '', format: '', genre: '', excludeTags: [], hideAi: false, ...storage.get('filters', {}) };
let page = 0;
let openFilters = false; // 거르기 패널을 펼쳐 둔 상태인지 (다시 그려도 유지)

function saveFilters() {
  storage.set('filters', filters);
}

function select(label, options, key) {
  const node = el('select', { 'aria-label': label },
    el('option', { value: '', text: '전체' }),
    Object.entries(options).map(([value, text]) => el('option', { value, text })),
  );
  node.value = filters[key] ?? '';
  node.addEventListener('change', () => {
    filters[key] = node.value;
    saveFilters();
    reload();
  });
  return node;
}

/** 맨 위 분류 탭: 전체 / 1차 / 2차 / 드림 */
function categoryTabs() {
  const options = [['', '전체'], ...Object.entries(CATEGORIES)];
  return el('div', { class: 'chip-row', role: 'tablist', 'aria-label': '분류' },
    options.map(([value, label]) => el('button', {
      class: 'chip', type: 'button', role: 'tab', 'aria-selected': String(filters.category === value), text: label,
      onclick: () => {
        if (filters.category === value) return;
        filters.category = value;
        saveFilters();
        reload();
      },
    })),
  );
}

function filterBar() {
  const genreOptions = Object.fromEntries(GENRES.map((g) => [g, g]));
  const tags = el('input', { type: 'text', value: filters.excludeTags.join(', '), placeholder: '예: 사망, 유혈 (쉼표로 구분)', 'aria-label': '안 볼 지뢰 태그', enterkeyhint: 'done' });
  const applyTags = () => {
    const next = parseTags(tags.value);
    tags.value = next.join(', ');
    if (next.join() === filters.excludeTags.join()) return;
    filters.excludeTags = next;
    saveFilters();
    reload();
  };
  tags.addEventListener('change', applyTags);
  tags.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); tags.blur(); } });

  const ai = el('input', { type: 'checkbox', checked: filters.hideAi });
  ai.addEventListener('change', () => {
    filters.hideAi = ai.checked;
    saveFilters();
    reload();
  });

  const count = activeFilterCount();
  const reset = count ? el('button', { class: 'btn small ghost', type: 'button', text: '거르기 모두 풀기', onclick: () => {
    Object.assign(filters, { format: '', genre: '', excludeTags: [], hideAi: false });
    saveFilters();
    reload();
  } }) : null;

  return el('details', { class: 'filters panel', open: openFilters },
    el('summary', {},
      el('span', { text: '거르기' }),
      count ? el('span', { class: 'count-dot', text: `${count}개 적용 중` }) : el('span', { class: 'summary-hint', text: '형식·장르·지뢰 태그' }),
    ),
    el('div', { class: 'filter-grid' },
      labeled('형식', select('형식', FORMATS, 'format')),
      labeled('장르', select('장르', genreOptions, 'genre')),
    ),
    labeled('이 지뢰 태그가 붙은 작품 빼기', tags),
    el('label', { class: 'check' }, ai, el('span', { text: 'AI로 만든 표지 이미지 숨기기' })),
    reset,
  );
}

function labeled(label, control) {
  return el('label', { class: 'field' }, el('span', { class: 'field-label', text: label }), control);
}

/** 거르기 패널 안의 설정 개수 (분류 탭은 따로 보이니 빼고 셈) */
function activeFilterCount() {
  return [filters.format, filters.genre, filters.excludeTags.length, filters.hideAi].filter(Boolean).length;
}

function hasActiveFilter() {
  return Boolean(filters.category || filters.format || filters.genre || filters.excludeTags.length || filters.hideAi);
}

/** 표지가 없거나 못 불러올 때: 제목 첫 글자로 만든 자리 */
function thumbPlaceholder(w, note) {
  return el('div', { class: `work-thumb empty cat-${w.category}`, 'aria-hidden': 'true' },
    el('span', { class: 'thumb-letter', text: Array.from(w.title ?? '?')[0] ?? '?' }),
    note ? el('span', { class: 'thumb-note', text: note }) : null,
  );
}

function workThumb(w) {
  const src = api.coverUrl(w.cover_path);
  if (!src) return thumbPlaceholder(w);
  if (filters.hideAi && w.cover_source === 'ai') return thumbPlaceholder(w, 'AI 표지 숨김');
  const img = el('img', { class: 'work-thumb', src, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
  img.addEventListener('error', () => img.replaceWith(thumbPlaceholder(w)), { once: true });
  return img;
}

function workCard(w) {
  const genres = (w.genres ?? []).join(' · ');
  return el('li', {},
    el('a', { class: 'work-card', href: `read.html?id=${w.id}` },
      workThumb(w),
      el('div', { class: 'work-info' },
        el('div', { class: 'badges' },
          el('span', { class: `badge cat-${w.category}`, text: CATEGORIES[w.category] ?? '' }),
          el('span', { class: 'badge soft', text: FORMATS[w.format] ?? '' }),
          w.cover_source === 'ai' && w.cover_path && !filters.hideAi ? el('span', { class: 'badge soft', text: `표지 ${COVER_SOURCES.ai}` }) : null,
        ),
        el('strong', { class: 'work-title', text: w.title }),
        el('span', { class: 'work-author', text: `${w.author?.nickname ?? '알 수 없음'}${genres ? ` · ${genres}` : ''}` }),
        w.summary ? el('p', { class: 'work-summary', text: w.summary }) : null,
        w.warnings?.length ? el('p', { class: 'work-warn', text: `⚠ ${w.warnings.join(', ')}` }) : null,
      ),
    ),
  );
}

/** 불러오는 동안 보여 줄 빈 카드 */
function skeletons(n = 3) {
  return Array.from({ length: n }, () => el('li', { class: 'skeleton', 'aria-hidden': 'true' },
    el('div', { class: 'work-card' }, el('div', { class: 'work-thumb empty' }),
      el('div', { class: 'work-info' }, el('i', { class: 'bar short' }), el('i', { class: 'bar' }), el('i', { class: 'bar mid' }))),
  ));
}

const list = el('ul', { class: 'work-list' });
const status = el('p', { class: 'empty-state', 'aria-live': 'polite' });
const more = el('button', { class: 'btn', type: 'button', text: '더 보기', hidden: true, onclick: () => loadPage() });
let filterNode = null;
let tabsNode = null;

async function loadPage() {
  more.hidden = true;
  status.textContent = '';
  const loading = skeletons(page === 0 ? 3 : 1);
  list.append(...loading);
  try {
    const rows = await api.listWorks(filters, { page, pageSize: PAGE_SIZE });
    loading.forEach((n) => n.remove());
    list.append(...rows.map(workCard));
    page += 1;
    more.hidden = rows.length < PAGE_SIZE;
    status.textContent = list.childElementCount ? '' : (hasActiveFilter() ? '조건에 맞는 작품이 없어요. 거르기를 바꿔 보세요.' : '아직 올라온 작품이 없어요. 첫 작품을 올려 보세요!');
  } catch (e) {
    loading.forEach((n) => n.remove());
    status.textContent = e.message;
    more.hidden = false;
    more.textContent = '다시 시도';
  }
}

function reload() {
  page = 0;
  list.replaceChildren();
  openFilters = filterNode.open;
  const fresh = filterBar();
  filterNode.replaceWith(fresh);
  filterNode = fresh;
  const tabs = categoryTabs();
  tabsNode.replaceWith(tabs);
  tabsNode = tabs;
  more.textContent = '더 보기';
  loadPage();
}

async function start() {
  if (!api.getClient()) {
    app.replaceChildren(siteHeader(null), el('main', { class: 'site-main' },
      el('p', { class: 'form-error', text: '서버에 연결할 수 없어요. 인터넷 연결을 확인하고 새로고침해 주세요.' }),
      el('a', { class: 'btn', href: 'read.html?story=sample', text: '예제 작품 읽어 보기' }),
    ));
    return;
  }
  filterNode = filterBar();
  tabsNode = categoryTabs();
  const header = siteHeader(null);
  app.replaceChildren(header, el('main', { class: 'site-main' },
    inAppNotice({ reason: '읽기는 괜찮지만, 로그인이나 읽은 기록 저장이 안 될 수 있어요.' }),
    el('h1', { class: 'screen-title', text: '작품 둘러보기' }),
    tabsNode,
    filterNode,
    list,
    status,
    more,
    el('a', { class: 'sample-link', href: 'read.html?story=sample' },
      el('strong', { text: '처음 오셨나요?' }),
      el('span', { text: '선택지로 결말이 바뀌는 예제 작품을 먼저 읽어 보세요 →' })),
  ));
  loadPage();
  // 로그인 상태는 늦게 와도 되니 나중에 위쪽 바만 바꿈
  api.getMe().then((me) => header.replaceWith(siteHeader(me))).catch(() => {});
}

start();
