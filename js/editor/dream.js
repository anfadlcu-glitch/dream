// @ts-check
/**
 * 드림주 이름 자리 정리
 *
 * 1. 일괄 치환: 원고에 임시로 쓴 'ㅇㅇ', 'OOO' 같은 자리를 {이름}으로 바꾸고,
 *    바로 뒤의 조사도 함께 묶어요.  ㅇㅇ는 → {이름:는}  (독자 이름이 '하늘'이면 '하늘은')
 * 2. {{name}} 문법: 다른 곳에서 쓰던 {{name}} / {{이름}}도 같은 방식으로 받아 줘요.
 *
 * 조사 판단은 엔진의 josa.js가 해요 (받침 유무, ㄹ받침 '로' 예외 등).
 */
import { SUPPORTED_JOSA } from '../engine/josa.js';

/** 임시 이름 자리로 자주 쓰는 표기 */
export const DREAM_PLACEHOLDERS = ['ㅇㅇ', 'OOO', '○○○', '○○', '◯◯'];

/** 붙여 쓸 수 있는 조사 (긴 것부터 맞춰 봄: '이랑'이 '이'보다 먼저) */
const JOSA = [...new Set(SUPPORTED_JOSA.flatMap((pair) => pair.split('/')))].sort((a, b) => b.length - a.length);

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const HANGUL = /[가-힣]/;

/**
 * 자리 표기 뒤에 조사가 붙어 있으면 함께 {이름:조사}로
 * 조사 다음 글자가 한글이면(예: ㅇㅇ이다 → '이'는 조사가 아님) 조사로 보지 않아요.
 * @param {string} text
 * @param {string[]} tokens
 * @returns {{ text: string, count: number }}
 */
function replaceTokens(text, tokens) {
  if (!tokens.length) return { text, count: 0 };
  const pattern = new RegExp(`(${tokens.map(escape).join('|')})`, 'g');
  let count = 0;
  let result = '';
  let i = 0;
  for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
    result += text.slice(i, m.index);
    let end = m.index + m[0].length;
    let josa = '';
    for (const j of JOSA) {
      if (text.startsWith(j, end) && !HANGUL.test(text[end + j.length] ?? '')) {
        josa = j;
        break;
      }
    }
    end += josa.length;
    result += josa ? `{이름:${josa}}` : '{이름}';
    count += 1;
    i = end;
    pattern.lastIndex = end;
  }
  return { text: result + text.slice(i), count };
}

/**
 * [드림주 일괄 치환] 버튼
 * @param {string} text 원고
 * @param {string[]} [tokens] 바꿀 표기 (기본: ㅇㅇ, OOO, ○○ …)
 */
export function replaceDreamName(text, tokens = DREAM_PLACEHOLDERS) {
  // 긴 표기부터 (OOO가 OO보다 먼저)
  return replaceTokens(String(text ?? ''), [...tokens].filter(Boolean).sort((a, b) => b.length - a.length));
}

/** {{name}}, {{이름}} → {이름} (+ 뒤 조사) : 파서가 글을 읽기 전에 자동으로 */
export function normalizeDreamTokens(text) {
  return replaceTokens(text, ['{{name}}', '{{ name }}', '{{이름}}', '{{ 이름 }}']).text;
}
