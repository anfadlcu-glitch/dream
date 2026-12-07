// [일지]: 탭하면 연필이 움직이며 손글씨로 써지는 노트.
// 같은 이름의 노트를 전에 썼다면, 먼저 그 장(어제 장)이 보이고 탭하면 넘어간 뒤 오늘 장을 써요.
import { el } from '../dom.js';
import { ensureReaderFont } from '../font-options.js';
import { JOURNAL_HANDS } from '../../engine/journal.js';

/** 낙서 글씨마다 필요한 글꼴 (사이트에 있는 OFL 글꼴만) */
const HAND_FONTS = { loose: 'scribble', round: 'roundplay' };

const NS = 'http://www.w3.org/2000/svg';
const FLIP_MS = 620;
const SCRATCH_EVERY_MS = 720;

function pencilIcon() {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'journal-pencil');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of ['M3 21l2.4-6.6L16.8 3a2 2 0 0 1 2.8 0l1.4 1.4a2 2 0 0 1 0 2.8L9.6 18.6Z', 'M14.6 5.2l4.2 4.2', 'M5.4 14.4l4.2 4.2']) {
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

function page(kind, date, ink) {
  return el('div', { class: `journal-page journal-${kind}` },
    el('p', { class: 'journal-date', text: date || ' ' }),
    ink);
}

/** 한 글자씩 쓰는 간격: 짧은 글은 천천히, 긴 글도 4초 안팎에 끝나게 */
export function journalPace(length) {
  return Math.max(26, Math.min(70, Math.round(3800 / Math.max(1, length))));
}

export function drawJournal(block, ctx) {
  const text = ctx.text(block.text ?? '');
  const date = ctx.text(block.date ?? '');
  const book = ctx.text(block.book || '일지');
  const ink = el('p', { class: 'journal-ink' });
  const today = page('today', date, ink);
  const card = el('section', { class: 'b-journal', 'data-flip': block.flip === 'up' ? 'up' : 'left', 'aria-label': `${book} ${date}`.trim() });
  const head = el('header', { class: 'journal-head' }, el('span', { class: 'journal-book-name', text: book }));

  if (ctx.instant) {
    ink.textContent = text;
    card.append(head, el('div', { class: 'journal-stack' }, today));
    ctx.append(card);
    return 1;
  }

  const prev = ctx.journal?.(block.book || '일지');
  const still = Boolean(ctx.reduceMotion || ctx.readAll || ctx.skipping?.() ||
    globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const pencil = pencilIcon();
  const caret = el('span', { class: 'journal-caret', 'aria-hidden': 'true' });
  const written = document.createTextNode('');
  ink.append(written, caret);
  ink.setAttribute('aria-hidden', 'true');
  today.append(pencil);
  const spoken = el('p', { class: 'visually-hidden journal-spoken', 'aria-live': 'polite' });
  const stack = el('div', { class: 'journal-stack', role: 'button', tabindex: '0' }, today);
  let older = null;
  if (prev && typeof prev.text === 'string') {
    older = page('older', ctx.text(prev.date ?? ''), el('p', { class: 'journal-ink', text: ctx.text(prev.text) }));
    // 지난 장에 누가 몰래 남긴 낙서 (오늘 일지 블록에 적어 둔 것)
    const doodles = Array.isArray(block.doodles) ? block.doodles : [];
    for (const doodle of doodles) {
      const hand = JOURNAL_HANDS.includes(doodle.hand) ? doodle.hand : 'loose';
      if (HAND_FONTS[hand]) ensureReaderFont(HAND_FONTS[hand]);
      older.append(el('p', { class: 'journal-doodle', 'data-hand': hand, text: ctx.text(doodle.text ?? '') }));
    }
    if (doodles.length) spoken.textContent = `지난 장에 누가 적어 둔 글: ${doodles.map((d) => ctx.text(d.text ?? '')).join(' / ')}`;
    stack.append(older);
  }
  const hint = el('p', { class: 'journal-hint', 'aria-live': 'polite' });
  const done = el('button', { class: 'journal-done', type: 'button', text: '계속 읽기', hidden: true });
  card.append(head, stack, hint, spoken, done);
  card.addEventListener('click', (event) => event.stopPropagation());

  let stage = older ? 'older' : 'blank';
  let timer = 0;
  let scratchAt = 0;
  let at = 0;
  const chars = Array.from(text);
  const stop = ctx.onDispose?.(() => clearTimeout(timer));

  const label = () => {
    hint.textContent = stage === 'older' ? '탭해서 지난 장 넘기기'
      : stage === 'blank' ? '탭해서 오늘 장 쓰기'
        : stage === 'writing' ? '탭하면 바로 다 써요' : '';
    stack.setAttribute('aria-label', hint.textContent || `${book} 다 썼어요`);
  };
  const movePencil = () => {
    const box = today.getBoundingClientRect();
    const spot = caret.getBoundingClientRect();
    today.style.setProperty('--pen-x', `${Math.round(spot.left - box.left)}px`);
    today.style.setProperty('--pen-y', `${Math.round(spot.top - box.top)}px`);
  };
  const finish = () => {
    clearTimeout(timer);
    written.data = text;
    caret.remove();
    card.classList.remove('journal-writing');
    card.classList.add('journal-written');
    stage = 'done';
    spoken.textContent = text;
    label();
    stack.removeAttribute('tabindex');
    stack.removeAttribute('role');
    done.hidden = false;
    if (!still) done.focus({ preventScroll: true });
    ctx.scroll?.();
  };
  const write = () => {
    if (!card.isConnected) return;
    if (at >= chars.length) return finish();
    written.data += chars[at];
    const char = chars[at++];
    movePencil();
    const now = performance.now();
    if (char.trim() && now - scratchAt > SCRATCH_EVERY_MS) {
      scratchAt = now;
      ctx.thrillerSound?.('pencil-scratch');
    }
    const pace = journalPace(chars.length);
    timer = setTimeout(write, char === '\n' ? pace * 5 : /[.,!?…]/.test(char) ? pace * 3 : pace);
  };
  const startWriting = () => {
    if (still || !chars.length) return finish();
    stage = 'writing';
    card.classList.add('journal-writing');
    label();
    movePencil();
    write();
  };
  const turn = () => {
    stage = 'turning';
    label();
    if (still) {
      older?.remove();
      stage = 'blank';
      return label();
    }
    ctx.thrillerSound?.('paper-unfurl');
    older?.classList.add('journal-turning');
    timer = setTimeout(() => {
      older?.remove();
      stage = 'blank';
      label();
    }, FLIP_MS);
  };
  const act = () => {
    if (stage === 'older') turn();
    else if (stage === 'blank') startWriting();
    else if (stage === 'writing') finish();
  };
  stack.addEventListener('click', act);
  stack.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    act();
  });
  done.addEventListener('click', () => {
    if (done.disabled) return;
    done.disabled = true;
    done.remove();
    stop?.();
    ctx.onChoose(0);
  });

  label();
  ctx.append(card);
  return 1;
}
