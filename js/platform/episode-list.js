/**
 * 작품 상세의 회차 목록: 회차 번호 + 제목 + 올린 날짜·글자 수 + 읽음 표시,
 * 1화부터/최신화부터 바꾸기, 10개씩 접기. 글은 전부 textContent로만 넣어요.
 */
import { el } from '../reader/dom.js';
import { episodeOwnTitle, episodeDate } from '../engine/episode-reads.js?v=ep1';
import { statusBadge } from './work-status.js?v=st1';

const PAGE = 10;

/**
 * @param {{ rows: {id:string,no:number,title?:string,chars?:number,date?:string}[], serial: boolean, completed: boolean,
 *   readIds: Set<string>, currentId?: string|null, resumeIds?: Set<string>, hrefFor: (row) => string }} opts
 */
export function episodeSection({ rows, serial, completed, readIds, currentId = null, resumeIds = new Set(), hrefFor }) {
  let order = 'asc';
  let shown = PAGE;
  const latestId = serial && !completed ? rows.at(-1)?.id : null;
  const list = el('ol', { class: 'ep-list' });
  const more = el('button', { class: 'ep-more', type: 'button', onclick: () => { shown += PAGE; draw(); } });
  const sortBtn = (value, text) => el('button', { class: 'ep-sort-btn', type: 'button', 'aria-pressed': String(order === value), text,
    onclick: () => { order = value; shown = PAGE; draw(); } });
  const sort = el('div', { class: 'ep-sort', role: 'group', 'aria-label': '회차 순서' });

  function item(row) {
    const own = episodeOwnTitle(row.title, row.no);
    const resume = resumeIds.has(row.id);
    const read = readIds.has(row.id) && !resume;
    const meta = [episodeDate(row.date), row.chars ? `${Number(row.chars).toLocaleString('ko-KR')}자` : ''].filter(Boolean).join(' · ');
    return el('li', { class: `ep-item${read ? ' is-read' : ''}${row.id === currentId ? ' is-current' : ''}` },
      el('a', { class: 'ep-row', href: hrefFor(row), 'aria-current': row.id === currentId ? 'true' : null },
        el('span', { class: 'ep-main' },
          el('span', { class: 'ep-head' },
            el('b', { class: 'ep-no', text: `${row.no}화` }),
            own ? el('span', { class: 'ep-title', text: own }) : null),
          meta || read || resume ? el('span', { class: 'ep-meta' },
            meta ? el('span', { text: meta }) : null,
            resume ? el('span', { text: '이어 읽기' }) : read ? el('span', { class: 'ep-read', text: '읽음' }) : null) : null),
        row.id === latestId ? el('span', { class: 'ep-badge', text: '최신' }) : null));
  }

  function draw() {
    sort.replaceChildren(sortBtn('asc', '1화부터'), sortBtn('desc', '최신화부터'));
    const ordered = order === 'asc' ? rows : [...rows].reverse();
    list.replaceChildren(...ordered.slice(0, shown).map(item));
    const rest = ordered.length - shown;
    more.hidden = rest <= 0;
    more.textContent = `회차 더 보기 (${Math.max(rest, 0)})`;
  }
  draw();

  const heading = el('h2', { class: 'section-label ep-label' }, `회차 ${rows.length}`, serial ? statusBadge(completed ? 'complete' : 'ongoing') : null);
  return el('section', { id: 'episodes', class: 'ep-section', 'aria-label': '회차 목록' },
    el('div', { class: 'ep-top' }, heading, rows.length > 1 ? sort : null),
    list, more);
}
