// [입금] 폰 은행 앱: 잠금 화면에 입금 알림이 내려오고, 탭하면 거래 상세 화면이 열려요.
// [통장정리] 종이 통장: 통장을 넣으면 프린터가 새 줄을 한 글자씩 찍어요.
// 은행·앱 이름은 작가가 지은 가상의 이름이고, 실제 회사의 로고·색을 쓰지 않아요.
import { el } from '../dom.js';
import { paper3dOk, paintDom, frameOf, clipOf, play3d, hold3d } from '../gl/paper3d.js?v=fxs2';
import { passbookPrint } from '../gl/paper3d-b.js?v=fxs2';
import { formatWon, depositUnit } from '../../engine/deposit.js?v=currency1';

const PRINT_MS = 38;

const money = (n, block) => `${formatWon(n)}${depositUnit(block.currency)}`;
const signed = (n) => `${n < 0 ? '-' : '+'}${formatWon(n)}`;

function stillMode(ctx) {
  return Boolean(ctx.reduceMotion || ctx.readAll || ctx.skipping?.() ||
    globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

function doneButton(ctx, stop) {
  const done = el('button', { class: 'dp-done', type: 'button', text: '계속 읽기', hidden: true });
  done.addEventListener('click', () => {
    if (done.disabled) return;
    done.disabled = true;
    done.remove();
    stop?.();
    ctx.onChoose(0);
  });
  return done;
}

/* ---------- 폰 은행 앱 ---------- */

function appDetail(block, ctx) {
  const bank = ctx.text(block.bank);
  const from = ctx.text(block.from);
  const account = ctx.text(block.account || `${bank} 입출금 통장`);
  const rows = [
    ['거래 시각', ctx.text(block.when || '방금')],
    ['거래 구분', '입금'],
    ...(block.memo ? [['받는 분에게 표시', ctx.text(block.memo)]] : []),
    ...(block.balance !== undefined ? [['입금 후 잔액', money(block.balance, block)]] : []),
  ];
  const history = Array.isArray(block.history) ? block.history : [];
  const recent = [{ when: block.when || '방금', label: from, amount: block.amount, fresh: true }, ...[...history].reverse()];
  return el('div', { class: 'dp-app' },
    el('div', { class: 'dp-appbar' }, el('span', { class: 'dp-back', 'aria-hidden': 'true', text: '‹' }), el('span', { text: '거래 상세' })),
    el('p', { class: 'dp-account', text: account }),
    el('p', { class: 'dp-who', text: `${from} → 내 통장` }),
    el('p', { class: 'dp-amount', text: `+${money(block.amount, block)}` }),
    el('dl', { class: 'dp-rows' }, rows.map(([k, v]) => el('div', { class: 'dp-row' }, el('dt', { text: k }), el('dd', { text: v })))),
    el('p', { class: 'dp-recent-title', text: '최근 거래' }),
    el('ul', { class: 'dp-recent' }, recent.map((row) => el('li', { class: row.fresh ? 'is-fresh' : '' },
      el('span', { class: 'dp-recent-when', text: ctx.text(row.when || '') }),
      el('span', { class: 'dp-recent-label', text: ctx.text(row.label || '') }),
      el('span', { class: `dp-recent-amount ${row.amount < 0 ? 'is-out' : 'is-in'}`, text: `${signed(row.amount)}${depositUnit(block.currency)}` })))),
  );
}

function drawApp(block, ctx) {
  const bank = ctx.text(block.bank);
  const from = ctx.text(block.from);
  const screen = el('div', { class: 'dp-screen' });
  const card = el('section', { class: 'b-deposit', 'data-style': 'app', 'aria-label': `${bank} 입금 알림` },
    el('div', { class: 'dp-phone' }, screen));

  if (ctx.instant) {
    screen.append(appDetail(block, ctx));
    ctx.append(card);
    return 1;
  }

  const still = stillMode(ctx);
  const hint = el('p', { class: 'dp-hint', 'aria-live': 'polite', text: '알림을 탭해서 열기' });
  const stop = ctx.onDispose?.(() => {});
  const done = doneButton(ctx, stop);
  card.append(hint, done);
  card.addEventListener('click', (event) => event.stopPropagation());

  const banner = el('button', { class: `dp-banner${still ? '' : ' is-dropping'}`, type: 'button', 'aria-label': `${bank} 알림: 입금 ${money(block.amount, block)}, ${from}. 탭해서 열기` },
    el('span', { class: 'dp-icon', 'aria-hidden': 'true', text: bank.slice(0, 1) }),
    el('span', { class: 'dp-banner-body' },
      el('span', { class: 'dp-banner-top' }, el('b', { text: bank }), el('span', { text: '지금' })),
      el('span', { class: 'dp-banner-title', text: `입금 ${money(block.amount, block)}` }),
      el('span', { class: 'dp-banner-text', text: `${from} → 내 통장` })));
  const lock = el('div', { class: 'dp-lock' },
    el('p', { class: 'dp-lock-time', 'aria-hidden': 'true', text: ctx.text(block.when || '').match(/\d{1,2}:\d{2}/)?.[0] ?? '' }),
    banner);
  screen.append(lock);
  // 진동은 알림이 올 때 한 번만
  ctx.thrillerSound?.('vibration');

  banner.addEventListener('click', () => {
    if (banner.disabled) return;
    banner.disabled = true;
    const detail = appDetail(block, ctx);
    if (!still) detail.classList.add('is-opening');
    screen.replaceChildren(detail);
    hint.textContent = '';
    done.hidden = false;
    if (!still) done.focus({ preventScroll: true });
    ctx.scroll?.();
  });
  ctx.append(card);
  return 1;
}

/* ---------- 종이 통장 ---------- */

/** 지난 줄의 잔액이 비어 있으면 새 잔액에서 거꾸로 계산해 채워요. */
export function passbookRows(block) {
  const history = (Array.isArray(block.history) ? block.history : []).map((row) => ({ ...row }));
  let after = block.balance !== undefined ? block.balance - block.amount : undefined;
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].balance === undefined && after !== undefined) history[i].balance = after;
    after = history[i].balance !== undefined ? history[i].balance - history[i].amount : undefined;
  }
  return [...history, { when: block.when ?? '', label: block.from, amount: block.amount, balance: block.balance, fresh: true }];
}

const BOOK_LINES = 12;

function bookCells(row, ctx, branch) {
  return [
    ctx.text(row.when || ''),
    ctx.text(row.label || ''),
    row.amount < 0 ? formatWon(row.amount) : '',
    row.amount >= 0 ? formatWon(row.amount) : '',
    row.balance !== undefined ? formatWon(row.balance) : '',
    row.fresh ? ctx.text(branch || '') : '',
  ];
}

function drawBook(block, ctx) {
  const bank = ctx.text(block.bank);
  const rows = passbookRows(block);
  const head = block.currency === 'JPY'
    ? ['거래일시', '이체', '출금(엔)', '입금(엔)', '잔액(엔)', '취급점']
    : ['거래일자', '이체', '찾으신금액', '맡기신금액', '잔액', '취급점'];
  const table = el('div', { class: 'pb-table', role: 'table', 'aria-label': `${bank} 통장 거래 내역` },
    el('div', { class: 'pb-row pb-head', role: 'row' }, el('span', { class: 'pb-no', 'aria-hidden': 'true' }), head.map((h) => el('span', { role: 'columnheader', text: h }))));
  const freshCells = [];
  rows.forEach((row, i) => {
    const cells = bookCells(row, ctx, block.branch).map((v) => el('span', { role: 'cell', text: row.fresh && !ctx.instant ? '' : v }));
    if (row.fresh) freshCells.push(...cells.map((cell, k) => ({ cell, full: bookCells(row, ctx, block.branch)[k] })));
    table.append(el('div', { class: `pb-row${row.fresh ? ' is-fresh' : ''}`, role: 'row' }, el('span', { class: 'pb-no', 'aria-hidden': 'true', text: String(i + 1) }), cells));
  });
  for (let i = rows.length; i < Math.max(BOOK_LINES, rows.length + 2); i++) {
    table.append(el('div', { class: 'pb-row pb-empty', 'aria-hidden': 'true' }, el('span', { class: 'pb-no', text: String(i + 1) }), head.map(() => el('span'))));
  }
  const book = el('div', { class: 'pb-book' },
    el('div', { class: 'pb-cover-strip' }, el('b', { text: bank }), el('span', { text: ctx.text(block.account || '보통예금 통장') })),
    el('div', { class: 'pb-page' }, table, el('span', { class: 'pb-head-line', 'aria-hidden': 'true' })));
  const card = el('section', { class: 'b-deposit', 'data-style': 'book', 'data-currency': block.currency, 'aria-label': `${bank} 통장 정리` }, book);
  const memo = block.memo ? el('p', { class: 'dp-hint', hidden: !ctx.instant, text: ctx.text(block.memo) }) : null;
  if (memo) card.append(memo);

  if (ctx.instant) {
    ctx.append(card);
    return 1;
  }

  const still = stillMode(ctx);
  let timer = 0;
  const stop = ctx.onDispose?.(() => clearTimeout(timer));
  const done = doneButton(ctx, stop);
  const insert = el('button', { class: 'pb-insert', type: 'button', text: '통장 넣기' });
  const hint = el('p', { class: 'dp-hint', 'aria-live': 'polite', text: '통장을 넣으면 새 거래가 찍혀요' });
  card.append(insert, hint, done);
  card.addEventListener('click', (event) => event.stopPropagation());

  // 진짜처럼: 통장이 기계에 빨려 들어가 덜컥이고, 인쇄 헤드가 글자마다 탁탁 찍어요 (3D가 안 되면 원래 CSS)
  let glBook = null;
  const startBook = () => {
    if (!paper3dOk(ctx) || !hold3d(card)) return;
    const clean = paintDom(book, { scale: 1.5 });
    const page = document.createElement('canvas');
    page.width = clean.width; page.height = clean.height;
    const pg = page.getContext('2d');
    pg.drawImage(clean, 0, 0);
    const state = { phase: 'in', at: performance.now(), head: null, hits: 0, dirty: false };
    let handle = null;
    handle = play3d(passbookPrint({ el: book, page, state }), frameOf(book, { l: 20, r: 20, t: 30, b: 40 }, clipOf(ctx)),
      () => { handle = null; glBook = null; card.classList.remove('p3', 'p3-done'); });
    if (!handle) return card.classList.remove('p3');
    const range = document.createRange();
    glBook = {
      /** 칸 하나에 글자가 찍힐 때: 그 줄만 깨끗한 그림에서 되살려 다시 그려요 */
      print(cell) {
        const row = cell.parentElement;
        const b = book.getBoundingClientRect(), r = row.getBoundingClientRect();
        const k = page.width / Math.max(1, b.width);
        const x = (r.left - b.left) * k, y = (r.top - b.top) * k;
        pg.drawImage(clean, x, y, r.width * k, r.height * k, x, y, r.width * k, r.height * k);
        pg.drawImage(paintDom(row, { paper: 'transparent', scale: k }), x, y);
        range.selectNodeContents(cell);
        const end = range.getBoundingClientRect();
        state.head = { x: (end.width ? end.right : r.left + 4) - b.left, y: r.top + r.height / 2 - b.top };
        state.phase = 'print'; state.dirty = true; state.hits += 1;
      },
      out() {
        state.phase = 'out'; state.at = performance.now();
        setTimeout(() => { card.classList.add('p3-done'); setTimeout(() => handle?.remove(), 240); }, 480);
      },
    };
  };
  const finish = () => {
    clearTimeout(timer);
    for (const { cell, full } of freshCells) cell.textContent = full;
    if (glBook) { for (const { cell } of freshCells) glBook.print(cell); glBook.out(); }
    card.classList.remove('is-printing');
    card.classList.add('is-printed');
    if (memo) memo.hidden = false;
    hint.textContent = `${ctx.text(block.from)} ${money(block.amount, block)} 입금`;
    done.hidden = false;
    if (!still) done.focus({ preventScroll: true });
    ctx.scroll?.();
  };
  insert.addEventListener('click', () => {
    insert.remove();
    if (still) return finish();
    const freshRow = table.querySelector('.is-fresh');
    if (freshRow) book.querySelector('.pb-page')?.style.setProperty('--pb-head-y', `${freshRow.offsetTop + freshRow.offsetHeight - 2}px`);
    card.classList.add('is-printing');
    startBook();
    hint.textContent = '통장 정리 중…';
    // 프린터 소리는 한 번만
    ctx.thrillerSound?.('passbook-print');
    let cellAt = 0;
    let charAt = 0;
    const tick = () => {
      if (!card.isConnected) return;
      const item = freshCells[cellAt];
      if (!item) return finish();
      const chars = Array.from(item.full);
      if (charAt < chars.length) {
        item.cell.textContent = chars.slice(0, ++charAt).join('');
        glBook?.print(item.cell);
        timer = setTimeout(tick, PRINT_MS);
      } else {
        cellAt += 1;
        charAt = 0;
        timer = setTimeout(tick, PRINT_MS * 3);
      }
    };
    timer = setTimeout(tick, 500);
  });
  ctx.append(card);
  return 1;
}

export function drawDeposit(block, ctx) {
  return block.style === 'book' ? drawBook(block, ctx) : drawApp(block, ctx);
}
