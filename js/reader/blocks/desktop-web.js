// 가상 컴퓨터의 인터넷 창: 진짜 검색한 것처럼 검색어가 써지고 결과가 나와요.
// 검색창을 누르면 최근 검색어가 펼쳐지고, 고르면 그 검색 결과로 바뀌어요.
import { el } from '../dom.js';
import { webSearches } from '../../engine/desktop.js?v=3';

const NS = 'http://www.w3.org/2000/svg';
const ICONS = Object.freeze({
  search: ['M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13Z', 'M15.4 15.4L20 20'],
  clock: ['M12 4a8 8 0 1 0 0 16a8 8 0 0 0 0-16Z', 'M12 8v4.4l2.8 1.8'],
  back: ['M14.5 6L8.5 12l6 6'],
  next: ['M9.5 6l6 6l-6 6'],
  reload: ['M18.5 12a6.5 6.5 0 1 1-2-4.7', 'M17.5 4v4h-4'],
  close: ['M7 7l10 10', 'M17 7L7 17'],
});
function icon(name) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'dk-web-icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of ICONS[name]) {
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

/**
 * @param {string} text  이름을 바꿔 넣은 기록 글
 * @param {any} ctx
 * @param {{ highlighted: (text: string) => any[], onTitle: (title: string) => void }} tools
 */
export function drawWebSearch(text, ctx, { highlighted, onTitle }) {
  const { engine, searches, hasResults } = webSearches(text);
  if (!searches.length) return null;
  const address = el('span', { class: 'dk-web-address' });
  const query = el('span', { class: 'dk-web-query' });
  const box = el('button', { class: 'dk-web-box', type: 'button', 'aria-expanded': 'false' }, query, icon('search'));
  const page = el('div', { class: 'dk-web-page', 'aria-live': 'polite' });
  const root = el('div', { class: 'dk-web' },
    el('div', { class: 'dk-web-bar', 'aria-hidden': 'true' }, icon('back'), icon('next'), icon('reload'), address),
    el('div', { class: 'dk-web-head' }, el('strong', { class: 'dk-web-logo', text: engine }), box),
    page);
  let current = 0;
  let timer = 0;

  /** 최근 검색어: 새로 찾은 것이 위 */
  const recent = () => el('section', { class: 'dk-web-recent' },
    el('h4', { text: '최근 검색어' }),
    el('ul', {}, searches.map((search, i) => ({ search, i })).reverse().map(({ search, i }) => {
      const row = [icon('clock'), el('span', { text: search.query })];
      return el('li', {}, hasResults
        ? el('button', { type: 'button', 'aria-current': i === current ? 'true' : null, onclick: () => { go(i); box.focus({ preventScroll: true }); } }, row)
        : el('span', { class: 'dk-web-row' }, row));
    })));

  const results = ({ query: words, suggest, results: found }) => [
    el('div', { class: 'dk-web-tabs', 'aria-hidden': 'true' }, ['전체', '이미지', '뉴스', '지도', '쇼핑'].map((tab, i) => el('span', { class: i ? null : 'on', text: tab }))),
    suggest ? el('p', { class: 'dk-web-suggest' }, '이것을 찾으셨나요? ', el('b', { text: suggest })) : null,
    found.length
      ? el('ol', { class: 'dk-web-results' }, found.map((r) => el('li', {},
        r.source ? el('span', { class: 'dk-web-source', text: r.source }) : null,
        el('strong', { class: 'dk-web-title' }, highlighted(r.title)),
        r.summary ? el('p', {}, highlighted(r.summary)) : null)))
      : el('div', { class: 'dk-web-none' }, el('p', {}, el('b', { text: `'${words}'` }), '에 대한 검색결과가 없습니다.'),
        el('ul', {}, ['단어의 철자가 정확한지 확인해 보세요.', '검색어의 단어 수를 줄이거나 더 일반적인 말로 바꿔 보세요.'].map((tip) => el('li', { text: tip })))),
    searches.length > 1 ? recent() : null,
  ].filter(Boolean);

  const label = () => box.setAttribute('aria-label', `검색창: ${searches[current].query}. 누르면 최근 검색어`);
  const paint = () => {
    query.textContent = searches[current].query;
    page.replaceChildren(...results(searches[current]));
    if (root.parentElement) root.parentElement.scrollTop = 0;
  };
  /** 검색어가 한 글자씩 써진 뒤 결과가 떠요 */
  function go(index) {
    clearTimeout(timer);
    current = index;
    const words = searches[index].query;
    box.setAttribute('aria-expanded', 'false');
    label();
    address.textContent = `${engine}/검색?q=${words}`;
    onTitle(`${words} - ${engine}`);
    if (ctx.reduceMotion) return paint();
    const chars = Array.from(words);
    let at = 0;
    query.textContent = '';
    page.replaceChildren(el('div', { class: 'dk-web-loading', 'aria-hidden': 'true' }, el('i'), el('i'), el('i')));
    root.classList.add('is-typing');
    const type = () => {
      if (at && !root.isConnected) return;
      if (at < chars.length) {
        query.textContent += chars[at++];
        timer = setTimeout(type, Math.max(28, Math.min(75, 900 / chars.length)));
      } else timer = setTimeout(() => { root.classList.remove('is-typing'); paint(); }, 280);
    };
    timer = setTimeout(type, 160);
  }
  ctx.onDispose?.(() => clearTimeout(timer));

  if (!hasResults) {
    // 결과를 안 적은 기록: 검색창과 최근 검색어만
    box.disabled = true;
    query.textContent = '검색어를 입력해 주세요';
    query.classList.add('empty');
    address.textContent = engine;
    page.append(recent());
    return root;
  }
  box.addEventListener('click', () => {
    if (root.classList.contains('is-typing')) { clearTimeout(timer); root.classList.remove('is-typing'); return paint(); }
    const opened = box.getAttribute('aria-expanded') === 'true';
    box.setAttribute('aria-expanded', String(!opened));
    if (opened) paint();
    else page.replaceChildren(recent());
  });
  go(0);
  return root;
}
