// @ts-check
/**
 * 작품 요약 정보 (발행할 때 자동 계산)
 *   storyChars: 분량 — 독자가 읽는 글자 수 (공백 포함)
 *   storyHook:  탐색 '첫 문장 블라인드 뽑기'에 보여 줄 첫 2줄 (지문 또는 카톡)
 */
import { fillText } from './names.js';

/** @typedef {import('../types.ts').Story} Story */

const TEXT_KEYS = ['text', 'prompt', 'caption', 'question', 'body'];

/**
 * 블록 안의 글을 모두 셈 (text·prompt 등, 말풍선·대사 줄·선택지까지)
 * @param {Story} story
 */
export function storyChars(story) {
  let n = 0;
  const visit = (node, depth) => {
    if (depth > 4 || !node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item, depth + 1);
      return;
    }
    for (const [key, value] of Object.entries(node)) {
      if (TEXT_KEYS.includes(key) && typeof value === 'string') n += value.replace(/\{[^{}]*\}/g, '이름').length;
      else if (typeof value === 'object') visit(value, depth + 1);
    }
  };
  for (const scene of Object.values(story?.scenes ?? {})) visit(scene?.blocks, 0);
  return n;
}

/**
 * 첫 장면에서 처음 나오는 글 2줄. 드림주 이름 자리는 기본 이름으로 채움
 * 카톡이면 "은우: 자?" 모양. 없으면 null
 * @param {Story} story
 * @param {number} [max] 글자 수 제한
 */
export function storyHook(story, max = 200) {
  const names = Object.fromEntries(Object.entries(story?.reader?.fields ?? {}).map(([k, f]) => [k, f?.default || k]));
  const fill = (s) => fillText(String(s ?? ''), { names }).trim();
  const lines = [];
  const scene = story?.scenes?.[story?.start];
  // 블록 종류가 여러 가지라 여기서는 느슨하게 다룸
  for (const block of /** @type {any[]} */ (scene?.blocks ?? [])) {
    if (lines.length >= 2) break;
    if (block.if) continue; // 조건부 글은 독자마다 달라서 건너뜀
    if (block.type === 'narration' || block.type === 'dialogue') {
      const id = block.character;
      const who = block.type === 'dialogue' ? (id === 'me' ? '나' : story.characters?.[id]?.name) : null;
      for (const line of fill(block.text).split('\n').filter(Boolean)) {
        if (lines.length < 2) lines.push(who ? `${who}: ${line}` : line);
      }
    } else if (block.type === 'messenger') {
      for (const m of block.messages ?? []) {
        if (lines.length >= 2 || m?.divider !== undefined || !m?.text) continue;
        const who = m.from === 'me' ? '나' : story.characters?.[m.from]?.messengerName ?? story.characters?.[m.from]?.name ?? '';
        lines.push(`${who}: ${fill(m.text)}`);
      }
    }
  }
  if (!lines.length) return null;
  const text = lines.join('\n');
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

/** 1분에 읽는 글자 수 (한국어 평균 정도) */
export const READ_CHARS_PER_MINUTE = 600;

/**
 * 글자 수 → { chars, minutes }
 * @param {number} chars
 * @returns {import('../types.ts').TextStats}
 */
export function textStats(chars) {
  const n = Math.max(0, Math.round(Number(chars) || 0));
  return { chars: n, minutes: n ? Math.max(1, Math.round(n / READ_CHARS_PER_MINUTE)) : 0 };
}

/** "2,400자 · 약 4분" */
export function formatStats({ chars, minutes }) {
  return `${chars.toLocaleString('ko-KR')}자 · 약 ${minutes}분`;
}

/** 목록 숫자: 999 → "999", 1234 → "1,234", 12345 → "1.2만", 1230000 → "123만" */
export function compactCount(value) {
  const n = Math.max(0, Math.floor(Number(value) || 0));
  if (n < 10000) return n.toLocaleString('ko-KR');
  const man = n / 10000;
  return `${man < 100 ? Math.floor(man * 10) / 10 : Math.floor(man)}만`;
}
