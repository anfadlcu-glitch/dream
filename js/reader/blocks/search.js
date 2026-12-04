/**
 * 검색 화면: 검색어가 한 글자씩 입력되고 결과가 나와요 (특정 서비스가 아닌 일반 검색창)
 * { type: 'search', query: '윤하루 전학', results: [{ title, text }] }
 */
import { el } from '../dom.js';

export async function drawSearch(block, ctx) {
  const query = ctx.text(block.query ?? '');
  const field = el('span', { class: 'sr-query' });
  const results = el('ol', { class: 'sr-results' });
  const box = el('section', { class: 'b-search', 'aria-label': `검색: ${query}` },
    el('div', { class: 'sr-bar' }, el('span', { class: 'sr-icon', 'aria-hidden': 'true', text: '🔎' }), field),
    results,
  );
  ctx.append(box);

  const animate = !ctx.instant && !ctx.reduceMotion;
  if (animate) {
    field.classList.add('typing');
    let shown = '';
    for (const ch of Array.from(query)) {
      shown += ch;
      field.textContent = shown;
      await ctx.wait(70);
    }
    field.classList.remove('typing');
    await ctx.wait(350);
  }
  field.textContent = query;
  const list = (Array.isArray(block.results) ? block.results : []).filter((r) => r?.title || r?.text);
  results.append(...(list.length ? list : [{ title: '검색 결과가 없습니다.' }]).map((r) => el('li', { class: animate ? 'enter' : '' },
    el('strong', { class: 'sr-title', text: ctx.text(r.title ?? '') }),
    r.text ? el('p', { class: 'sr-text', text: ctx.text(r.text) }) : null,
  )));
  ctx.scroll();
}
