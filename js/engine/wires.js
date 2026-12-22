// @ts-check
/**
 * [전선 끼우기] 규칙: 전선 5개, 자리 6개(하나는 고장 난 자리)
 *  - seats: 자리 1~6번에 꽂힐 전선 번호. -1 은 고장 난 자리
 *  - 어려움의 쪽지 단서는 작가가 쓰거나, 비워 두면 답이 하나만 남게 저절로 만들어요
 */
export const WIRE_LOOKS = Object.freeze({ box: '배전함', studio: '방송실', ship: '우주선' });
export const WIRE_LEVELS = Object.freeze({ easy: '쉬움', mid: '보통', hard: '어려움' });
export const WIRE_NAMES = Object.freeze(['세모', '네모', '동그라미', '마름모', '십자']);
export const WIRE_DEFAULTS = Object.freeze({
  easy: Object.freeze({ missing: 2, tries: 0, seconds: 0 }),
  mid: Object.freeze({ missing: 3, tries: 3, seconds: 0 }),
  hard: Object.freeze({ missing: 5, tries: 3, seconds: 60 }),
});
/** 0 은 '제한 없음' */
export const WIRE_LIMITS = Object.freeze({ missing: [1, 5], tries: [0, 9], seconds: [0, 300], clues: 8, clue: 80, title: 30 });
const SEATS = 6;

/** @param {unknown} v @param {readonly number[]} range @param {number} fallback */
export function wireNumber(v, [min, max], fallback) {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d+$/.test(v.trim()) ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
}

/** 자리 배열이 바르면 그대로, 아니면 null @param {unknown} v @returns {number[] | null} */
export function cleanSeats(v) {
  if (!Array.isArray(v) || v.length !== SEATS) return null;
  return [-1, 0, 1, 2, 3, 4].every((n) => v.filter((x) => x === n).length === 1) ? [...v] : null;
}
/** "세모 | 비움 | …" → 자리 @param {string} text */
export function readSeats(text) {
  const list = text.split('|').map((s) => s.trim().replace(/\s+/g, '')).map((s) => (/^(비움|빈자리|고장|[xX×])$/.test(s) ? -1 : WIRE_NAMES.indexOf(s) < 0 ? NaN : WIRE_NAMES.indexOf(s)));
  return cleanSeats(list.length === SEATS - 1 ? [...list, -1] : list);
}
/** @param {number[]} seats */
export const writeSeats = (seats) => seats.map((i) => WIRE_NAMES[i] ?? '비움').join(' | ');

/** @template T @param {readonly T[]} list @param {() => number} [rand] @returns {T[]} */
export function shuffled(list, rand = Math.random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
export const randomSeats = (rand = Math.random) => shuffled([0, 1, 2, 3, 4, -1], rand);

/** 전선마다 몇 번 자리인지 @param {number[]} seats */
const numbersOf = (seats) => WIRE_NAMES.map((_, i) => seats.indexOf(i) + 1);
/** 고장 난 자리를 뺀 모든 경우 @param {number[]} seats */
function allWays(seats) {
  /** @type {number[][]} */ const out = [];
  /** @param {number[]} a @param {number[]} rest */
  const go = (a, rest) => { if (!rest.length) out.push(a); rest.forEach((v, i) => go([...a, v], rest.filter((_, k) => k !== i))); };
  go([], seats.map((v, j) => (v < 0 ? 0 : j + 1)).filter(Boolean));
  return out;
}

const NAME = `(${WIRE_NAMES.join('|')})`;
const TAIL = '(?:이다|다|이에요|예요|이야|야|에 있다|에 있어요|에 있어)?[.!]?$';
/** @type {[RegExp, (m: string[], at: (s: string) => number) => (p: number[]) => boolean][]} */
const FORMS = [
  [new RegExp(`^${NAME}[은는] (홀수|짝수)(?: ?번호)?${TAIL}`), (m, w) => (p) => p[w(m[1])] % 2 === (m[2] === '홀수' ? 1 : 0)],
  [new RegExp(`^${NAME}[은는] ${NAME}보다 (위|아래)쪽?${TAIL}`), (m, w) => (p) => (m[3] === '위' ? p[w(m[1])] < p[w(m[2])] : p[w(m[1])] > p[w(m[2])])],
  [new RegExp(`^${NAME}[와과] ${NAME}[은는] 번호가 (?:이어진다|이어져요|이어져)[.!]?$`), (m, w) => (p) => Math.abs(p[w(m[1])] - p[w(m[2])]) === 1],
  [new RegExp(`^${NAME}[와과] ${NAME}의 번호를 더하면 (\\d+)${TAIL}`), (m, w) => (p) => p[w(m[1])] + p[w(m[2])] === Number(m[3])],
  [new RegExp(`^${NAME}[은는] (\\d)번${TAIL}`), (m, w) => (p) => p[w(m[1])] === Number(m[2])],
];
/** 아는 꼴의 단서면 맞는지 보는 함수, 자유롭게 쓴 글이면 null @param {string} text */
function clueTest(text) {
  const t = text.trim().replace(/\s+/g, ' ');
  for (const [re, make] of FORMS) { const m = re.exec(t); if (m) return make(m, (s) => WIRE_NAMES.indexOf(s)); }
  return null;
}

/**
 * 작가가 쓴 단서 살펴보기
 * wrong: 정답과 어긋나는 줄, free: 뜻을 알 수 없는(자유롭게 쓴) 줄, ways: 남는 답의 수(자유 단서가 있으면 null)
 * @param {string[]} clues @param {number[]} seats
 */
export function checkClues(clues, seats) {
  const tests = clues.map(clueTest), right = numbersOf(seats);
  const pick = (/** @type {(t: ReturnType<typeof clueTest>) => boolean} */ f) => tests.flatMap((t, i) => (f(t) ? [i] : []));
  const free = pick((t) => !t);
  return { wrong: pick((t) => Boolean(t && !t(right))), free, ways: free.length ? null : allWays(seats).filter((p) => tests.every((t) => t?.(p))).length };
}

/** 답이 딱 하나만 남는 단서 묶음 @param {number[]} seats @param {() => number} [rand] @returns {string[]} */
export function autoClues(seats, rand = Math.random) {
  const at = numbersOf(seats), ways = allWays(seats);
  /** @type {string[]} */ const facts = [];
  /** @type {string[]} */ const sums = [];
  for (let a = 0; a < 5; a++) {
    facts.push(`${WIRE_NAMES[a]}는 ${at[a] % 2 ? '홀수' : '짝수'} 번호`);
    for (let b = 0; b < 5; b++) {
      if (a !== b && at[a] < at[b]) facts.push(`${WIRE_NAMES[a]}는 ${WIRE_NAMES[b]}보다 위쪽`);
      if (a >= b) continue;
      if (Math.abs(at[a] - at[b]) === 1) facts.push(`${WIRE_NAMES[a]}와 ${WIRE_NAMES[b]}는 번호가 이어진다`);
      if (at[a] + at[b] >= 5) sums.push(`${WIRE_NAMES[a]}와 ${WIRE_NAMES[b]}의 번호를 더하면 ${at[a] + at[b]}`);
    }
  }
  const pool = [...facts, ...shuffled(sums, rand).slice(0, 1)].map((text) => ({ text, ok: /** @type {(p: number[]) => boolean} */ (clueTest(text)) }));
  /** @type {typeof pool} */ let best = pool;
  for (let t = 0; t < 40; t++) {
    let left = ways;
    /** @type {typeof pool} */ let used = [];
    for (const q of shuffled(pool, rand)) {
      const next = left.filter(q.ok);
      if (next.length < left.length) { left = next; used.push(q); }
      if (left.length === 1) break;
    }
    for (const q of [...used]) if (ways.filter((p) => used.every((z) => z === q || z.ok(p))).length === 1) used = used.filter((z) => z !== q);
    if (left.length === 1 && used.length < best.length) best = used;
  }
  return best.map((q) => q.text);
}

/** 저장된 블록을 안전한 값으로 @param {any} b */
export function normalizeWires(b) {
  b.look = Object.hasOwn(WIRE_LOOKS, b.look) ? b.look : 'box';
  b.level = Object.hasOwn(WIRE_LEVELS, b.level) ? b.level : 'easy';
  const base = WIRE_DEFAULTS[/** @type {keyof typeof WIRE_DEFAULTS} */ (b.level)];
  b.title = typeof b.title === 'string' ? b.title.trim().slice(0, WIRE_LIMITS.title) : '';
  for (const k of /** @type {const} */ (['missing', 'tries', 'seconds'])) b[k] = wireNumber(b[k], WIRE_LIMITS[k], base[k]);
  const seats = cleanSeats(b.seats);
  const clues = (Array.isArray(b.clues) ? b.clues : []).filter((s) => typeof s === 'string' && s.trim()).slice(0, WIRE_LIMITS.clues).map((s) => s.trim().slice(0, WIRE_LIMITS.clue));
  if (seats) b.seats = seats; else delete b.seats;
  // 자리가 정해져야 작가의 단서가 맞을 수 있어요. 자리가 없으면 저절로 만든 단서를 써요
  if (seats && b.level === 'hard' && clues.length) b.clues = clues; else delete b.clues;
  return b;
}
