// @ts-check
/**
 * 텍스트 에디터의 '두뇌' (화면 없이 테스트돼요)
 *
 *   buildStory     글 + 작품 정보 → 엔진이 읽는 작품 데이터
 *   applyTool      툴바 버튼: 고른 줄 앞에 문법 붙이기 / 고른 글을 문법으로 감싸기
 *   conditionTag   [이전 선택 조건 넣기] 드롭다운에 쓸 목록과 넣을 글
 *   pushSnapshot   타임머신 (최근 5개만)
 *   findRoom / applyRoom   [카톡] 설정 창: 커서가 있는 대화방 찾기 / 방 설정 줄 넣기·바꾸기
 */
import { parseStory, parseMessengerHeader, messengerHeader } from '../parser.js?v=stg13';
import { blackoutTag } from '../../engine/blackout.js?v=fxs2';
import { normalizeStoryImages } from '../../engine/image-assets.js?v=stg13';
import { CURRENT_SCHEMA_VERSION } from '../../engine/story.js?v=stg13';
import { textStats } from '../../engine/summary.js';
import { loadAvatarRefs } from './avatar-settings.js?v=writeravatar1';

/** 타임머신에 남기는 개수 */
export const SNAPSHOT_MAX = 5;
/** 이만큼(ms) 지나고 글이 바뀌었으면 자동으로 타임머신에 한 칸 */
export const SNAPSHOT_EVERY_MS = 3 * 60 * 1000;

/**
 * @typedef {{ text: string, meta: Record<string, any>, reader: Record<string, any> | null, plain?: boolean, plainFirst?: {id: string, title: string}, plainMore?: Array<{id: string, title: string, text: string}>, autoTitle?: string, avatarRefs?: Record<string, string>, assets?: Record<string, {data: string, alt: string}> }} WriteDoc
 * 작품 정보(제목·분류·테마·이름 칸)는 글과 따로 저장해요. 글을 고쳐도 사라지지 않게.
 * 제목은 작가가 정보 탭에서 직접 바꾸기 전까지는 첫 장면 이름을 따라가요 (autoTitle = 마지막으로 따라간 제목).
 */

/**
 * @param {WriteDoc} doc
 * @param {string} id
 */
export function buildStory(doc, id) {
  if (doc.plain === true) {
    const text = doc.text.replace(/\r\n?/g, '\n');
    doc.meta = Object.assign(doc.meta, { id, title: doc.meta.title ?? '', plainProse: true, hasSound: doc.meta.backgroundSound === 'rain' });
    doc.reader = { fields: {} };
    const first = doc.plainFirst ?? { id: 'post', title: '' };
    const episodes = [{ ...first, text }, ...(doc.plainMore ?? [])];
    const serial = ['ongoing', 'complete'].includes(doc.meta.installmentMode);
    const scenes = Object.fromEntries(episodes.map(ep => [ep.id, {
      ...(serial && ep.title.trim() ? { title: ep.title.trim() } : {}),
      blocks: [{ type: /** @type {const} */ ('narration'), text: ep.text.replace(/\r\n?/g, '\n') }],
    }]));
    /** @type {import('../../types.ts').Story} */
    const story = {
      schemaVersion: CURRENT_SCHEMA_VERSION, meta: doc.meta,
      reader: doc.reader, characters: {}, variables: {}, start: first.id, scenes, endings: {},
    };
    return {
      story, stats: textStats(episodes.reduce((n, ep) => n + ep.text.length, 0)), characters: [], choices: [], sourceAnchors: [], issues: [],
    };
  }
  const parsed = parseStory(doc.text, { id });
  const story = parsed.story;
  const avatars = loadAvatarRefs(doc.avatarRefs);
  for (const c of Object.values(story.characters)) {
    if (Object.hasOwn(avatars, c.name) && Object.hasOwn(doc.assets ?? {}, avatars[c.name])) c.avatarAsset = avatars[c.name];
  }
  // 블록에서 실제로 쓰는 사진만 작품에 전달. 메모나 지문에 ID만 쓴 사진은 로컬에 남아요.
  const assets = normalizeStoryImages({ ...story, meta: doc.meta }, doc.assets);
  if (Object.keys(assets).length) Object.assign(story, { assets });
  // 작품 정보 탭에서 고친 값을 덮어써요 (같은 객체를 그대로 써서, 정보 탭이 고치면 바로 반영)
  if (!doc.meta.title || doc.meta.title === doc.autoTitle) {
    doc.meta.title = story.meta.title;
    doc.autoTitle = story.meta.title;
  }
  story.meta = Object.assign(doc.meta, { id });
  if (doc.reader) story.reader = doc.reader;
  else doc.reader = story.reader;
  return parsed;
}

/** 툴바 버튼 → 줄 앞에 붙는 문법 */
export const LINE_TOOLS = {
  system: '[시스템] ',
  warning: '[경고] ',
  spoiler: '[스포] ',
  slow: '[느림] ',
  fast: '[빠름] ',
  hesitate: '[망설임] ',
  type: '[타자] ',
  blood: '[피] ',
  window: '[창문] ',
  blackout: '[암전] ',
  shake: '[흔들림] ',
  big: '[크게] ',
  small: '[작게] ',
};

/** 툴바 버튼 → 고른 글을 감싸는 종이 기믹 문법 (고른 글이 없으면 자리 글) */
export const WRAP_TOOLS = {
  note: { before: '[접힌쪽지: 오른쪽] 겉면 제목 | ', empty: '안쪽 내용' },
  crumple: { before: '[구겨진종이] ', empty: '펼쳐질 편지 내용' },
  ink: { before: '[비밀잉크: uv] 겉으로 보이는 글 | ', empty: '비밀 글' },
  swap: { before: '[글자바뀜: ', after: ' | 바뀔 문장]', empty: '처음 문장' },
};

const SPEAKER = /^(\s*(?:\[[^\]]*\]\s*)*)@[^:：]+[:：]\s*/;

/**
 * 고른 범위가 걸친 줄들의 [시작, 끝] 위치
 * @param {string} text @param {number} start @param {number} end
 */
function lineRange(text, start, end) {
  const from = text.lastIndexOf('\n', start - 1) + 1;
  let to = text.indexOf('\n', end > start && text[end - 1] === '\n' ? end - 1 : end);
  if (to < 0) to = text.length;
  return [from, to];
}

/**
 * 툴바 버튼 누르기
 * @param {string} text 지금 글
 * @param {number} start 고른 범위 시작 (커서만 있으면 start === end)
 * @param {number} end
 * @param {string} tool LINE_TOOLS·WRAP_TOOLS의 이름, 또는 'kakao'
 * @param {{ speaker?: string, blackoutHoldMs?: number, blackoutColor?: string }} [options] kakao: 말하는 사람
 * @returns {{ text: string, start: number, end: number }} 바뀐 글과 다음에 고를 범위
 */
export function applyTool(text, start, end, tool, options = {}) {
  const wrap = WRAP_TOOLS[/** @type {keyof typeof WRAP_TOOLS} */ (tool)];
  if (wrap) {
    // 고른 글(여러 줄이면 한 줄로)을 감싸서 한 줄로. 앞뒤 글과는 줄을 나눔
    const picked = text.slice(start, end).replace(/\s*\n\s*/g, ' ').trim();
    const body = picked || wrap.empty;
    const lead = start > 0 && text[start - 1] !== '\n' ? '\n' : '';
    const tail = end < text.length && text[end] !== '\n' ? '\n' : '';
    const inserted = `${lead}${wrap.before}${body}${wrap.after ?? ''}${tail}`;
    const next = text.slice(0, start) + inserted + text.slice(end);
    // 고른 글이 없으면 자리 글을 골라 둠 → 바로 덮어쓰기
    const bodyAt = start + lead.length + wrap.before.length;
    return picked ? { text: next, start: bodyAt + body.length, end: bodyAt + body.length } : { text: next, start: bodyAt, end: bodyAt + body.length };
  }

  const prefix = tool === 'kakao' ? `@${(options.speaker ?? '나').trim() || '나'}: ` : tool === 'blackout' ? `${blackoutTag(options.blackoutHoldMs, options.blackoutColor)} ` : LINE_TOOLS[/** @type {keyof typeof LINE_TOOLS} */ (tool)];
  if (!prefix) return { text, start, end };
  const [from, to] = lineRange(text, start, end);
  const lines = text.slice(from, to).split('\n');
  const changed = lines.map((line, i) => {
    if (!line.trim() && lines.length > 1) return line; // 여러 줄을 골랐으면 빈 줄은 그대로
    if (tool === 'kakao') {
      const m = line.match(SPEAKER);
      return m ? m[1] + prefix + line.slice(m[0].length) : prefix + line.trimStart();
    }
    if (tool === 'blackout' && /^\s*\[암전(?:\s*[:：][^\]]*)?\]/.test(line)) {
      return line.replace(/^(\s*)\[암전(?:\s*[:：][^\]]*)?\][\t ]*/, (_, indent) => indent + prefix);
    }
    if (line.trimStart().startsWith(prefix.trim())) return line; // 이미 붙어 있으면 또 붙이지 않음
    // 속도·망설임은 말풍선 앞, 그 밖에는 줄 맨 앞
    return (line.match(/^[\t ]*/)?.[0] ?? '') + prefix + line.trimStart();
  }).join('\n');
  const next = text.slice(0, from) + changed + text.slice(to);
  const caret = from + changed.length;
  return { text: next, start: caret, end: caret };
}

/**
 * 커서가 있는 줄 맨 앞에 끼워 넣기 (인물 칩·조건). 줄에 글이 있으면 새 줄을 만들지 않고 앞에 붙임
 * @param {string} text @param {number} at @param {string} insert
 */
export function insertAtLineStart(text, at, insert) {
  const from = text.lastIndexOf('\n', at - 1) + 1;
  const next = text.slice(0, from) + insert + text.slice(from);
  const caret = text.indexOf('\n', from) < 0 ? next.length : text.indexOf('\n', from) + insert.length;
  return { text: next, start: caret, end: caret };
}

/**
 * [이전 선택 조건 넣기] 드롭다운: 지금까지 쓴 선택지·비밀 잉크
 * @param {{ choices: Array<{ text: string, flag: string }>, story: { variables: Record<string, any> } }} parsed
 */
export function conditionOptions(parsed) {
  const seen = new Set();
  return parsed.choices.filter((c) => c.text.trim() && !seen.has(c.text) && seen.add(c.text)).map((c) => {
    const ink = String(parsed.story.variables[c.flag]?.label ?? '').startsWith('기억');
    const tag = `[${ink ? '봤다면' : '선택했다면'}: ${c.text.replace(/\]/g, '')}] `;
    return { label: `${ink ? '비밀 글을 봤다면' : '골랐다면'}: ${c.text}`, tag };
  });
}

/**
 * 타임머신에 한 칸 넣기 (최근 것이 앞). 바로 앞 칸과 글이 같으면 넣지 않음
 * @param {Array<{ at: number, text: string }>} list
 * @param {string} text
 * @param {number} now
 * @returns {Array<{ at: number, text: string }>}
 */
export function pushSnapshot(list, text, now) {
  const valid = Array.isArray(list) ? list.filter((s) => s && typeof s.text === 'string' && typeof s.at === 'number') : [];
  if (valid[0]?.text === text) return valid;
  return [{ at: now, text }, ...valid].slice(0, SNAPSHOT_MAX);
}

const TOGETHER_TAG = /^(\s*)\[동시\s*발송\][ \t]*/;

/** Match the current actual Kakao message, not a phone app or an Instagram DM. */
export function chatLineControls(parsed, text, start, end = start) {
  const [from, to] = lineRange(text, start, start);
  if (end > to) return null;
  const line = text.slice(0, from).split(/\r\n?|\n/).length;
  const anchor = parsed.sourceAnchors.find((a) => a.line === line && a.messageAt !== undefined);
  const block = anchor && parsed.story.scenes[anchor.sceneId]?.blocks[anchor.index];
  if (block?.type !== 'messenger') return null;
  const msg = block.messages[anchor.messageAt];
  if (!msg || typeof msg.text !== 'string') return null;
  let last = anchor.messageAt;
  while (block.messages[last + 1]?.withPrevious === true) last++;
  const lastAnchor = parsed.sourceAnchors.find((a) => a.sceneId === anchor.sceneId && a.index === anchor.index && a.messageAt === last);
  const previous = block.messages[anchor.messageAt - 1];
  const canRead = block.look?.read !== false && !!lastAnchor && !block.messages[last + 1]?.readAll &&
    block.messages.slice(block.messages.slice(0, last + 1).findLastIndex((m) => m.readAll === true) + 1, last + 1).some((m) => m.from === 'me');
  return {
    from, to, checked: TOGETHER_TAG.test(text.slice(from, to)),
    canGroup: typeof previous?.text === 'string',
    readAtLine: canRead ? lastAnchor.line : null,
  };
}

export function toggleChatTogether(text, start, end, info, on) {
  if (!info || (on && !info.canGroup) || info.checked === on) return { text, start, end };
  const row = text.slice(info.from, info.to);
  const indent = row.match(/^[ \t]*/)?.[0] ?? '';
  const tag = row.match(TOGETHER_TAG);
  const originalPrefix = tag?.[0].length ?? indent.length;
  const prefix = indent + (on ? '[동시 발송] ' : '');
  const next = text.slice(0, info.from) + prefix + row.slice(originalPrefix) + text.slice(info.to);
  const move = (index) => Math.max(info.from + prefix.length, index + prefix.length - originalPrefix);
  return { text: next, start: move(start), end: move(end) };
}

export function insertChatReadMarker(text, start, end, info) {
  if (!info?.readAtLine) return { text, start, end };
  const rows = text.split('\n');
  const index = info.readAtLine - 1;
  const row = rows[index];
  const indent = row.match(/^[ \t]*/)?.[0] ?? '';
  const newline = text.match(/\r?\n/)?.[0] ?? '\n';
  const at = rows.slice(0, index).reduce((n, value) => n + value.length + 1, 0) + row.replace(/\r$/, '').length;
  return { text: text.slice(0, at) + newline + indent + '[마지막 읽음]' + text.slice(at), start, end };
}

/** [카톡] / [메신저: …] 로 시작하는 줄 */
const ROOM_HEAD = /^([ \t]*(?:\[(?:소리|화면)\s*[:：][^\]\r\n]*\][ \t]*)*)\[(카톡|메신저)(?:\s*:\s*([^\]]*))?\]/;
/** 대화방 안에 있어도 되는 줄: @말풍선, [느림]·[빠름]·[망설임], [다음 날]·[날짜: …], 빈 줄, // 메모 */
const IN_CHAT = /^\s*(?:$|@|\/\/|\[(?:\s*\d+(?:\.\d+)?\s*초|느림|빠름|망설임|동시\s*발송|보낸 시각|마지막\s*읽음|다음 날|날짜\s*:)[^\]]*\])/;

/**
 * 커서가 있는 대화방의 [카톡…] 줄 찾기 (커서 줄에서 위로, 대화방 줄만 따라 올라감)
 * @param {string} text @param {number} at
 * @returns {{ from: number, to: number, room: string, look: Record<string, any> } | null} from~to = 줄에서 [카톡…] 부분
 */
export function findRoom(text, at) {
  let lineStart = text.lastIndexOf('\n', at - 1) + 1;
  for (;;) {
    let lineEnd = text.indexOf('\n', lineStart);
    if (lineEnd < 0) lineEnd = text.length;
    const line = text.slice(lineStart, lineEnd);
    const head = line.match(ROOM_HEAD);
    if (head) {
      const { room, look } = parseMessengerHeader(head[3] ?? '');
      return { from: lineStart + head[1].length, to: lineStart + head[0].length, room, look };
    }
    if (!IN_CHAT.test(line) || lineStart === 0) return null;
    lineStart = text.lastIndexOf('\n', lineStart - 2) + 1;
  }
}

/**
 * [카톡] 설정 창의 [적용]
 * - 커서가 대화방 안이면: 그 방의 [카톡…] 줄만 바꿈
 * - 아니면: 커서 줄(고른 줄들) 위에 [카톡…] 줄을 넣고, 그 줄들을 말풍선으로 (빈 줄이면 '@이름: '을 넣고 이어 쓰기)
 * @param {string} text @param {number} start @param {number} end
 * @param {{ room?: string, look?: Record<string, any> }} spec
 * @param {string} [speaker]
 */
export function applyRoom(text, start, end, spec, speaker = '나') {
  const head = messengerHeader(spec);
  const found = findRoom(text, start);
  if (found) {
    const next = text.slice(0, found.from) + head + text.slice(found.to);
    const shift = head.length - (found.to - found.from);
    return { text: next, start: start + shift, end: end + shift };
  }
  const [from, to] = lineRange(text, start, end);
  const picked = text.slice(from, to);
  const who = speaker.trim() || '나';
  if (!picked.trim()) {
    const inserted = `${head}\n@${who}: `;
    const next = text.slice(0, from) + inserted + text.slice(to);
    const caret = from + inserted.length;
    return { text: next, start: caret, end: caret };
  }
  const bubbles = applyTool(picked, 0, picked.length, 'kakao', { speaker: who }).text;
  const inserted = `${head}\n${bubbles}`;
  const caret = from + inserted.length;
  return { text: text.slice(0, from) + inserted + text.slice(to), start: caret, end: caret };
}

/**
 * 「추가 도구」: 화면 블록 예시를 통째로 넣기.
 * 커서 줄이 비어 있으면 그 자리에, 글이 있으면 그 줄 다음에 넣어요. 앞뒤 글과 붙지 않게 빈 줄을 둬요
 * @param {string} text @param {number} at @param {string[]} lines
 */
export function insertScreenTemplate(text, at, lines) {
  const from = text.lastIndexOf('\n', at - 1) + 1;
  const lineEnd = text.indexOf('\n', from) < 0 ? text.length : text.indexOf('\n', from);
  const current = text.slice(from, lineEnd);
  const block = lines.join('\n');
  let before;
  let after;
  if (!current.trim()) {
    before = text.slice(0, from);
    after = text.slice(lineEnd);
  } else {
    before = `${text.slice(0, lineEnd)}\n`;
    after = text.slice(lineEnd);
  }
  if (before.trim() && !before.endsWith('\n\n')) before += before.endsWith('\n') ? '\n' : '\n\n';
  const tail = after.replace(/^\n*/, '');
  const next = `${before}${block}\n${tail ? `\n${tail}` : ''}`;
  const caret = before.length + block.length;
  return { text: next, start: caret, end: caret };
}
