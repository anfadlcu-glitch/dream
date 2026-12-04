/**
 * 첫 화면: 검색 · 분류 탭 · 인기 태그 · 정렬 · 거르기 · 작품 목록
 *
 * 거르기 설정(분류·형식·장르·지뢰 태그·AI 이미지·정렬)은 이 브라우저에 저장돼요.
 * 검색어와 원작은 주소에 붙어서(?q=…, ?fandom=…) 그대로 공유할 수 있어요.
 */
import { el } from '../reader/dom.js';
import { createStorage } from '../engine/storage.js';
import { CATEGORIES, FORMATS, GENRES, COVER_SOURCES } from './catalog.js';
import { parseTags, searchTerm, normalizeFandom } from './validate.js';
import { siteHeader, inAppNotice } from './header.js';
import * as api from './api.js';

// 예전 주소(index.html?story=...)로 들어오면 독자 화면으로 보냄
const params = new URLSearchParams(location.search);
if (params.has('story') || params.has('id')) location.replace(`read.html${location.search}`);

const app = document.getElementById('app');
const storage = createStorage();
const PAGE_SIZE = 20;
const SAVED_KEYS = ['category', 'format', 'genre', 'excludeTags', 'hideAi', 'sort'];
const filters = {
  category: '', format: '', genre: '', excludeTags: [], hideAi: false, sort: 'new',
  ...pick(storage.get('filters', {}), SAVED_KEYS),
  q: searchTerm(params.get('q')),
  fandom: normalizeFandom(params.get('fandom')).slice(0, 50),
};
let page = 0;
let openFilters = false; // 거르기 패널을 펼쳐 둔 상태인지 (다시 그려도 유지)
let tags = null; // 인기 태그 (한 번만 불러옴)

function pick(obj, keys) {
  return Object.fromEntries(keys.filter((k) => obj?.[k] !== undefined).map((k) => [k, obj[k]]));
}

/** 바꾸고 → 저장하고 → 주소 갱신하고 → 목록 다시 불러오기 */
function update(changes) {
  Object.assign(filters, changes);
  storage.set('filters', pick(filters, SAVED_KEYS));
  const url = new URL(location.href);
  for (const key of ['q', 'fandom']) {
    if (filters[key]) url.searchParams.set(key, filters[key]);
    else url.searchParams.delete(key);
  }
  history.replaceState(null, '', url);
  reload();
}

// ── 위쪽 부품들 ──
function searchBox() {
  const input = el('input', { type: 'search', value: filters.q, placeholder: '제목·원작 검색', 'aria-label': '제목이나 원작으로 검색', enterkeyhint: 'search', maxlength: 30, autocomplete: 'off' });
  const form = el('form', { class: 'search', role: 'search' },
    el('span', { class: 'search-icon', 'aria-hidden': 'true', text: '🔍' }),
    input,
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    input.blur(); // 휴대폰 키보드 내리기
    update({ q: searchTerm(input.value) });
  });
  return form;
}

function categoryTabs() {
  const options = [['', '전체'], ...Object.entries(CATEGORIES)];
  return el('div', { class: 'chip-row', role: 'tablist', 'aria-label': '분류' },
    options.map(([value, label]) => el('button', {
      class: 'chip', type: 'button', role: 'tab', 'aria-selected': String(filters.category === value), text: label,
      onclick: () => filters.category !== value && update({ category: value }),
    })),
  );
}

/** 인기 태그: 누르면 그 원작·장르만, 한 번 더 누르면 풀기 */
function tagRow() {
  if (!tags?.length) return null;
  return el('section', { class: 'tag-section', 'aria-label': '인기 태그' },
    el('h2', { class: 'mini-title', text: '인기 태그' }),
    el('div', { class: 'chip-row tags-row' },
      tags.map((t) => {
        const key = t.kind === 'fandom' ? 'fandom' : 'genre';
        const on = filters[key] === t.tag;
        return el('button', {
          class: `chip tag-chip ${t.kind}`, type: 'button', 'aria-pressed': String(on),
          onclick: () => update({ [key]: on ? '' : t.tag }),
        }, `#${t.tag}`, el('span', { class: 'tag-count', text: String(t.works) }));
      }),
    ),
  );
}

/** 지금 적용된 검색·원작·장르를 보여 주고 ✕로 풀기 */
function activeBar() {
  const items = [
    filters.q && ['q', `검색: ${filters.q}`],
    filters.fandom && ['fandom', `원작: ${filters.fandom}`],
    filters.genre && ['genre', `장르: ${filters.genre}`],
    filters.format && ['format', `형식: ${FORMATS[filters.format]}`],
  ].filter(Boolean);
  if (!items.length) return null;
  return el('div', { class: 'active-bar' },
    items.map(([key, label]) => el('button', { class: 'active-chip', type: 'button', 'aria-label': `${label} 풀기`, onclick: () => update({ [key]: '' }) },
      el('span', { text: label }), el('span', { 'aria-hidden': 'true', text: '✕' }))),
  );
}

function sortTabs() {
  return el('div', { class: 'segmented', role: 'radiogroup', 'aria-label': '정렬' },
    [['new', '새로운 순'], ['popular', '많이 읽힌 순']].map(([value, label]) => el('button', {
      type: 'button', role: 'radio', 'aria-checked': String(filters.sort === value), text: label,
      onclick: () => filters.sort !== value && update({ sort: value }),
    })),
  );
}

function select(label, options, key) {
  const node = el('select', { 'aria-label': label },
    el('option', { value: '', text: '전체' }),
    Object.entries(options).map(([value, text]) => el('option', { value, text })),
  );
  node.value = filters[key] ?? '';
  node.addEventListener('change', () => update({ [key]: node.value }));
  return node;
}

function labeled(label, control) {
  return el('label', { class: 'field' }, el('span', { class: 'field-label', text: label }), control);
}

function filterPanel() {
  const genreOptions = Object.fromEntries(GENRES.map((g) => [g, g]));
  const warnInput = el('input', { type: 'text', value: filters.excludeTags.join(', '), placeholder: '예: 사망, 유혈 (쉼표로 구분)', 'aria-label': '안 볼 지뢰 태그', enterkeyhint: 'done' });
  warnInput.addEventListener('change', () => {
    const next = parseTags(warnInput.value);
    if (next.join() !== filters.excludeTags.join()) update({ excludeTags: next });
  });
  warnInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); warnInput.blur(); } });

  const ai = el('input', { type: 'checkbox', checked: filters.hideAi });
  ai.addEventListener('change', () => update({ hideAi: ai.checked }));

  const count = [filters.format, filters.genre, filters.excludeTags.length, filters.hideAi].filter(Boolean).length;
  const body = el('div', { class: 'filters-body panel', id: 'filters-body', hidden: !openFilters },
    el('div', { class: 'filter-grid' },
      labeled('형식', select('형식', FORMATS, 'format')),
      labeled('장르', select('장르', genreOptions, 'genre')),
    ),
    labeled('이 지뢰 태그가 붙은 작품 빼기', warnInput),
    el('label', { class: 'check' }, ai, el('span', { text: 'AI로 만든 표지 이미지 숨기기' })),
    count ? el('button', { class: 'btn small ghost', type: 'button', text: '거르기 모두 풀기', onclick: () => update({ format: '', genre: '', excludeTags: [], hideAi: false }) }) : null,
  );
  const toggle = el('button', { class: 'filter-toggle', type: 'button', 'aria-expanded': String(openFilters), 'aria-controls': 'filters-body' },
    el('span', { text: '거르기' }), count ? el('span', { class: 'count-dot', text: String(count) }) : null);
  toggle.addEventListener('click', () => {
    openFilters = !openFilters;
    body.hidden = !openFilters;
    toggle.setAttribute('aria-expanded', String(openFilters));
  });
  return { toggle, body };
}

// ── 작품 카드 ──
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
          w.plays ? el('span', { class: 'badge soft', text: `읽음 ${Number(w.plays).toLocaleString('ko-KR')}` }) : null,
        ),
        el('strong', { class: 'work-title', text: w.title }),
        w.fandom ? el('span', { class: 'work-fandom', text: `#${w.fandom}` }) : null,
        el('span', { class: 'work-author', text: [w.author?.nickname ?? '알 수 없음', genres].filter(Boolean).join(' · ') }),
        w.summary ? el('p', { class: 'work-summary', text: w.summary }) : null,
        w.warnings?.length ? el('p', { class: 'work-warn', text: `⚠ ${w.warnings.join(', ')}` }) : null,
      ),
    ),
  );
}

function skeletons(n = 3) {
  return Array.from({ length: n }, () => el('li', { class: 'skeleton', 'aria-hidden': 'true' },
    el('div', { class: 'work-card' }, el('div', { class: 'work-thumb empty' }),
      el('div', { class: 'work-info' }, el('i', { class: 'bar short' }), el('i', { class: 'bar' }), el('i', { class: 'bar mid' }))),
  ));
}

// ── 목록 ──
const list = el('ul', { class: 'work-list' });
const status = el('p', { class: 'empty-state', 'aria-live': 'polite' });
const more = el('button', { class: 'btn', type: 'button', text: '더 보기', hidden: true, onclick: () => loadPage() });
const top = el('div', { class: 'home-top' });

function hasAnyFilter() {
  return Boolean(filters.category || filters.format || filters.genre || filters.fandom || filters.q || filters.excludeTags.length);
}

const tagSlot = el('div', { class: 'tag-slot' });
function fillTags() {
  const row = tagRow();
  tagSlot.replaceChildren(...(row ? [row] : []));
}

function renderTop() {
  const { toggle, body } = filterPanel();
  fillTags();
  top.replaceChildren(...[
    el('h1', { class: 'visually-hidden', text: '작품 둘러보기' }),
    searchBox(),
    categoryTabs(),
    tagSlot,
    el('div', { class: 'list-tools' }, sortTabs(), toggle),
    body,
    activeBar(),
  ].filter(Boolean));
}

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
    more.textContent = '더 보기';
    if (!list.childElementCount) {
      status.textContent = filters.q ? `"${filters.q}"에 맞는 작품이 없어요. 다른 말로 검색해 보세요.`
        : hasAnyFilter() ? '조건에 맞는 작품이 없어요. 위의 ✕를 눌러 조건을 풀어 보세요.'
          : '아직 올라온 작품이 없어요. 첫 작품을 올려 보세요!';
    }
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
  renderTop();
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
  const header = siteHeader(null);
  renderTop();
  app.replaceChildren(header, el('main', { class: 'site-main' },
    inAppNotice({ reason: '읽기는 괜찮지만, 로그인이나 읽은 기록 저장이 안 될 수 있어요.' }),
    top,
    list,
    status,
    more,
    el('div', { class: 'sample-links' },
      el('a', { class: 'sample-link', href: 'read.html?story=sample' },
        el('strong', { text: '처음 오셨나요?' }),
        el('span', { text: '선택지로 결말이 바뀌는 예제 작품 →' })),
      el('a', { class: 'sample-link', href: 'read.html?story=showcase' },
        el('strong', { text: '연출 견본집' }),
        el('span', { text: 'SNS·전화·편지·화면 연출을 한 번에 →' })),
      el('a', { class: 'sample-link', href: 'read.html?story=thriller' },
        el('strong', { text: '스릴러 견본 「사라진 반장」' }),
        el('span', { text: '조사·단서 수첩·CCTV·연타·주사위 →' })),
      el('a', { class: 'sample-link', href: 'read.html?story=romance' },
        el('strong', { text: '로맨스 견본 「여름의 끝에서」' }),
        el('span', { text: '사진·음성·티켓·운명 뽑기·키패드 →' })),
      el('a', { class: 'sample-link', href: 'read.html?story=phone' },
        el('strong', { text: '휴대폰 견본 「새벽 1시 2분의 휴대폰」' }),
        el('span', { text: '잠금 풀기·앱 열기·기억 저장·가운데 팝업 →' })),
    ),
  ));
  loadPage();
  // 인기 태그·로그인 상태는 늦게 와도 되니 따로 불러와서 그 부분만 바꿈
  api.popularTags(12).then((t) => { tags = t; fillTags(); }).catch(() => {});
  api.getMe().then((me) => header.replaceWith(siteHeader(me))).catch(() => {});
}

start();
