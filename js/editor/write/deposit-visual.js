// @ts-check
/**
 * 입금 확인 '보며 고치기' ([입금] 폰 은행 앱 · [통장정리] 종이 통장)
 *
 * 독자 화면과 같은 모양을 그리고 글자를 눌러 그 자리에서 고쳐요. 고치지 않은 줄은 원고 그대로 남아요.
 *
 *   readDepositSource(raw)    원고 → 편집용 모델 (다른 블록이면 null)
 *   writeDepositSource(m)     편집용 모델 → 원고 (금액이 없으면 null)
 *   depositVisualFields(raw)  화면 { node, value() }
 */
import { el } from '../../reader/dom.js';
import { drawDeposit, passbookRows } from '../../reader/blocks/deposit.js?v=currency1';
import { DEPOSIT_DEFAULTS, DEPOSIT_LIMITS as L, depositCurrency, depositUnit, formatWon, readWon } from '../../engine/deposit.js?v=currency1';
import { editable } from './choice-visual.js?v=ppr1';

const HEAD = /^(\s*(?:\[(?:소리|화면)\s*[:：][^\]]*\]\s*)*)\[(입금|통장\s*정리|통장\s*입금)(?:\s*[:：]\s*([^\]]*))?\]\s*$/;
/** 원고 낱말(띄어쓰기 없이) → 모델 이름 */
const WORDS = { 보낸사람: 'from', 입금자: 'from', 보낸분: 'from', 통화: 'currency', 금액: 'amount', 잔액: 'balance', 메모: 'memo', 받는분메모: 'memo', 적요: 'memo',
  시간: 'when', 날짜: 'when', 일시: 'when', 계좌: 'account', 통장: 'account', 지점: 'branch', 취급점: 'branch', 기록: 'history' };
const LABELS = { from: '보낸 사람', currency: '통화', amount: '금액', balance: '잔액', memo: '메모', when: '시간', account: '계좌', branch: '지점' };
const MAX = { from: L.from, memo: L.memo, when: L.when, account: L.account, branch: L.branch };

/**
 * @typedef {{ when: string, label: string, amount: number, balance?: number }} Past
 * @typedef {{ key: string, raw: string, label: string, dirty?: boolean, past?: Past }} Line
 * @typedef {{ header: string, pad: string, word: string, bank: string, bankWas: string, style: 'app' | 'book', nl: string, indent: string, lines: Line[], data: Record<string, any> }} Model
 */

/** @param {string} raw @returns {Model | null} */
export function readDepositSource(raw) {
  const nl = raw.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  const [header, ...body] = raw.split(/\r\n|\n|\r/);
  const head = header.match(HEAD);
  if (!head) return null;
  const bank = (head[3] ?? '').trim();
  /** @type {Model} */
  const m = { header, pad: head[1], word: head[2], bank, bankWas: bank, style: head[2] === '입금' ? 'app' : 'book', nl, indent: body.find((l) => l.trim())?.match(/^\s*/)?.[0] ?? '', lines: [], data: {} };
  for (const line of body) {
    const kv = line.trim().match(/^([^:：]{1,8})\s*[:：]\s*(.*)$/);
    const word = kv?.[1].replace(/\s/g, '') ?? '';
    const key = Object.hasOwn(WORDS, word) ? WORDS[/** @type {keyof typeof WORDS} */ (word)] : '';
    const value = (kv?.[2] ?? '').trim();
    /** @type {Line} */
    const item = { key, raw: line, label: kv?.[1].trim() ?? '' };
    if (key === 'history') {
      const [when = '', label = '', money = '', rest = ''] = value.split('|').map((x) => x.trim());
      const left = rest ? readWon(rest) : NaN;
      item.past = { when, label, amount: readWon(money) || 0, ...(Number.isFinite(left) ? { balance: left } : {}) };
    } else if (key === 'amount' || key === 'balance') m.data[key] = readWon(value) || 0;
    else if (key === 'currency') m.data.currency = depositCurrency(value) ?? 'KRW';
    else if (key) m.data[key] = value;
    m.lines.push(item);
  }
  return m;
}

const minus = (n) => `${n < 0 ? '-' : ''}${formatWon(n)}`;

/** @param {Model} m */
export function writeDepositSource(m) {
  if (!m.data.amount) return null;
  const out = [m.bank.trim() === m.bankWas ? m.header : `${m.pad}[${m.word}${m.bank.trim() ? `: ${m.bank.trim()}` : ''}]`];
  for (const line of m.lines) {
    if (!line.dirty) { out.push(line.raw); continue; }
    if (line.past) {
      const { when, label, amount, balance } = line.past;
      if (!when.trim() && !label.trim() && !amount) continue; // 새로 넣고 안 쓴 줄
      out.push(`${m.indent}기록: ${when.trim()} | ${label.trim()} | ${minus(amount)}${balance === undefined ? '' : ` | ${formatWon(balance)}`}`);
      continue;
    }
    const v = m.data[line.key];
    if (v === undefined || v === '' || (line.key === 'currency' && v === 'KRW')) continue; // 비운 칸은 줄째로 빼요
    out.push(`${m.indent}${line.label}: ${typeof v === 'number' ? formatWon(v) : v === 'JPY' ? '엔' : String(v).trim()}`);
  }
  return out.join(m.nl);
}

/** 값 하나 바꾸기. 원고에 없던 칸이면 지난 기록 줄 앞에 한 줄 더해요 @param {Model} m */
function setValue(m, key, value) {
  m.data[key] = value;
  let line = m.lines.findLast((x) => x.key === key);
  if (!line) {
    line = { key, raw: '', label: key === 'when' && m.style === 'book' ? '날짜' : LABELS[key] };
    const at = m.lines.findIndex((x) => x.key === 'history');
    m.lines.splice(at < 0 ? m.lines.length : at, 0, line);
  }
  line.dirty = true;
}

/** @param {string} raw */
export function depositVisualFields(raw) {
  const first = readDepositSource(raw);
  if (!first) return null;
  const m = first;
  const d = m.data;
  const app = m.style === 'app';
  const root = el('div', { class: 'cmv dpv' });
  const stage = el('div', { class: 'cmv-stage' });
  const hint = el('p', { class: 'cmv-hint' });
  let playing = false;
  /** @type {Line | null} */
  let picked = null;
  /** @type {(() => void)[]} */
  let clean = [];
  /** 같은 값을 보여 주는 칸들. 한쪽을 고치면 다른 쪽도 바뀌어요 @type {Record<string, HTMLElement[]>} */
  let twins = {};

  const btn = (text, onclick, cls = 'chv-chip', label = '') => el('button', { type: 'button', class: `chv-btn ${cls}`, text, onclick, ...(label ? { 'aria-label': label } : {}) });
  const unit = () => depositUnit(d.currency);
  const past = () => m.lines.filter((x) => x.past);
  const bank = () => m.bank.trim() || DEPOSIT_DEFAULTS[m.style];
  const twin = (key, node) => { (twins[key] ??= []).push(node); return node; };
  const mirror = (key, text, from = null) => { for (const n of twins[key] ?? []) if (n !== from) n.textContent = text; };
  const placeholder = (node, text) => { node.setAttribute('data-ph', text); return node; };

  function field(key, label, ph = label, cls = '') {
    const node = editable('span', d[key] ?? '', label, (v) => { setValue(m, key, v.slice(0, MAX[key])); mirror(key, v, node); sync(); }, { cls, max: MAX[key] });
    return twin(key, placeholder(node, ph));
  }
  function bankName() {
    const node = editable('span', m.bank, '은행 이름', (v) => { m.bank = v.replace(/\]/g, '］').slice(0, L.name); mirror('bank', m.bank, node); sync(); }, { max: L.name });
    return twin('bank', placeholder(node, DEPOSIT_DEFAULTS[m.style]));
  }
  /** 숫자만 남는 칸. 다 쓰면 3,000,000처럼 정리해요. empty = 비워도 되는 칸 */
  function digits(value, label, onNumber, { empty = '', key = '' } = {}) {
    const read = (v) => { const s = v.replace(/\D/g, '').slice(0, 12); return s ? Number(s) : undefined; };
    const node = editable('span', value === undefined ? '' : formatWon(value), label, (v) => { const n = read(v); onNumber(n); if (key) mirror(key, n === undefined ? '' : formatWon(n), node); sync(); }, { cls: 'cmv-num', max: 20 });
    node.setAttribute('inputmode', 'numeric');
    node.addEventListener('blur', () => { const n = read(node.textContent ?? ''); node.textContent = n === undefined ? '' : formatWon(n); });
    placeholder(node, empty || '0');
    return key ? twin(key, node) : node;
  }
  const amount = () => digits(d.amount, '들어온 돈', (n) => setValue(m, 'amount', n ?? 0), { key: 'amount' });
  const balance = (ph) => digits(d.balance, '잔액', (n) => setValue(m, 'balance', n), { key: 'balance', empty: ph });

  /** 지난 기록 한 줄 + 누르면 나오는 단추들 */
  function pastRow(line, body) {
    const p = /** @type {Past} */ (line.past);
    const all = past();
    const swap = (step) => {
      const other = all[all.indexOf(line) + step];
      if (!other) return;
      const a = m.lines.indexOf(line), b = m.lines.indexOf(other);
      [m.lines[a], m.lines[b]] = [m.lines[b], m.lines[a]];
      draw();
    };
    // 폰은 새 기록이 위, 통장은 새 기록이 아래
    const up = app ? 1 : -1;
    const bar = el('div', { class: 'cmv-mini', role: 'group', 'aria-label': '이 기록 설정' },
      btn(p.amount < 0 || Object.is(p.amount, -0) ? '들어온 돈으로' : '나간 돈으로', () => { p.amount = -p.amount; line.dirty = true; draw(); }),
      btn('위', () => swap(up), 'chv-chip', '한 칸 위로'), btn('아래', () => swap(-up), 'chv-chip', '한 칸 아래로'),
      btn('✕', () => { m.lines.splice(m.lines.indexOf(line), 1); picked = null; draw(); }, 'chv-chip chv-del', '이 기록 지우기'));
    const node = el('div', { class: `cmv-row${picked === line ? ' is-on' : ''}` }, body, bar);
    const pick = () => {
      picked = line;
      for (const n of stage.querySelectorAll('.cmv-row')) n.classList.toggle('is-on', n === node);
    };
    node.addEventListener('focusin', pick);
    node.addEventListener('click', pick);
    return node;
  }
  const words = (line, key, label, max) => editable('span', line.past[key], label, (v) => { line.past[key] = v.replace(/\|/g, '｜').slice(0, max); line.dirty = true; }, { max });
  const out = (p) => p.amount < 0 || Object.is(p.amount, -0);
  const pastMoney = (line) => digits(Math.abs(line.past.amount), '기록 금액', (n) => { line.past.amount = out(line.past) ? -(n ?? 0) : n ?? 0; line.dirty = true; });
  const addPast = () => {
    if (past().length >= L.history) return null;
    return btn('+ 지난 기록', () => {
      /** @type {Line} */
      const line = { key: 'history', raw: '', label: '기록', dirty: true, past: { when: '', label: '', amount: -0 } };
      m.lines.push(line);
      picked = line;
      draw();
      /** @type {HTMLElement | null} */ (stage.querySelector('.cmv-row.is-on .chv-ed'))?.focus();
    }, 'cmv-add');
  };

  /** 은행 이름 첫 글자, 잠금 화면 시계, 통장 잔액처럼 따라 바뀌는 글자 */
  let sync = () => {};

  function phone() {
    const icon = el('span', { class: 'dp-icon', 'aria-hidden': 'true' });
    const clock = el('p', { class: 'dp-lock-time', 'aria-hidden': 'true' });
    const account = field('account', '통장 이름');
    const row = (k, v, optional = false) => el('div', { class: `dp-row${optional ? ' cmv-opt' : ''}` }, el('dt', { text: k }), el('dd', {}, v));
    const recent = past().reverse().map((line) => pastRow(line, el('div', { class: 'dpv-li' },
      el('span', { class: 'dp-recent-when' }, words(line, 'when', '기록 날짜', L.when)),
      el('span', { class: 'dp-recent-label' }, words(line, 'label', '기록 내용', L.label)),
      el('span', { class: `dp-recent-amount ${out(line.past) ? 'is-out' : 'is-in'}` }, out(line.past) ? '-' : '+', pastMoney(line), unit()))));
    sync = () => {
      icon.textContent = Array.from(bank())[0];
      clock.textContent = String(d.when ?? '').match(/\d{1,2}:\d{2}/)?.[0] ?? '';
      clock.hidden = !clock.textContent;
      placeholder(account, `${bank()} 입출금 통장`);
    };
    return el('section', { class: 'b-deposit', 'data-style': 'app', 'aria-label': '입금 알림 고치기' }, el('div', { class: 'dp-phone' }, el('div', { class: 'dp-screen' },
      el('div', { class: 'dp-lock' }, clock, el('div', { class: 'dp-banner' }, icon, el('div', { class: 'dp-banner-body' },
        el('span', { class: 'dp-banner-top' }, el('b', {}, bankName()), el('span', { text: '지금' })),
        el('span', { class: 'dp-banner-title' }, '입금 ', amount(), unit()),
        el('span', { class: 'dp-banner-text' }, field('from', '보낸 사람', '입금'), ' → 내 통장')))),
      el('div', { class: 'dp-app' },
        el('p', { class: 'dpv-next', text: '알림을 누르면 열리는 화면' }),
        el('p', { class: 'dp-account' }, account),
        el('p', { class: 'dp-who' }, field('from', '보낸 사람', '입금'), ' → 내 통장'),
        el('p', { class: 'dp-amount' }, '+', amount(), unit()),
        el('dl', { class: 'dp-rows' }, row('거래 시각', field('when', '시간', '방금')), row('거래 구분', '입금'),
          row('받는 분에게 표시', field('memo', '메모', '비우면 안 보여요'), true), row('입금 후 잔액', [balance('비우면 안 보여요'), unit()], true)),
        el('p', { class: 'dp-recent-title', text: '최근 거래' }),
        el('div', { class: 'dp-recent' },
          el('div', { class: 'dpv-li is-fresh' }, el('span', { class: 'dp-recent-when' }, twin('when', el('span', { text: d.when || '방금' }))),
            el('span', { class: 'dp-recent-label' }, twin('from', el('span', { text: d.from || '입금' }))),
            el('span', { class: 'dp-recent-amount is-in' }, '+', twin('amount', el('span', { text: formatWon(d.amount) })), unit())),
          recent, el('div', { class: 'cmv-adds' }, addPast()))))));
  }

  function book() {
    const lines = past();
    /** 지난 줄의 잔액은 비워 두면 새 잔액에서 거꾸로 계산돼요 */
    const rests = lines.map((line) => digits(line.past?.balance, '기록 잔액', (n) => { if (n === undefined) delete line.past?.balance; else if (line.past) line.past.balance = n; line.dirty = true; }));
    const cells = (no, list, fresh = false) => el('div', { class: `pb-row${fresh ? ' is-fresh' : ''}` }, el('span', { class: 'pb-no', 'aria-hidden': 'true', text: String(no) }), list.map((c) => el('span', {}, c)));
    const rows = lines.map((line, i) => pastRow(line, cells(i + 1, [words(line, 'when', '기록 날짜', L.when), words(line, 'label', '기록 내용', L.label),
      out(line.past) ? pastMoney(line) : null, out(line.past) ? null : pastMoney(line), rests[i], null])));
    const jpy = d.currency === 'JPY';
    const head = jpy ? ['거래일시', '이체', '출금(엔)', '입금(엔)', '잔액(엔)', '취급점'] : ['거래일자', '이체', '찾으신금액', '맡기신금액', '잔액', '취급점'];
    sync = () => {
      const all = passbookRows({ from: '', amount: d.amount ?? 0, balance: d.balance, history: lines.map((x) => x.past) });
      rests.forEach((node, i) => placeholder(node, all[i].balance === undefined ? '잔액' : formatWon(all[i].balance)));
    };
    return el('section', { class: 'b-deposit', 'data-style': 'book', ...(jpy ? { 'data-currency': 'JPY' } : {}), 'aria-label': '통장 고치기' },
      el('div', { class: 'pb-book' },
        el('div', { class: 'pb-cover-strip' }, el('b', {}, bankName()), el('span', {}, field('account', '통장 이름', '보통예금 통장'))),
        el('div', { class: 'pb-page' }, el('div', { class: 'pb-table' },
          el('div', { class: 'pb-row pb-head' }, el('span', { class: 'pb-no' }), head.map((h) => el('span', { text: h }))),
          rows,
          cells(lines.length + 1, [field('when', '날짜'), field('from', '보낸 사람', '입금'), null, amount(), balance('잔액'), field('branch', '지점')], true)))),
      el('div', { class: 'cmv-adds' }, addPast()),
      el('p', { class: 'dp-hint cmv-opt' }, '찍은 뒤 나오는 글: ', field('memo', '메모', '비우면 안 보여요')));
  }

  /** 독자가 보는 그대로 해 보기 */
  function reader() {
    const box = el('div');
    if (!d.amount) return el('p', { class: 'cmv-hint', text: '들어온 돈을 먼저 써 주세요.' });
    const block = { type: 'deposit', style: m.style, bank: bank(), from: d.from || '입금', amount: d.amount, balance: d.balance, currency: d.currency === 'JPY' ? 'JPY' : undefined,
      memo: d.memo, when: d.when, account: d.account, branch: d.branch, history: past().map((x) => ({ ...x.past })) };
    drawDeposit(block, { text: (v) => String(v ?? ''), append: (n) => box.append(n), scroll() {}, insideScroller: true, cinematicScroller: root, instant: false,
      onDispose: (fn) => { clean.push(fn); return () => {}; }, onChoose: () => draw() });
    return box;
  }

  const play = btn('', () => { playing = !playing; draw(); }, 'cmv-play');
  const money = btn('', () => { setValue(m, 'currency', d.currency === 'JPY' ? 'KRW' : 'JPY'); draw(); });
  const tools = el('div', { class: 'dpv-tools' }, money);
  function draw() {
    for (const fn of clean) fn();
    clean = [];
    twins = {};
    play.textContent = playing ? '✎ 고치기' : '▶ 해 보기';
    money.textContent = `돈 단위: ${unit()}`;
    tools.hidden = playing;
    hint.textContent = playing ? '독자처럼 눌러 보세요.' : '점선 글자를 누르면 바로 고쳐요. 지난 기록을 누르면 옮기기·지우기가 나와요.';
    stage.replaceChildren(playing ? reader() : app ? phone() : book());
    if (!playing) sync();
  }
  root.append(el('div', { class: 'cmv-top' }, hint, play), tools, stage);
  draw();
  return { node: root, value: () => writeDepositSource(m) };
}
