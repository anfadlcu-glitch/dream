/**
 * 원고 붙여넣기 자동 변환
 *
 * 규칙:
 *   "대사"                → 대사 블록 (줄 전체가 따옴표로 감싸져 있을 때)
 *   [카톡] 이름: 내용      → 메신저 블록 (연달아 쓰면 한 대화방으로 묶음)
 *   [시스템] 내용          → 시스템창 (연달아 쓰면 한 창으로 묶음)
 *   나머지                → 지문 (빈 줄로 문단을 나눔)
 *
 * 메신저 이름이 '나'이거나 드림주 이름표({이름} 등)면 독자 본인의 메시지가 돼요.
 * 캐릭터 시트에 없는 이름이 나오면 새 캐릭터를 만들어 줍니다.
 */
import { uniqueId, PALETTE } from './model.js?v=meteor1';

const QUOTES = [
  ['"', '"'], ['“', '”'], ['「', '」'], ['『', '』'], ["'", "'"], ['‘', '’'],
];
const KAKAO = /^\[카톡\]\s*([^:：]+?)\s*[:：]\s*(.*)$/;
const SYSTEM = /^\[시스템\]\s*(.*)$/;

function unquote(line) {
  for (const [open, close] of QUOTES) {
    if (line.length >= 2 && line.startsWith(open) && line.endsWith(close)) {
      const inner = line.slice(open.length, line.length - close.length);
      // "안녕" 하고 "잘 가" 처럼 따옴표가 여러 쌍이면 대사 한 줄로 보지 않음
      if (!inner.includes(open) && !inner.includes(close)) return inner.trim();
    }
  }
  return null;
}

/**
 * @returns {{ blocks: Array, newCharacters: object, counts: object }}
 *   story는 바꾸지 않아요. newCharacters를 직접 story.characters에 합치면 됩니다.
 */
export function convertManuscript(text, story) {
  const blocks = [];
  const newCharacters = {};
  const allChars = () => ({ ...story.characters, ...newCharacters });
  const readerNames = new Set(['나', 'me', ...Object.keys(story.reader?.fields ?? {}).map((k) => `{${k}}`)]);

  let paragraph = [];
  let last = null; // 마지막으로 만든 블록 (메신저·시스템 묶기용)

  const flush = () => {
    if (paragraph.length) {
      blocks.push({ type: 'narration', text: paragraph.join('\n') });
      paragraph = [];
    }
    last = null;
  };

  const resolveSpeaker = (name) => {
    if (readerNames.has(name)) return 'me';
    const chars = allChars();
    for (const [id, c] of Object.entries(chars)) {
      if (c.name === name || c.messengerName === name || id === name) return id;
    }
    const id = uniqueId('char', chars);
    newCharacters[id] = { name, messengerName: name, color: PALETTE[Object.keys(chars).length % PALETTE.length] };
    return id;
  };

  for (const rawLine of String(text ?? '').replace(/\r\n?/g, '\n').split('\n')) {
    const line = rawLine.trim();
    if (!line) {
      // 빈 줄: 지문 문단을 끝냄. 메신저/시스템 묶음은 빈 줄을 건너서도 이어짐
      if (paragraph.length) flush();
      continue;
    }

    const kakao = line.match(KAKAO);
    if (kakao) {
      if (paragraph.length) flush();
      const from = resolveSpeaker(kakao[1].trim());
      const msg = { from, text: kakao[2] };
      if (last?.type === 'messenger') {
        last.messages.push(msg);
      } else {
        last = { type: 'messenger', room: '', messages: [msg] };
        blocks.push(last);
      }
      if (!last.room && from !== 'me') last.room = allChars()[from].messengerName;
      continue;
    }

    const sys = line.match(SYSTEM);
    if (sys) {
      if (paragraph.length) flush();
      if (last?.type === 'system') {
        last.text += `\n${sys[1]}`;
      } else {
        last = { type: 'system', style: 'status', title: '', text: sys[1] };
        blocks.push(last);
      }
      continue;
    }

    const spoken = unquote(line);
    if (spoken !== null) {
      flush();
      blocks.push({ type: 'dialogue', character: '', text: spoken });
      continue;
    }

    if (last) last = null; // 지문이 끼면 메신저/시스템 묶음 끝
    paragraph.push(line);
  }
  flush();

  const counts = {};
  for (const b of blocks) counts[b.type] = (counts[b.type] ?? 0) + 1;
  return { blocks, newCharacters, counts };
}
