/**
 * 조사하기: 여러 곳을 독자가 원하는 순서로 눌러 조사. 모두 조사하면 「계속」
 * { type: 'investigate', prompt?, spots: [{ name: '책상', text: '서랍이 잠겨 있다.', effects? }] }
 * 엔진에서는 선택지 하나짜리(0번 = 조사 끝)처럼 다뤄서 세이브·검사가 그대로 돼요.
 */
import { el } from '../dom.js';

export function drawInvestigate(block, ctx) {
  const spots = (Array.isArray(block.spots) ? block.spots : []).filter((s) => String(s?.name ?? '').trim());
  const box = el('section', { class: 'b-investigate', 'aria-label': '조사하기' },
    el('p', { class: 'iv-prompt', text: block.prompt ? ctx.text(block.prompt) : '조사할 곳을 모두 눌러 보세요' }),
  );
  const notes = el('div', { class: 'iv-notes', 'aria-live': 'polite' });
  const note = (s) => el('div', { class: `iv-note${ctx.instant ? '' : ' enter'}` },
    el('strong', { text: ctx.text(s.name) }),
    el('p', { text: ctx.text(s.text ?? '') }),
  );

  if (ctx.chosen !== undefined) {
    notes.append(...spots.map(note));
    box.append(notes);
    ctx.append(box);
    return 1;
  }
  if (!spots.length) {
    ctx.append(box);
    return 0;
  }

  const list = el('div', { class: 'iv-spots' });
  const progress = el('small', { class: 'iv-progress' });
  const done = el('button', { class: 'btn primary iv-done', type: 'button', text: '조사 끝 → 계속', hidden: true });
  const seen = new Set();
  const update = () => {
    progress.textContent = `조사 ${seen.size} / ${spots.length}`;
    done.hidden = seen.size < spots.length;
  };
  spots.forEach((s, i) => {
    const button = el('button', { class: 'iv-spot', type: 'button', 'aria-pressed': 'false' },
      el('span', { class: 'iv-mark', 'aria-hidden': 'true', text: '?' }),
      ctx.text(s.name),
    );
    button.addEventListener('click', () => {
      if (seen.has(i)) return;
      seen.add(i);
      button.classList.add('checked');
      button.setAttribute('aria-pressed', 'true');
      button.querySelector('.iv-mark').textContent = '✓';
      notes.append(note(s));
      update();
      ctx.scroll();
      if (seen.size === spots.length) done.focus({ preventScroll: true });
    });
    list.append(button);
  });
  done.addEventListener('click', () => {
    done.disabled = true;
    for (const b of list.querySelectorAll('button')) b.disabled = true;
    done.hidden = true;
    ctx.onChoose(0);
  });
  update();
  box.append(list, progress, notes, done);
  ctx.append(box);
  list.querySelector('button')?.focus({ preventScroll: true });
  return 1;
}
