/**
 * 한국어 조사 자동 처리
 *
 * 이름의 마지막 글자에 받침이 있는지 보고 알맞은 조사를 고릅니다.
 *   여름 + 은/는 → 여름은      하루 + 은/는 → 하루는
 *   하늘 + 으로/로 → 하늘로   (ㄹ받침은 '로'를 씀: 예외 처리)
 *
 * 작가는 둘 중 아무 쪽이나 써도 됩니다. {이름:은} 과 {이름:는} 은 같은 결과예요.
 */

const HANGUL_FIRST = 0xac00; // '가'
const HANGUL_LAST = 0xd7a3; // '힣'
const RIEUL = 8; // 받침 번호 중 ㄹ

// 숫자로 끝나는 이름(예: "민지2")은 숫자를 읽는 소리로 판단
const DIGIT_SOUND = {
  0: 'other', // 영
  1: 'rieul', // 일
  2: 'none', // 이
  3: 'other', // 삼
  4: 'none', // 사
  5: 'none', // 오
  6: 'other', // 육
  7: 'rieul', // 칠
  8: 'rieul', // 팔
  9: 'none', // 구
};

/**
 * 마지막 글자의 받침 종류
 * @returns {'none'|'rieul'|'other'|'unknown'}  없음 / ㄹ받침 / 다른 받침 / 알 수 없음(영어, 이모지 등)
 */
export function finalSound(word) {
  const s = String(word ?? '').trimEnd();
  if (!s) return 'unknown';
  const ch = s[s.length - 1];
  const code = ch.charCodeAt(0);
  if (code >= HANGUL_FIRST && code <= HANGUL_LAST) {
    const jong = (code - HANGUL_FIRST) % 28;
    if (jong === 0) return 'none';
    if (jong === RIEUL) return 'rieul';
    return 'other';
  }
  if (ch in DIGIT_SOUND) return DIGIT_SOUND[ch];
  return 'unknown';
}

// [받침 있을 때, 받침 없을 때], rieul: ㄹ받침이면 '받침 없을 때' 쪽을 쓰는지
const PAIRS = [
  { yes: '은', no: '는' },
  { yes: '이', no: '가' },
  { yes: '을', no: '를' },
  { yes: '과', no: '와' },
  { yes: '아', no: '야' }, // 부르는 말: 여름아 / 하루야
  { yes: '이랑', no: '랑' },
  { yes: '으로', no: '로', rieul: true },
  { yes: '으로는', no: '로는', rieul: true },
  { yes: '이에요', no: '예요', unknown: '(이)에요' },
  { yes: '이나', no: '나' },
  { yes: '이라고', no: '라고' },
];

const LOOKUP = {};
for (const p of PAIRS) {
  LOOKUP[p.yes] = p;
  LOOKUP[p.no] = p;
}

/** 지원하는 조사 목록 (README, 에디터에서 사용) */
export const SUPPORTED_JOSA = PAIRS.map((p) => `${p.yes}/${p.no}`);

/**
 * 단어 뒤에 붙일 알맞은 조사를 돌려줍니다. (단어는 포함하지 않음)
 *   josaFor('여름', '는') → '은'
 * 받침을 알 수 없는 경우(영어 이름 등)는 '은(는)'처럼 둘 다 보여 줍니다.
 * 모르는 조사는 그대로 돌려줍니다.
 */
export function josaFor(word, josa) {
  const pair = LOOKUP[josa];
  if (!pair) return josa;
  const sound = finalSound(word);
  if (sound === 'unknown') return fallback(pair);
  if (sound === 'none') return pair.no;
  if (sound === 'rieul' && pair.rieul) return pair.no;
  return pair.yes;
}

function fallback(pair) {
  if (pair.unknown) return pair.unknown;
  // '이랑/랑' → '(이)랑', '으로/로' → '(으)로'
  if (pair.yes.endsWith(pair.no)) return `(${pair.yes.slice(0, -pair.no.length)})${pair.no}`;
  // '은/는' → '은(는)'
  return `${pair.yes}(${pair.no})`;
}

/** 단어 + 조사를 붙여서 돌려줍니다.  withJosa('하늘', '으로') → '하늘로' */
export function withJosa(word, josa) {
  return `${word}${josaFor(word, josa)}`;
}
