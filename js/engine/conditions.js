/**
 * 조건 판단기
 *
 * 작품 JSON의 "if"에 들어가는 조건을 보고 참(true)/거짓(false)을 알려 줍니다.
 * 조건은 글(문자열)이 아니라 정해진 모양의 객체로만 씁니다.
 * → 작가가 코드를 몰래 넣을 수 없고, 에디터에서 드롭다운으로 만들기 쉬워요.
 *
 * 쓸 수 있는 조건 모양:
 *   { "flag": "saw_phone" }                      폰을 봤으면 참
 *   { "flag": "saw_phone", "value": false }      폰을 안 봤으면 참
 *   { "var": "haru_love", "op": ">=", "value": 50 }  숫자 비교
 *   { "all": [조건, 조건] }                       모두 참이면 참 (그리고)
 *   { "any": [조건, 조건] }                       하나라도 참이면 참 (또는)
 *   { "not": 조건 }                              반대
 *   조건이 없으면(빈칸)                           항상 참
 */

export const OPERATORS = {
  '>=': { label: '이상', test: (a, b) => a >= b },
  '<=': { label: '이하', test: (a, b) => a <= b },
  '>': { label: '초과', test: (a, b) => a > b },
  '<': { label: '미만', test: (a, b) => a < b },
  '==': { label: '같음', test: (a, b) => a === b },
  '!=': { label: '다름', test: (a, b) => a !== b },
};

export function evaluate(cond, vars = {}) {
  if (cond === undefined || cond === null) return true;
  if (typeof cond !== 'object' || Array.isArray(cond)) return false;

  if ('all' in cond) return Array.isArray(cond.all) && cond.all.every((c) => evaluate(c, vars));
  if ('any' in cond) return Array.isArray(cond.any) && cond.any.some((c) => evaluate(c, vars));
  if ('not' in cond) return !evaluate(cond.not, vars);

  if ('flag' in cond) {
    const want = cond.value === undefined ? true : Boolean(cond.value);
    return Boolean(vars[cond.flag]) === want;
  }

  if ('var' in cond) {
    const op = OPERATORS[cond.op];
    if (!op) return false;
    const current = Number(vars[cond.var] ?? 0);
    const target = Number(cond.value);
    if (Number.isNaN(current) || Number.isNaN(target)) return false;
    return op.test(current, target);
  }

  // 모르는 조건(오타나 미래 버전 기능)은 안전하게 '거짓'으로 처리
  return false;
}

/** 조건 안에서 쓰인 변수 이름을 모두 모아 줍니다 (작품 검사용) */
export function variablesInCondition(cond, out = []) {
  if (!cond || typeof cond !== 'object') return out;
  if (Array.isArray(cond.all)) cond.all.forEach((c) => variablesInCondition(c, out));
  if (Array.isArray(cond.any)) cond.any.forEach((c) => variablesInCondition(c, out));
  if (cond.not) variablesInCondition(cond.not, out);
  if (typeof cond.flag === 'string') out.push(cond.flag);
  if (typeof cond.var === 'string') out.push(cond.var);
  return out;
}
