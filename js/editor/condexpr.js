// @ts-check
/**
 * [조건: …] 안의 글 → 엔진 조건 객체 (conditions.js 모양)
 *
 *   해원을_믿음                       기억(예/아니오)이 켜져 있으면
 *   NOT 해원을_믿음 / !해원을_믿음     꺼져 있으면  (아님·않음도 돼요: 해원을_믿음 아님)
 *   일기 AND 사진 / 일기 그리고 사진   둘 다
 *   일기 OR 사진 / 일기 또는 사진      하나라도
 *   신뢰 >= 3 / 의심 < 2 / 침묵횟수 = 0   숫자 비교
 *   (일기 OR 사진) AND NOT 거짓말       괄호로 묶기
 *
 * 글을 코드로 실행하지 않고, 정해진 낱말만 읽어서 객체로 바꿔요.
 * 우선순위: NOT > AND > OR
 */

/** 변수 이름: 한글·영문·숫자·밑줄 (숫자로 시작하면 안 됨) */
export const VAR_NAME = /^[\p{L}_][\p{L}\p{N}_]{0,30}$/u;
/** 작가가 쓸 수 없는 이름: 자동으로 붙는 이름(c1, m1, s1…)과 자바스크립트 특수 이름 */
export function reservedName(name) {
  return /^[cmsl]\d+$/i.test(name) || ['__proto__', 'constructor', 'prototype'].includes(name);
}

const OPS = { '>=': '>=', '<=': '<=', '>': '>', '<': '<', '==': '==', '=': '==', '!=': '!=' };
const WORDS = {
  and: 'AND', AND: 'AND', 그리고: 'AND', '&&': 'AND', '&': 'AND',
  or: 'OR', OR: 'OR', 또는: 'OR', '||': 'OR', '|': 'OR',
  not: 'NOT', NOT: 'NOT', '!': 'NOT',
};

/**
 * @param {string} src
 * @returns {{ cond: any, names: Array<{ name: string, number: boolean }>, error?: string }}
 */
export function parseCondition(src) {
  /** @type {Array<{ name: string, number: boolean }>} */
  const names = [];
  const tokens = tokenize(String(src ?? ''));
  if (typeof tokens === 'string') return { cond: null, names, error: tokens };
  if (!tokens.length) return { cond: null, names, error: '조건이 비어 있어요.' };
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  /** @returns {any} */
  const orExpr = () => {
    const parts = [andExpr()];
    while (peek()?.type === 'OR') {
      next();
      parts.push(andExpr());
    }
    return parts.length === 1 ? parts[0] : { any: parts };
  };
  const andExpr = () => {
    const parts = [notExpr()];
    while (peek()?.type === 'AND') {
      next();
      parts.push(notExpr());
    }
    return parts.length === 1 ? parts[0] : { all: parts };
  };
  /** @returns {any} */
  const notExpr = () => {
    if (peek()?.type === 'NOT') {
      next();
      return { not: notExpr() };
    }
    const atom = atomExpr();
    // 뒤에 붙는 부정: "일기 아님", "일기 않음"
    if (peek()?.type === 'POSTNOT') {
      next();
      return { not: atom };
    }
    return atom;
  };
  /** @returns {any} */
  const atomExpr = () => {
    const t = next();
    if (!t) throw new Error('조건이 중간에 끝났어요.');
    if (t.type === '(') {
      const inner = orExpr();
      if (next()?.type !== ')') throw new Error('괄호 ")"가 닫히지 않았어요.');
      return inner;
    }
    if (t.type !== 'NAME') throw new Error(`"${t.text}" 자리에 기억 이름이 와야 해요.`);
    if (!VAR_NAME.test(t.text)) throw new Error(`"${t.text}"는 기억 이름으로 쓸 수 없어요. (한글·영문·숫자·밑줄만, 숫자로 시작 X)`);
    if (peek()?.type === 'OP') {
      const op = next().text;
      const value = next();
      if (value?.type !== 'NUM') throw new Error(`"${t.text} ${op}" 뒤에는 숫자를 써 주세요.`);
      names.push({ name: t.text, number: true });
      return { var: t.text, op: OPS[op], value: Number(value.text) };
    }
    names.push({ name: t.text, number: false });
    return { flag: t.text };
  };

  try {
    const cond = orExpr();
    if (pos < tokens.length) throw new Error(`"${tokens[pos].text}" 앞에 AND나 OR가 필요해요.`);
    return { cond, names };
  } catch (e) {
    return { cond: null, names, error: e instanceof Error ? e.message : String(e) };
  }
}

/** @returns {Array<{ type: string, text: string }> | string} 실패하면 오류 글 */
function tokenize(src) {
  const out = [];
  const re = /\s*(>=|<=|==|!=|&&|\|\||[()<>=!&|]|-?\d+(?:\.\d+)?(?![\p{L}_])|[\p{L}\p{N}_]+|\S)/uy;
  let m;
  re.lastIndex = 0;
  while (re.lastIndex < src.length && (m = re.exec(src))) {
    const text = m[1];
    if (text === '(' || text === ')') out.push({ type: text, text });
    else if (text in OPS) out.push({ type: 'OP', text });
    else if (WORDS[text] || WORDS[text.toLowerCase()]) out.push({ type: WORDS[text] ?? WORDS[text.toLowerCase()], text });
    else if (text === '아님' || text === '않음' || text === '아니면') out.push({ type: 'POSTNOT', text });
    else if (/^-?\d+(?:\.\d+)?$/.test(text)) out.push({ type: 'NUM', text });
    else if (/^[\p{L}\p{N}_]+$/u.test(text)) out.push({ type: 'NAME', text });
    else return `"${text}"는 조건에 쓸 수 없는 글자예요.`;
    if (!src.slice(re.lastIndex).trim()) break;
  }
  return out;
}
