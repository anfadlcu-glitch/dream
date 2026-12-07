// @ts-check
/** 줄 단위 [소리] 문법을 넣되 고른 문장과 그 앞뒤 원고는 지우지 않아요.
 * @param {string} text
 * @param {number} start
 * @param {number} end
 * @param {string} name 효과음 목록의 문법 이름
 * @param {number} [repeat] 전체 클립 재생 횟수
 */
export function insertSound(text, start, end, name, repeat = 1) {
  const lineStart = start === 0 ? 0 : text.lastIndexOf('\n', start - 1) + 1;
  const lineEnd = text.indexOf('\n', start);
  const line = text.slice(lineStart, lineEnd < 0 ? text.length : lineEnd);
  const indent = line.match(/^[\t ]*/)?.[0] ?? '';
  const position = lineStart + indent.length;
  const tag = `[소리: ${name}${[2, 3].includes(repeat) ? ` | ${repeat}회` : ''}]`;
  // 선택하지 않았다면 문장을 통째로 연출해요. 문법만 있는 빈 줄에도 사용 가능.
  if (start === end) {
    const oldTag = /^\[소리\s*:[^\]\r\n]*\][\t ]*/.exec(line.slice(indent.length))?.[0] ?? '';
    const body = line.slice(indent.length + oldTag.length);
    const inserted = tag + (body ? ' ' : '');
    const next = text.slice(0, position) + inserted + text.slice(position + oldTag.length);
    const caret = position + inserted.length;
    return { text: next, start: caret, end: caret };
  }

  const picked = text.slice(start, end);
  if (!picked.trim()) return { text, start, end };
  const begin = Math.max(start, position);
  const before = text.slice(position, begin);
  // 다른 효과 태그 직후의 본문만 골라도 문법이 한 줄에 중첩되도록 해요.
  const tags = /^(?:\[[^\]\n]+\][\t ]*)+$/.test(before);
  const old = /^\[소리\s*:[^\]\r\n]*\][\t ]*/.exec(tags ? before : text.slice(begin))?.[0] ?? '';
  const at = tags ? position : begin;
  const tagEnd = at + old.length;
  const lead = !tags && before ? '\n' + indent : '';
  const tail = end < text.length && text[end] !== '\n' && text[end - 1] !== '\n' ? '\n' + indent : '';
  const first = lead + tag + ' ';
  const body = text.slice(tagEnd, end);
  const next = text.slice(0, at) + first + body + tail + text.slice(end);
  const caret = at + first.length + body.length;
  return { text: next, start: caret, end: caret };
}
