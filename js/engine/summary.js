// @ts-check
/**
 * 작품 요약 정보 (발행할 때 자동 계산)
 *   storyChars: 분량 — 독자가 읽는 글자 수 (공백 포함)
 *   storyHook:  탐색 '첫 문장 블라인드 뽑기'에 보여 줄 첫 2줄 (지문 또는 카톡)
 */
// @ts-expect-error Browser cache key; restore NodeNext's type below.
import { plainEpisodes as browserPlainEpisodes } from './plain-prose.js?v=proseserial1';
/** @type {typeof import('./plain-prose.js').plainEpisodes} */
const plainEpisodes = browserPlainEpisodes;
import { fillText } from './names.js';
import { orderedEpisodeIds } from './series.js';

/** @typedef {import('../types.ts').Story} Story */

const TEXT_KEYS = ['text', 'prompt', 'caption', 'question', 'body'];

/**
 * 블록 안의 글을 모두 셈 (text·prompt 등, 말풍선·대사 줄·선택지까지)
 * @param {Story} story
 */
export function storyChars(story) {
  const prose = plainEpisodes(story);
  if (prose !== null) return prose.reduce((n, ep) => n + ep.text.length, 0);
  let n = 0;
  for (const scene of Object.values(story?.scenes ?? {})) n += sceneChars(scene);
  return n;
}

/**
 * 장면 하나의 글자 수
 * @param {import('../types.ts').Scene | undefined} scene
 */
export function sceneChars(scene) {
  let n = 0;
  const visit = (node, depth) => {
    if (depth > 4 || !node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item, depth + 1);
      return;
    }
    if (node.type === 'story_vn' && Array.isArray(node.scenes)) {
      for (const scene of node.scenes) {
        for (const chunk of [scene?.speaker,scene?.text,...(Array.isArray(scene?.choices) ? scene.choices.map(c=>c?.label) : [])]) {
          if (typeof chunk === 'string') n += chunk.replace(/\{[^{}]*\}/g, '이름').length;
        }
      }
      return;
    }
    if (node.type === 'document_sheet') {
      const fields = [node.title, node.issuer, node.tag, node.subtitle, node.left, node.right, node.body, node.total, node.note];
      if (node.visible === true) {
        if (Array.isArray(node.headers)) fields.push(...node.headers);
        if (Array.isArray(node.rows)) for (const row of node.rows) if (Array.isArray(row)) fields.push(...row);
      }
      for (const text of fields) if (typeof text === 'string') n += text.replace(/\{[^{}]*\}/g, '이름').length;
      return;
    }
    if (node.type === 'discord_voice' && Array.isArray(node.lines)) {
      for (const line of node.lines) {
        for (const chunk of [line?.text, line?.cue, line?.cueAfter]) {
          if (typeof chunk === 'string') n += chunk.replace(/\{[^{}]*\}/g, '이름').length;
        }
      }
      return;
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === 'pages' && node.type === 'managerNote' && Array.isArray(value)) {
        for (const page of value) if (typeof page === 'string') n += page.replace(/\{[^{}]*\}/g, '이름').length;
      } else if (TEXT_KEYS.includes(key) && typeof value === 'string') n += value.replace(/\{[^{}]*\}/g, '이름').length;
      else if (typeof value === 'object') visit(value, depth + 1);
    }
  };
  visit(scene?.blocks, 0);
  return n;
}

/**
 * 일반 연재 작품의 회차 목록 = 장면 순서 그대로 (첫 장면부터)
 * 제목이 없으면 "1화"처럼 번호로
 * @param {Story} story
 * @returns {Array<{ id: string, no: number, title: string, chars: number }>}
 */
export function episodeList(story) {
  const ids = orderedEpisodeIds(story);
  return ids.map((id, i) => ({
    id,
    no: i + 1,
    title: String(story.scenes[id]?.title ?? '').trim() || `${i + 1}화`,
    chars: sceneChars(story.scenes[id]),
  }));
}

/**
 * 엔딩 수집률: 이 브라우저에서 본 엔딩 / 전체
 * @param {Story} story
 * @param {string[]} seen
 */
export function endingProgress(story, seen) {
  const ids = Object.keys(story?.endings ?? {});
  const got = ids.filter((id) => seen.includes(id)).length;
  return { got, total: ids.length, rate: ids.length ? got / ids.length : 0 };
}

/** "02 / 05" */
export function endingCounter({ got, total }) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(got)} / ${pad(total)}`;
}

/**
 * 첫 장면에서 처음 나오는 글 2줄. 드림주 이름 자리는 기본 이름으로 채움
 * 카톡이면 "은우: 자?" 모양. 없으면 null
 * @param {Story} story
 * @param {number} [max] 글자 수 제한
 */
export function storyHook(story, max = 200) {
  const prose = plainEpisodes(story);
  if (prose !== null) {
    const first = prose[0].text.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 2).join('\n');
    return !first ? null : first.length > max ? `${first.slice(0, max - 1)}…` : first;
  }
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
