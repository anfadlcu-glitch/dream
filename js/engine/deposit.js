// 입금 확인 연출: 폰 은행 앱 알림(app)과 종이 통장 정리(book).
// 은행·앱 이름은 실제 회사를 흉내 내지 않도록 작가가 지은 가상의 이름만 써요 (기본값도 가상).

export const DEPOSIT_STYLES = ['app', 'book'];
export const DEPOSIT_DEFAULTS = Object.freeze({ app: '하늘뱅크', book: '하늘은행' });
export const DEPOSIT_LIMITS = Object.freeze({ name: 20, memo: 40, from: 20, when: 30, account: 30, branch: 12, label: 12, history: 6, amount: 999_999_999_999 });

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (v, max) => (typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

/** "3,000,000원" "+50000" "-4,500" → 정수 (못 읽으면 NaN) */
export function readWon(raw) {
  const m = String(raw ?? '').replace(/\s/g, '').match(/^([+-]?)([\d,]+)(?:원|엔|円)?$/);
  if (!m || !/\d/.test(m[2])) return NaN;
  const n = Number(m[2].replace(/,/g, ''));
  if (!Number.isSafeInteger(n) || n > DEPOSIT_LIMITS.amount) return NaN;
  return m[1] === '-' ? -n : n;
}

/** 3000000 → "3,000,000" */
export function formatWon(n) {
  return Math.abs(Math.trunc(Number(n) || 0)).toLocaleString('en-US');
}

const amount = (v, signed = false) => {
  const n = Math.trunc(Number(v));
  if (!Number.isSafeInteger(n) || Math.abs(n) > DEPOSIT_LIMITS.amount) return null;
  return signed ? n : Math.abs(n);
};

export function depositCurrency(raw) {
  const code = String(raw ?? '').trim().toUpperCase();
  if (['JPY', '엔', '円', '일본엔'].includes(code)) return 'JPY';
  if (['KRW', '원', '₩'].includes(code)) return 'KRW';
  return null;
}

export function depositUnit(currency) {
  return currency === 'JPY' ? '엔' : '원';
}

/** 저장·불러오기 때 정해진 값만 남겨요. */
export function cleanDeposit(b) {
  if (depositCurrency(b.currency) === 'JPY') b.currency = 'JPY';
  else delete b.currency;
  if (!DEPOSIT_STYLES.includes(b.style)) b.style = 'app';
  b.bank = text(b.bank, DEPOSIT_LIMITS.name) || DEPOSIT_DEFAULTS[b.style];
  b.from = text(b.from, DEPOSIT_LIMITS.from) || '입금';
  b.amount = amount(b.amount) ?? 0;
  const balance = amount(b.balance);
  if (balance === null || b.balance === undefined) delete b.balance;
  else b.balance = balance;
  for (const [key, max] of [['memo', DEPOSIT_LIMITS.memo], ['when', DEPOSIT_LIMITS.when], ['account', DEPOSIT_LIMITS.account], ['branch', DEPOSIT_LIMITS.branch]]) {
    const v = text(b[key], max);
    if (v) b[key] = v;
    else delete b[key];
  }
  const history = (Array.isArray(b.history) ? b.history : []).filter(isObject).slice(0, DEPOSIT_LIMITS.history).map((row) => {
    const out = { when: text(row.when, DEPOSIT_LIMITS.when), label: text(row.label, DEPOSIT_LIMITS.label), amount: amount(row.amount, true) ?? 0 };
    const rest = amount(row.balance);
    if (rest !== null && row.balance !== undefined) out.balance = rest;
    return out;
  }).filter((row) => row.label || row.amount);
  if (history.length) b.history = history;
  else delete b.history;
}
