/** 고급 편집기의 표시·탐색 상태. 작품 JSON에는 UI 설정을 넣지 않아요. */
import { newGame } from '../engine/player.js';
import { BLOCK_LABELS, sceneLabel } from './model.js';

export const studioEditKey = (id) => `editor:advanced-edited:${id}`;
export const studioPositionKey = (id) => `editor:studio-position:${id}`;

export const STUDIO_STEPS = [
  { id: 'compose', label: '원고 구성', tabs: ['scenes', 'characters', 'info'],
    intro: '장면과 연출을 배치하고 작품의 인물과 정보를 정리해요.' },
  { id: 'review', label: '흐름·점검', tabs: ['check', 'endings', 'variables'],
    intro: '선택지가 이어지는지 검사하고 엔딩과 기억을 다듬어요.' },
  { id: 'release', label: '발행·관리', tabs: ['publish', 'backup'],
    intro: '독자에게 보이는 버전을 관리하거나 현재 원고를 보관해요.' },
];

export const stepFor = (tab) => STUDIO_STEPS.find((step) => step.tabs.includes(tab)) ?? STUDIO_STEPS[0];

const normalized = (value) => String(value ?? '').normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/\s+/g, '');
export const studioMatches = (query, ...terms) => !normalized(query) || terms.some((term) => normalized(term).includes(normalized(query)));

export function sceneRows(story, query = '') {
  return Object.keys(story.scenes).map((id, index) => ({
    id, index, label: sceneLabel(story, id), count: story.scenes[id].blocks.length,
    start: story.start === id,
  })).filter((row) => studioMatches(query, row.label, row.id, indexLabel(row.index)));
}

export const indexLabel = (index) => String(index + 1).padStart(2, '0');

export function keepStudioPosition(story, saved = {}) {
  const ids = Object.keys(story.scenes);
  const sceneId = Object.hasOwn(story.scenes, saved.sceneId ?? '') ? saved.sceneId
    : Object.hasOwn(story.scenes, story.start) ? story.start : ids[0];
  const count = story.scenes[sceneId]?.blocks.length ?? 0;
  const blockIndex = Number.isInteger(saved.blockIndex) && saved.blockIndex >= 0 && count > 0 ? Math.min(saved.blockIndex, count - 1) : -1;
  return { tab: stepFor(saved.tab).tabs.includes(saved.tab) ? saved.tab : 'scenes', sceneId, blockIndex };
}

export function blockSummary(block, story) {
  if (!block) return { label: '장면 처음', excerpt: '', meta: '' };
  const label = BLOCK_LABELS[block.type]?.label ?? '기타 연출';
  const target = (id) => id ? sceneLabel(story, id) : '';
  let excerpt = block.text || block.title || block.summary || block.name || block.label || '';
  if (block.type === 'messenger') excerpt = block.messages?.find((entry) => entry.text)?.text || block.room || '';
  if (block.type === 'choice' || block.type === 'random') excerpt = (block.options ?? []).map((option) => option.text).filter(Boolean).slice(0, 2).join(' / ');
  if (block.type === 'goto') excerpt = target(block.scene);
  if (block.type === 'ending') excerpt = story.endings[block.endingId]?.title ?? '';
  if (block.type === 'call') excerpt = story.characters[block.from]?.name || block.from || '';
  const details = [];
  if (block.type === 'choice' || block.type === 'random') details.push(`${block.options?.length ?? 0}갈래`);
  if (block.type === 'messenger') details.push(`말풍선 ${block.messages?.length ?? 0}개`);
  if (block.type === 'goto' && !excerpt) details.push('연결 없음');
  if (block.if) details.push('조건');
  if (block.sfx) details.push('소리');
  return { label, excerpt: String(excerpt).replace(/\s+/g, ' ').trim().slice(0, 100), meta: details.join(' · ') };
}

export function studioPreview(story, { sceneId, blockIndex, vars, forceBlock = false } = {}) {
  const game = newGame(story);
  if (Object.hasOwn(story.scenes, sceneId ?? '')) game.sceneId = sceneId;
  game.vars = { ...game.vars, ...vars };
  const scene = story.scenes[game.sceneId];
  const first = Number.isInteger(blockIndex) && blockIndex >= 0 ? scene?.blocks[blockIndex] : null;
  if (!first) return { story, game, label: sceneLabel(story, game.sceneId) };
  game.index = blockIndex;
  const label = `${sceneLabel(story, game.sceneId)} · ${blockIndex + 1}번 ${blockSummary(first, story).label}`;
  if (!first.if || !forceBlock) return { story, game, label };
  // 해당 블록만 미리보기에서 열어요. 원고와 이후 분기 조건은 그대로예요.
  const blocks = [...scene.blocks];
  blocks[blockIndex] = { ...first, if: undefined };
  return { story: { ...story, scenes: { ...story.scenes, [game.sceneId]: { ...scene, blocks } } }, game, label };
}
