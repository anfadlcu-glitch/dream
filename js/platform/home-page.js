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

function saveFilters() {
  storage.set('filters', filters);
}

function select(label, options, key) {
  const node = el('select', { 'aria-label': label },
    el('option', { value: '', text: `${label}: 전체` }),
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

function filterBar() {
  const genreOptions = Object.fromEntries(GENRES.map((g) => [g, g]));
  const tags = el('input', { type: 'text', value: filters.excludeTags.join(', '), placeholder: '예: 사망, 유혈 (쉼표로 구분)', 'aria-label': '안 볼 지뢰 태그' });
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

  return el('details', { class: 'filters panel', open: hasActiveFilter() },
    el('summary', { text: hasActiveFilter() ? '거르기 (적용 중)' : '거르기' }),
    el('div', { class: 'filter-grid' },
      select('분류', CATEGORIES, 'category'),
      select('형식', FORMATS, 'format'),
      select('장르', genreOptions, 'genre'),
    ),
    el('label', { class: 'field' }, el('span', { class: 'field-label', text: '이 지뢰 태그가 붙은 작품 빼기' }), tags),
    el('label', { class: 'check' }, ai, el('span', { text: 'AI로 만든 표지 이미지 숨기기' })),
  );
}

function hasActiveFilter() {
  return Boolean(filters.category || filters.format || filters.genre || filters.excludeTags.length || filters.hideAi);
}

function workCard(w) {
  const src = api.coverUrl(w.cover_path);
  const hidden = src && filters.hideAi && w.cover_source === 'ai';
  return el('li', {},
    el('a', { class: 'work-card', href: `read.html?id=${w.id}` },
      src && !hidden
        ? el('img', { class: 'work-thumb', src, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' })
        : el('div', { class: 'work-thumb empty', 'aria-hidden': 'true', text: hidden ? 'AI 표지 숨김' : '📖' }),
      el('div', { class: 'work-info' },
        el('strong', { class: 'work-title', text: w.title }),
        el('span', { class: 'work-author', text: w.author?.nickname ?? '알 수 없음' }),
        el('div', { class: 'badges' },
          el('span', { class: 'badge', text: CATEGORIES[w.category] ?? '' }),
          el('span', { class: 'badge', text: FORMATS[w.format] ?? '' }),
          (w.genres ?? []).slice(0, 3).map((g) => el('span', { class: 'badge soft', text: g })),
          src && !hidden && w.cover_source === 'ai' ? el('span', { class: 'badge soft', text: `표지 ${COVER_SOURCES.ai}` }) : null,
        ),
        w.summary ? el('p', { class: 'work-summary', text: w.summary }) : null,
        w.warnings?.length ? el('p', { class: 'work-warn', text: `⚠ ${w.warnings.join(', ')}` }) : null,
      ),
    ),
  );
}

const list = el('ul', { class: 'work-list' });
const status = el('p', { class: 'hint center', 'aria-live': 'polite' });
const more = el('button', { class: 'btn', type: 'button', text: '더 보기', hidden: true, onclick: () => loadPage() });
let filterNode = null;

async function loadPage() {
  more.hidden = true;
  status.textContent = '불러오는 중…';
  try {
    const rows = await api.listWorks(filters, { page, pageSize: PAGE_SIZE });
    list.append(...rows.map(workCard));
    page += 1;
    more.hidden = rows.length < PAGE_SIZE;
    status.textContent = list.childElementCount ? '' : (hasActiveFilter() ? '조건에 맞는 작품이 없어요. 거르기를 바꿔 보세요.' : '아직 올라온 작품이 없어요. 첫 작품을 올려 보세요!');
  } catch (e) {
    status.textContent = e.message;
    more.hidden = false;
    more.textContent = '다시 시도';
  }
}

function reload() {
  page = 0;
  list.replaceChildren();
  const fresh = filterBar();
  filterNode.replaceWith(fresh);
  filterNode = fresh;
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
  const header = siteHeader(null);
  app.replaceChildren(header, el('main', { class: 'site-main' },
    inAppNotice({ reason: '읽기는 괜찮지만, 로그인이나 읽은 기록 저장이 안 될 수 있어요.' }),
    el('h1', { class: 'screen-title', text: '작품 둘러보기' }),
    filterNode,
    list,
    status,
    more,
    el('p', { class: 'hint center' }, el('a', { href: 'read.html?story=sample', text: '처음이라면 예제 작품부터 읽어 보세요 →' })),
  ));
  loadPage();
  // 로그인 상태는 늦게 와도 되니 나중에 위쪽 바만 바꿈
  api.getMe().then((me) => header.replaceWith(siteHeader(me))).catch(() => {});
}

start();
