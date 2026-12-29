import { writeBoxSource } from '../../engine/narration-box.js?v=1';
import { parseStory } from '../parser.js?v=stg17';

export const BOARD_NAMES = {
  narration: '지문', dialogue: '대사', messenger: '채팅창', choice: '선택지 분기',
  managerNote: '매니저 노트', journal: '일지', system: '공지', notify: '알림',
  board: '게시판', market: '중고거래', dm: 'DM', story: '스토리', delivery: '배달 현황', live: '게임 방송', guild: '서버 채팅', discord_voice: '디코 음성통화',
  story_vn: '스토리형 블럭', stage: '배경·글상자',
  postit: '포스트잇', poster: '안내문', paperboard: '3D 종이', passport: '여권 도장', document_sheet: '서류', twitter_x: 'X 타임라인', note: '편지 · 쪽지', redact: '검열 문서',
  blackout: '암전', phone: '폰 화면 훔쳐보기', clock: '폰 시계', image: '사진',
  inkdraw: '이어그리기', wires: '전선 끼우기', tapscore: '상단 전자점수판', flashlight: '손전등', scoreboard: '점수판', ending: '엔딩', break: '전환',
  music: '음악', sound: '효과음', ambient: '배경음', cut: '화면 전환', effect: '화면 효과',
};
const lockType = new Set(['goto', 'memory', 'pause', 'rename', 'mood', 'stage', 'timer', 'ending', 'call', 'callend', 'silence', 'matchclock', 'tapscore']);
const modifier = /^\[(?:느림|빠름|망설임|\s*\d+(?:\.\d+)?\s*초(?:\s*(?:뒤|후))?\s*)\]$/;
const conditional = /^\[(?:조건\s*:|아니면|그\s?외|침묵했다면)/;
const newline = (text) => text.match(/\r\n|\n|\r/)?.[0] ?? '\n';

function sourceRows(text) {
  let from = 0;
  return Array.from(text.matchAll(/([^\r\n]*)(\r\n|\n|\r|$)/g)).filter(([raw]) => raw.length)
    .map(([, value, nl], i) => {
      const start = from;
      from += value.length + nl.length;
      return { line: i + 1, start, end: start + value.length, value, nl };
    });
}

export function boardUnits(parsed, text) {
  const rows = sourceRows(text);
  const hints = new Map(parsed.sourceAnchors.map((a) => [a.line, a]));
  const authored = new Map();
  for (const a of parsed.authoredAnchors ?? []) {
    if (!hints.has(a.line)) hints.set(a.line, a);
    if (!authored.has(a.line)) authored.set(a.line, []);
    authored.get(a.line).push(a);
  }
  const blockAt = (a) => a && parsed.story.scenes[a.sceneId]?.blocks[a.index];
  const key = (a) => a && `${a.sceneId}:${a.index}`;
  let sceneId = parsed.story.start;
  const sceneIds = Object.keys(parsed.story.scenes);
  // Resolve source-only message prefixes and indented choice reactions as part of their host.
  for (let i = 0; i < rows.length; i++) {
    if (!modifier.test(rows[i].value.trim())) continue;
    let j = i + 1;
    while (j < rows.length && (!rows[j].value.trim() || modifier.test(rows[j].value.trim()))) j++;
    const next = hints.get(rows[j]?.line);
    if (blockAt(next)?.type === 'messenger') hints.set(rows[i].line, next);
  }
  const units = [];
  let heading = 0;
  let choice = null;
  let section = false;
  for (const row of rows) {
    const trimmed = row.value.trim();
    if (!trimmed) { section = false; continue; }
    const isScene = /^#/.test(row.value);
    if (isScene) {
      // The parser creates an implicit scene if substantive content precedes the first title.
      if (heading === 0 && units.some((u) => u.anchor)) heading = 1;
      sceneId = sceneIds[heading++] ?? sceneId;
    }
    if (conditional.test(trimmed) && /^\[[^\]]+\]$/.test(trimmed)) section = true;
    let a = isScene ? null : hints.get(row.line);
    const indented = /^( {2,}|\t)/.test(row.value);
    if (indented && choice) a = choice;
    else if (!indented) choice = trimmed.startsWith('?') ? a : null;
    if (a) sceneId = a.sceneId;
    const block = blockAt(a);
    const owner = key(a);
    const prev = units.at(-1);
    const type = isScene ? 'scene' : block?.type ?? 'source';
    const paired = trimmed === '[앞 블록과 함께]';
    const controlled = (authored.get(row.line) ?? []).some((entry) => lockType.has(blockAt(entry)?.type));
    const unsafe = section || conditional.test(trimmed) || paired || (Boolean(block?.if) && !indented)
      || Boolean(block?.withPrevious) || controlled || !a || lockType.has(type);
    // 전화 머리 줄 [전화: 해원]: 아래 대사·지문(블록이 따로 없는 줄)까지 한 카드로 묶어 '보며 고치기'
    const callHead = type === 'call' && /^\[(?:전화|통화)(?:\s*[:：][^\]]*)?\]$/.test(trimmed);
    const callOk = callHead && !(section || paired || block?.if || block?.withPrevious || block?.cont);
    if (!a && !isScene && prev?.callBody && !conditional.test(trimmed)) {
      prev.end = row.end;
      prev.lastLine = row.line;
      continue;
    }
    if (owner && prev?.owner === owner) {
      prev.end = row.end;
      prev.lastLine = row.line;
      prev.blocked ||= unsafe;
    } else {
      units.push({ sceneId, type, owner, block, anchor: a, start: row.start, end: row.end,
        line: row.line, lastLine: row.line, blocked: unsafe, ...(callHead ? { callBody: true, visual: callOk } : {}) });
    }
  }
  const counts = new Map();
  for (const u of units) if (u.owner) counts.set(u.owner, (counts.get(u.owner) ?? 0) + 1);
  return units.map(({ callBody, ...u }) => ({ ...u, blocked: u.blocked || counts.get(u.owner) > 1,
    ...(u.visual ? { visual: counts.get(u.owner) === 1 } : {}),
    raw: text.slice(u.start, u.end),
    label: u.type === 'scene' ? '장면' : u.block?.cabinet ? '캐비닛' : u.type === 'receipt' && u.block?.style === 'ticket' ? '티켓' : BOARD_NAMES[u.type] ?? (text.slice(u.start, u.end).match(/^\s*\[([^\]:|]+)/)?.[1] || '원고 설정'),
  }));
}

const errorKey = (p) => p.issues.filter((x) => x.severity === 'error').map((x) => x.message);
function sameIssueSet(before, after, strict = false) {
  const keys = (p) => strict ? p.issues.map((x) => x.message) : errorKey(p);
  const budget = keys(before);
  return keys(after).every((key) => {
    const found = budget.indexOf(key);
    if (found < 0) return false;
    budget.splice(found, 1);
    return true;
  });
}
const checkUnits = (units) => units.map(({ type, sceneId, raw }) => JSON.stringify([type, sceneId, raw]));
const same = (a, b) => a.length === b.length && a.every((n, i) => n === b[i]);
const form = (text, at) => ({ text, start: at, end: at });

export function changeBoardOrder(parsed, text, units, index, delta) {
  const a = units[index], b = units[index + delta];
  if (!a || !b || a.blocked || b.blocked || a.sceneId !== b.sceneId ||
      (units[Math.max(index, index + delta) + 1]?.block?.withPrevious)) return null;
  const first = delta < 0 ? b : a, second = delta < 0 ? a : b;
  const gap = text.slice(first.end, second.start);
  const result = text.slice(0, first.start) + second.raw + gap + first.raw + text.slice(second.end);
  const expected = units.slice();
  [expected[index], expected[index + delta]] = [b, a];
  const rebuilt = parseStory(result);
  if (!sameIssueSet(parsed, rebuilt, true) || !same(checkUnits(expected), checkUnits(boardUnits(rebuilt, result)))) return null;
  return form(result, delta < 0 ? first.start : first.start + second.raw.length + gap.length);
}

export function removeBoardUnit(parsed, text, units, index) {
  const target = units[index];
  if (!target || target.blocked || units[index + 1]?.block?.withPrevious) return null;
  const result = text.slice(0, target.start) + text.slice(target.end);
  const rebuilt = parseStory(result);
  if (!sameIssueSet(parsed, rebuilt, true) ||
      !same(checkUnits(units.filter((_, i) => i !== index)), checkUnits(boardUnits(rebuilt, result)))) return null;
  return form(result, Math.min(target.start, result.length));
}

export function changeBoardSource(parsed, text, unit, raw, selected = raw.length) {
  const next = text.slice(0, unit.start) + raw + text.slice(unit.end);
  if (!sameIssueSet(parsed, parseStory(next))) return null;
  return form(next, unit.start + selected);
}

// Editing a frame must not join/split paragraphs or alter any other markup.
export function changeBoardBox(parsed, text, unit, box) {
  if (unit.type !== 'narration' || unit.blocked || text.slice(unit.start, unit.end) !== unit.raw) return null;
  const before = parsed.story.scenes;
  const stable = (v) => JSON.stringify(v, (_, x) => x && typeof x === 'object' && !Array.isArray(x)
    ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x);
  const apply = (keepBoundary) => {
    const raw = writeBoxSource(unit.raw, box, keepBoundary);
    const next = changeBoardSource(parsed, text, unit, raw, 0);
    if (!next || next.text === text) return next;
    const after = parseStory(next.text).story.scenes;
    const got = after[unit.sceneId]?.blocks[unit.anchor?.index];
    if (got?.type !== 'narration' || stable(got.box ?? null) !== stable(box ?? null)) return null;
    const restored = { ...got };
    if (unit.block.box) restored.box = unit.block.box;
    else delete restored.box;
    const restoredScene = { ...after[unit.sceneId], blocks: after[unit.sceneId].blocks.map((b, i) => i === unit.anchor.index ? restored : b) };
    return stable(before) === stable({ ...after, [unit.sceneId]: restoredScene }) ? next : null;
  };
  return apply(false) ?? (box ? null : apply(true));
}

export function insertBoardBlock(source, at, words) {
  const nl = newline(source);
  // Insert after a complete line (or block), never inside existing prose.
  const before = source.slice(0, at), after = source.slice(at);
  const endBreaks = before.match(/[\r\n]+$/)?.[0].match(/\r\n|\r|\n/g)?.length ?? 0;
  const lead = !before ? '' : nl.repeat(Math.max(0, 2 - endBreaks));
  const startBreaks = after.match(/^[\r\n]+/)?.[0].match(/\r\n|\r|\n/g)?.length ?? 0;
  const tail = !after ? '' : nl.repeat(Math.max(0, 2 - startBreaks));
  const block = words.replace(/\r\n|\r|\n/g, nl);
  const begin = before.length + lead.length;
  return { text: before + lead + block + tail + after, start: begin + block.length, end: begin + block.length, begin };
}

export function bubbleFields(row) {
  const m = row.match(/^([ \t]*(?:\[[^\]\r\n]+\][ \t]*)*)@\s*([^:：]{1,20})[:：][ \t]?(.*)$/);
  if (!m) return null;
  const time = m[1].match(/\[보낸 시각\s*[:：]\s*(\d\d:\d\d)\s*\]/)?.[1] ?? '';
  const unread = m[3].match(/\s*\(\s*\d+(?:\.\d+)?\s*초[ \t]*뒤[ \t]*읽음\s*\)$/)?.[0] ?? '';
  return { raw: row, before: m[1], who: m[2].trim(), text: unread ? m[3].slice(0, -unread.length) : m[3], unread, time };
}

export function updateBubble(before, { who, text, time }) {
  who = who.trim();
  if (!who || who.length > 20 || /[:：\[\]\r\n]/.test(who) || /[\r\n]/.test(text) ||
      (time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))) return null;
  if (before.who === who && before.text === text && before.time === time) return before.raw;
  const prefix = before.before.replace(/\[보낸 시각\s*[:：]\s*\d\d:\d\d\s*\][ \t]*/g, '');
  return `${prefix}${time ? `[보낸 시각: ${time}] ` : ''}@${who}: ${text}${before.unread}`;
}
