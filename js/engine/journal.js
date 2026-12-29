// @ts-check
/** [일지]: 탭하면 손글씨로 써지는 노트. 같은 이름의 노트는 다음에 지난 장을 넘기고 이어 써요. */
export const JOURNAL_LIMITS = Object.freeze({ book: 40, date: 30, text: 600, doodles: 3, doodle: 80, tears: 5 });
/** 지난 장이 넘어가는 방향 */
export const JOURNAL_FLIPS = Object.freeze(['left', 'up']);
export const JOURNAL_FLIP_WORDS = Object.freeze({ 왼쪽: 'left', 옆: 'left', left: 'left', 위: 'up', 위쪽: 'up', up: 'up' });
/**
 * 지난 장에 누가 몰래 남긴 낙서 글씨 (작가는 정해진 모양만 골라요)
 *   loose 흘림(파란 펜, 왼쪽으로 기움) · round 동글(분홍 펜, 동글동글) · press 꾹꾹(연필, 크고 진하게) · red 빨간펜
 */
export const JOURNAL_HANDS = Object.freeze(['loose', 'round', 'press', 'red']);
export const JOURNAL_HAND_WORDS = Object.freeze({ 흘림: 'loose', 동글: 'round', 꾹꾹: 'press', 빨간펜: 'red' });
export const JOURNAL_HAND_LABELS = Object.freeze({ loose: '흘림 (파란 펜)', round: '동글 (분홍 펜)', press: '꾹꾹 (진한 연필)', red: '빨간펜' });

/** 독자가 다 읽은 일지를 노트 이름별로 한 장씩 기억 (다음 일지에서 '어제 장'으로 보여요) */
export function rememberJournal(journals, block) {
  const book = String(block?.book ?? '').trim() || '일지';
  const entry = { text: String(block?.text ?? '') };
  if (block?.date) entry.date = String(block.date);
  if (Number(block?.tears) > 0) entry.tears = Math.min(JOURNAL_LIMITS.tears, Math.round(Number(block.tears)));
  const next = { ...(journals && typeof journals === 'object' ? journals : {}) };
  delete next[book];
  next[book] = entry;
  // 노트는 12권까지만 (오래된 것부터 지움)
  const names = Object.keys(next);
  for (const name of names.slice(0, Math.max(0, names.length - 12))) delete next[name];
  return next;
}

/**
 * 일지 글을 보통 글, ~~지운 글~~, __밑줄 그은 글__ 조각으로 나눠요. 닫히지 않은 표시는 그냥 글자로 둬요.
 * @param {string} text
 * @returns {{ text: string, strike: boolean, under?: boolean }[]}
 */
export function journalSegments(text) {
  const out = [];
  const src = String(text ?? '');
  const re = /~~([^~\n]+?)~~|__([^_\n]+?)__/g;
  let last = 0;
  for (let m = re.exec(src); m; m = re.exec(src)) {
    if (m.index > last) out.push({ text: src.slice(last, m.index), strike: false });
    out.push(m[1] ? { text: m[1], strike: true } : { text: m[2], strike: false, under: true });
    last = m.index + m[0].length;
  }
  if (last < src.length) out.push({ text: src.slice(last), strike: false });
  return out.filter((seg) => seg.text);
}

/** 화면 낭독용: 지운 글은 "(지움)"을 붙여 읽어요 */
export function journalPlainText(text) {
  return journalSegments(text).map((seg) => (seg.strike ? `${seg.text}(지움)` : seg.text)).join('');
}

/**
 * 눈물이 떨어질 글자 자리(0부터). 감정이 쌓이는 뒤쪽 절반의 줄 끝에 고르게 떨어져요.
 * 줄이 모자라면 뒤쪽 절반 글자 사이에 고르게 놓아요.
 * @param {string} plain 지운 줄 표시(~~)를 뺀 글
 * @param {number} tears
 * @returns {number[]}
 */
export function journalTearSpots(plain, tears) {
  const chars = Array.from(String(plain ?? ''));
  const count = Math.max(0, Math.min(JOURNAL_LIMITS.tears, Math.round(Number(tears) || 0)));
  if (!count || !chars.length) return [];
  const ends = [];
  chars.forEach((char, i) => {
    if (char.trim() && (i === chars.length - 1 || chars[i + 1] === '\n')) ends.push(i);
  });
  const later = ends.slice(Math.floor(ends.length / 2));
  if (later.length >= count) {
    return Array.from({ length: count }, (_, k) => later[Math.round(((k + 1) * later.length) / count) - 1]);
  }
  const from = Math.floor(chars.length / 2);
  const spots = Array.from({ length: count }, (_, k) => from + Math.round(((k + 1) * (chars.length - 1 - from)) / count));
  return [...new Set(spots)].sort((a, b) => a - b);
}
