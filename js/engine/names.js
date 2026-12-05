/**
 * 드림주 이름 치환
 *
 * 본문에 쓰는 자리표시자:
 *   {이름}         → 여름
 *   {성}{이름}     → 한여름
 *   {이름:은}      → 여름은   (조사 자동: 하루라면 '하루는')
 *   {애칭:아}      → 름이야
 *   {$haru_love}   → 변수 값 (상태창에 호감도 보여 줄 때)
 *   {지금시각} {읽은시간} {엔딩수} → 독자 쪽 사실 (facts, 읽기 화면이 넣어 줌. 독자 이름처럼 밑줄은 안 침)
 *
 * 작품에 없는 이름표({없는칸})는 건드리지 않고 그대로 둡니다.
 */
import { josaFor } from './josa.js';

const PLACEHOLDER = /\{(\$?)([^{}:\s]+)(?::([^{}\s]+))?\}/g;
export const NAME_MAX_LENGTH = 12;

/** 이름 표시용 표식 (화면에서 밑줄로 바꿈). 작가 글에는 나올 수 없는 '사용자 정의 영역' 글자 */
export const NAME_MARK_START = '\uE000';
export const NAME_MARK_END = '\uE001';

/**
 * @param mark true면 드림주 이름이 들어간 자리를 표식으로 감쌈 (화면에서 라벤더 밑줄)
 */
export function fillText(text, { names = {}, vars = {}, mark = false, facts = null } = {}) {
  if (typeof text !== 'string') return '';
  const clean = mark ? text.replace(/[\uE000\uE001]/g, '') : text;
  return clean.replace(PLACEHOLDER, (whole, isVar, key, josa) => {
    let value;
    let fact = false;
    if (isVar) {
      if (!Object.hasOwn(vars, key)) return whole;
      value = vars[key];
      if (typeof value === 'boolean') value = value ? '예' : '아니오';
    } else {
      if (Object.hasOwn(names, key)) value = names[key];
      else if (facts && Object.hasOwn(facts, key)) {
        value = facts[key];
        fact = true;
      } else return whole;
    }
    value = String(value);
    const filled = josa ? value + josaFor(value, josa) : value;
    return mark && !isVar && !fact ? NAME_MARK_START + filled + NAME_MARK_END : filled;
  });
}

/**
 * 독자가 입력한 이름을 정리합니다.
 * 빈칸이면 작가가 정한 기본값을 쓰고, 너무 긴 이름은 자릅니다.
 */
export function resolveNames(story, input = {}) {
  const fields = story.reader?.fields ?? {};
  const out = {};
  for (const [key, def] of Object.entries(fields)) {
    const raw = typeof input[key] === 'string' ? input[key].replace(/[{}]/g, '').trim() : '';
    out[key] = (raw || def.default || key).slice(0, NAME_MAX_LENGTH);
  }
  return out;
}
