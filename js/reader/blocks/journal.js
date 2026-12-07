// [일지]: 탭하면 연필이 움직이며 손글씨로 써지는 노트.
// 같은 이름의 노트를 전에 썼다면, 먼저 그 장(어제 장)이 보이고 탭하면 넘어간 뒤 오늘 장을 써요.
// ~~지운 말~~ 은 쓰고 나서 줄이 그어지고, 눈물: 2 는 쓰는 도중 눈물이 떨어져 글씨가 번져요.
import { el } from '../dom.js';
import { ensureReaderFont } from '../font-options.js';
import { JOURNAL_HANDS, journalSegments, journalTearSpots, journalPlainText } from '../../engine/journal.js?v=tears1';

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

/**
 * 잉크 한 장을 한 글자씩 채우는 도구. 지운 줄과 눈물 자국도 같은 순서로 놓아요.
 * @param {HTMLElement} ink
 * @param {string} text
 * @param {number} tears
 */
function inkWriter(ink, text, tears) {
  const segments = journalSegments(text);
  const chars = segments.flatMap((seg, s) => Array.from(seg.text).map((char) => ({ char, s })));
  const spots = new Set(journalTearSpots(chars.map((c) => c.char).join(''), tears));
  const caret = el('span', { class: 'journal-caret', 'aria-hidden': 'true' });
  const nodes = segments.map((seg) => {
    const node = document.createTextNode('');
    return seg.strike ? { node, wrap: el('span', { class: 'journal-strike' }, node) } : { node, wrap: node };
  });
  ink.append(caret);
  let at = 0;
  let opened = -1;
  /** @returns {{ char: string, struck: boolean, tear: HTMLElement | null } | null} */
  const step = (animate = true) => {
    if (at >= chars.length) return null;
    const { char, s } = chars[at];
    if (s !== opened) {
      opened = s;
      ink.insertBefore(nodes[s].wrap, caret);
    }
    nodes[s].node.data += char;
    at++;
    const segEnd = at >= chars.length || chars[at].s !== s;
    const struck = segEnd && segments[s].strike;
    if (struck) {
      const wrap = /** @type {HTMLElement} */ (nodes[s].wrap);
      wrap.classList.add(animate ? 'is-striking' : 'is-struck');
    }
    let tear = null;
    if (spots.has(at - 1)) {
      tear = el('span', { class: `journal-tear${animate ? ' is-falling' : ''}`, 'aria-hidden': 'true' });
      ink.insertBefore(tear, caret);
    }
    return { char, struck, tear };
  };
  const rest = () => { while (step(false)); caret.remove(); };
  return { caret, chars, step, rest, done: () => at >= chars.length };
}

export function drawJournal(block, ctx) {
  const text = ctx.text(block.text ?? '');
  const date = ctx.text(block.date ?? '');
  const book = ctx.text(block.book || '일지');
  const tears = Number(block.tears) || 0;
  const ink = el('p', { class: 'journal-ink' });
  const today = page('today', date, ink);
  const card = el('section', { class: 'b-journal', 'data-flip': block.flip === 'up' ? 'up' : 'left', 'aria-label': `${book} ${date}`.trim() });
  const head = el('header', { class: 'journal-head' }, el('span', { class: 'journal-book-name', text: book }));
  const writer = inkWriter(ink, text, tears);

  if (ctx.instant) {
    writer.rest();
    card.append(head, el('div', { class: 'journal-stack' }, today));
    ctx.append(card);
    return 1;
  }

  const prev = ctx.journal?.(block.book || '일지');
  const still = Boolean(ctx.reduceMotion || ctx.readAll || ctx.skipping?.() ||
    globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const pencil = pencilIcon();
  ink.setAttribute('aria-hidden', 'true');
  today.append(pencil);
  const spoken = el('p', { class: 'visually-hidden journal-spoken', 'aria-live': 'polite' });
  const stack = el('div', { class: 'journal-stack', role: 'button', tabindex: '0' }, today);
  let older = null;
  if (prev && typeof prev.text === 'string') {
    const olderInk = el('p', { class: 'journal-ink' });
    inkWriter(olderInk, ctx.text(prev.text), Number(prev.tears) || 0).rest();
    older = page('older', ctx.text(prev.date ?? ''), olderInk);
    stack.append(older);
    // 지난 장에 누가 몰래 남긴 낙서 (오늘 일지 블록에 적어 둔 것)
    const doodles = Array.isArray(block.doodles) ? block.doodles : [];
    for (const doodle of doodles) {
      const hand = JOURNAL_HANDS.includes(doodle.hand) ? doodle.hand : 'loose';
      if (HAND_FONTS[hand]) ensureReaderFont(HAND_FONTS[hand]);
      older.append(el('p', { class: 'journal-doodle', 'data-hand': hand, text: ctx.text(doodle.text ?? '') }));
    }
    if (doodles.length) spoken.textContent = `지난 장에 누가 적어 둔 글: ${doodles.map((d) => ctx.text(d.text ?? '')).join(' / ')}`;
  }
  const hint = el('p', { class: 'journal-hint', 'aria-live': 'polite' });
  const done = el('button', { class: 'journal-done', type: 'button', text: '계속 읽기', hidden: true });
  card.append(head, stack, hint, spoken, done);
  card.addEventListener('click', (event) => event.stopPropagation());

  let stage = older ? 'older' : 'blank';
  let timer = 0;
  let scratchAt = 0;
  const stop = ctx.onDispose?.(() => clearTimeout(timer));

  const label = () => {
    hint.textContent = stage === 'older' ? '탭해서 지난 장 넘기기'
      : stage === 'blank' ? '탭해서 오늘 장 쓰기'
        : stage === 'writing' ? '탭하면 바로 다 써요' : '';
    stack.setAttribute('aria-label', hint.textContent || `${book} 다 썼어요`);
  };
  const movePencil = () => {
    const box = today.getBoundingClientRect();
    const spot = writer.caret.getBoundingClientRect();
    today.style.setProperty('--pen-x', `${Math.round(spot.left - box.left)}px`);
    today.style.setProperty('--pen-y', `${Math.round(spot.top - box.top)}px`);
  };
  const finish = () => {
    clearTimeout(timer);
    writer.rest();
    card.classList.remove('journal-writing');
    card.classList.add('journal-written');
    stage = 'done';
    spoken.textContent = journalPlainText(text);
    label();
    stack.removeAttribute('tabindex');
    stack.removeAttribute('role');
    done.hidden = false;
    if (!still) done.focus({ preventScroll: true });
    ctx.scroll?.();
  };
  const pace = journalPace(writer.chars.length);
  const write = () => {
    if (!card.isConnected) return;
    const wrote = writer.step(true);
    if (!wrote) return finish();
    movePencil();
    const now = performance.now();
    if (wrote.tear) {
      ctx.thrillerSound?.('tear-drop');
      timer = setTimeout(write, pace * 14);
      return;
    }
    if (wrote.char.trim() && now - scratchAt > SCRATCH_EVERY_MS) {
      scratchAt = now;
      ctx.thrillerSound?.('pencil-scratch');
    }
    const wait = wrote.struck ? pace * 16 : wrote.char === '\n' ? pace * 5 : /[.,!?…]/.test(wrote.char) ? pace * 3 : pace;
    timer = setTimeout(write, wait);
  };
  const startWriting = () => {
    if (still || !writer.chars.length) return finish();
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
