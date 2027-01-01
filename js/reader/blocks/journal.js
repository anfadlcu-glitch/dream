// [일지]: 탭하면 연필이 움직이며 손글씨로 써지는 노트.
// 같은 이름의 노트를 전에 썼다면, 먼저 그 장(어제 장)이 보이고 탭하면 넘어간 뒤 오늘 장을 써요.
// ~~지운 말~~ 과 __밑줄 칠 말__ 은 쓰고 나서 줄이 그어지고, 눈물: 2 는 쓰는 도중 눈물이 떨어져 글씨가 번져요.
import { el } from '../dom.js';
import { ensureReaderFont } from '../font-options.js';
import { paper3dOk, paintDom, ruleLines, clipOf, turnLeaf, mirrored } from '../gl/paper3d.js?v=fxs3';
import { JOURNAL_HANDS, journalSegments, journalTearSpots, journalPlainText } from '../../engine/journal.js?v=ul1';

/** 낙서 글씨마다 필요한 글꼴 (사이트에 있는 OFL 글꼴만) */
const HAND_FONTS = { loose: 'scribble', round: 'roundplay' };

const NS = 'http://www.w3.org/2000/svg';
const FLIP_MS = 620;
const TEAR_LAND_MS = 230;
const TEAR_SETTLE_MS = 520;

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

function page(kind, date, ink, book, team) {
  return el('div', { class: `journal-page journal-${kind}` },
    el('header', { class: 'journal-head' },
      team ? el('span', { class: 'journal-edition', text: 'NEKOMA VOLLEYBALL' }) : null,
      el('span', { class: 'journal-book-name', text: book })),
    el('p', { class: 'journal-date', text: date || ' ' }),
    ink);
}

/** 한 글자씩 쓰는 간격: 사람이 따라 읽기 좋은 속도(1초에 13~22자). 긴 글만 조금 빨라져요. */
export function journalPace(length) {
  return Math.max(45, Math.min(75, Math.round(8000 / Math.max(1, length))));
}

/**
 * 잉크 한 장을 한 글자씩 채우는 도구. 지운 줄과 눈물 자국도 같은 순서로 놓아요.
 * @param {HTMLElement} ink
 * @param {string} text
 * @param {number} tears
 */
function inkWriter(ink, text, tears) {
  const segments = journalSegments(text);
  const chars = segments.flatMap((seg, s) => {
    let offset = 0;
    return Array.from(seg.text, (char) => {
      const glyph = { char, s, offset };
      offset += char.length;
      return glyph;
    });
  });
  const spots = new Set(journalTearSpots(chars.map((c) => c.char).join(''), tears));
  const caret = el('span', { class: 'journal-caret', 'aria-hidden': 'true' });
  const nodes = segments.map((seg) => {
    const node = document.createTextNode('');
    const line = seg.strike ? 'journal-strike' : seg.under ? 'journal-strike journal-under' : '';
    return line ? { node, wrap: el('span', { class: line }, node) } : { node, wrap: node };
  });
  const surface = el('span', { class: 'journal-tears', 'aria-hidden': 'true' });
  ink.append(caret, surface);
  const hits = [];
  let at = 0;
  let landed = 0;
  let seed = Array.from(text).reduce((hash, char) => Math.imul(hash ^ char.codePointAt(0), 16777619) >>> 0, 2166136261);
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  // Use earlier, already written ink as landing candidates. The insertion
  // caret is never an anchor, and the drop is out of the line layout.
  function land(animate) {
    const box = ink.getBoundingClientRect();
    const beforeCaret = Math.max(1, at - (animate ? 2 : 0));
    const candidates = chars.slice(0, beforeCaret).filter(({ char }) => char.trim());
    let best = null;
    let bestScore = -Infinity;
    for (let i = 0; candidates.length && i < 16; i++) {
      const glyph = candidates[Math.floor(random() * candidates.length)];
      const node = nodes[glyph.s].node;
      if (glyph.offset + glyph.char.length > node.length) continue;
      const range = document.createRange();
      range.setStart(node, glyph.offset);
      range.setEnd(node, glyph.offset + glyph.char.length);
      const rect = range.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const x = Math.min(Math.max(rect.left + rect.width / 2 - box.left, 5), Math.max(5, box.width - 5));
      const y = rect.top + rect.height * (0.41 + random() * 0.17) - box.top;
      const score = hits.length ? Math.min(...hits.map((spot) => Math.hypot(spot.x - x, spot.y - y))) : random();
      if (score > bestScore) { bestScore = score; best = { x, y }; }
    }
    // In a very short line spread later drops close to the available ink
    // rather than growing a single stain at exactly the same point.
    let { x, y } = best ?? { x: 10 + landed * 12, y: 14 };
    if (bestScore >= 0 && bestScore < 12 && hits.length) {
      x = Math.min(Math.max(x + (landed % 2 ? 13 : -13), 5), Math.max(5, box.width - 5));
      y += (landed % 2 ? -5 : 6);
    }
    hits.push({ x, y });
    landed++;
    surface.append(el('span', { class: `journal-tear${animate ? ' is-falling' : ''}`, vars: {
      '--drop-x': `${x / Math.max(1, box.width) * 100}%`, '--drop-y': `${y}px`,
      '--drop-size': `${(1.55 + random() * .48).toFixed(2)}em`,
    } }));
  }
  let opened = -1;
  /** @returns {{ char: string, struck: boolean, tear: boolean } | null} */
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
    const struck = segEnd && (segments[s].strike || Boolean(segments[s].under));
    if (struck) {
      const wrap = /** @type {HTMLElement} */ (nodes[s].wrap);
      wrap.classList.add(animate ? 'is-striking' : 'is-struck');
    }
    const tear = animate && spots.has(at - 1);
    if (tear) land(true);
    return { char, struck, tear };
  };
  const rest = () => {
    while (step(false));
    caret.remove();
    if (landed < spots.size) requestAnimationFrame(() => {
      if (!ink.isConnected) return;
      while (landed < spots.size) land(false);
    });
  };
  return { caret, chars, step, rest, done: () => at >= chars.length };
}

/** 일지 한 장을 종이 그림으로: 여백 세로줄과 2rem 간격 가로줄까지 (CSS 배경과 같은 자리) */
function journalPaper(sheet, ink = true) {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const cs = getComputedStyle(sheet);
  return paintDom(sheet, {
    decorate: (g, w, h, rect) => ruleLines(g, rect, sheet, {
      period: 2 * rem, offset: 0.55 * rem, color: cs.getPropertyValue('--journal-rule').trim(),
      margin: (parseFloat(cs.paddingLeft) || 2.4 * rem) - .75 * rem, marginColor: cs.getPropertyValue('--journal-margin').trim(),
    }),
    ink,
  });
}

export function drawJournal(block, ctx) {
  const text = ctx.text(block.text ?? '');
  const date = ctx.text(block.date ?? '');
  const book = ctx.text(block.book || '일지');
  const tears = Number(block.tears) || 0;
  const ink = el('p', { class: 'journal-ink' });
  const team = /네코마/.test(book);
  const today = page('today', date, ink, book, team);
  const card = el('section', { class: 'b-journal', 'data-flip': block.flip === 'up' ? 'up' : 'left', 'aria-label': `${book} ${date}`.trim() });
  const ribbon = () => el('img', { class: 'journal-ribbon', src: 'assets/paper-props/journal-ribbon.svg', alt: '', width: 18, height: 43 });
  const writer = inkWriter(ink, text, tears);

  if (ctx.instant) {
    writer.rest();
    card.append(el('div', { class: 'journal-stack' }, today, ribbon()));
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
  const stack = el('div', { class: 'journal-stack', role: 'button', tabindex: '0' }, today, ribbon());
  let older = null;
  if (prev && typeof prev.text === 'string') {
    const olderInk = el('p', { class: 'journal-ink' });
    inkWriter(olderInk, ctx.text(prev.text), Number(prev.tears) || 0).rest();
    older = page('older', ctx.text(prev.date ?? ''), olderInk, book, team);
    stack.append(older);
    // 지난 장에 누가 몰래 남긴 낙서 (오늘 일지 블록에 적어 둔 것)
    const doodles = Array.isArray(block.doodles) ? block.doodles : [];
    if (team && doodles.length) older.append(el('img', { class: 'journal-cat', src: 'assets/paper-props/journal-cat.svg', alt: '', width: 46, height: 32 }));
    for (const doodle of doodles) {
      const hand = JOURNAL_HANDS.includes(doodle.hand) ? doodle.hand : 'loose';
      if (HAND_FONTS[hand]) ensureReaderFont(HAND_FONTS[hand]);
      older.append(el('p', { class: 'journal-doodle', 'data-hand': hand, text: ctx.text(doodle.text ?? '') }));
    }
    if (doodles.length) spoken.textContent = `지난 장에 누가 적어 둔 글: ${doodles.map((d) => ctx.text(d.text ?? '')).join(' / ')}`;
  }
  const hint = el('p', { class: 'journal-hint', 'aria-live': 'polite' });
  const done = el('button', { class: 'journal-done', type: 'button', text: '계속 읽기', hidden: true });
  card.append(stack, hint, spoken, done);
  card.addEventListener('click', (event) => event.stopPropagation());

  let stage = older ? 'older' : 'blank';
  let timer = 0;
  let tearTimer = 0;
  const stop = ctx.onDispose?.(() => { clearTimeout(timer); clearTimeout(tearTimer); });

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
    clearTimeout(tearTimer);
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
    if (wrote.tear) {
      // Match each short recorded drop to the moment it hits the paper.
      tearTimer = setTimeout(() => {
        if (stage === 'writing' && card.isConnected) ctx.thrillerSound?.('tear-drop');
      }, TEAR_LAND_MS);
      timer = setTimeout(write, Math.max(TEAR_SETTLE_MS, pace * 7));
      return;
    }
    const wait = wrote.struck ? pace * 12 : wrote.char === '\n' ? pace * 5 : /[.,!?…]/.test(wrote.char) ? pace * 3 : pace;
    timer = setTimeout(write, wait);
  };
  const startWriting = () => {
    if (still || !writer.chars.length) return finish();
    stage = 'writing';
    card.classList.add('journal-writing');
    label();
    movePencil();
    // 연필 소리는 쓰기 시작할 때 한 번만
    ctx.thrillerSound?.('pencil-scratch');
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
    if (older && paper3dOk(ctx)) {
      // 진짜 종이처럼: 지난 장이 경첩에서 휘며 넘어가요 (DOM에서는 바로 빼고, 3D가 잠깐 넘겨 보여요)
      // 뒷면에도 줄이 있어요 (뒤에서 보면 바로 보이게 좌우를 뒤집어 둬요)
      const before = journalPaper(older), after = journalPaper(today), back = mirrored(journalPaper(older, false));
      older.remove();
      older = null;
      turnLeaf({ el: today, before, after, direction: card.dataset.flip === 'up' ? 'up' : 'left', ms: FLIP_MS, clip: clipOf(ctx), back });
    }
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
