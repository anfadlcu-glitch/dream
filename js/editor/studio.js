/** 고급 편집기의 표시·탐색 상태. 작품 JSON에는 UI 설정을 넣지 않아요. */
import { matchClockBefore } from '../engine/matchclock.js';
import { STAGE_PLACES } from '../engine/stage.js?v=8';
import { newGame } from '../engine/player.js?v=stg13';
import { previewBeat } from './preview-effects.js?v=cinema1';
import { BLOCK_LABELS, sceneLabel } from './model.js?v=stg13';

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
  if (block.type === 'tapscore') excerpt = block.action === 'end' ? '숨기기' : `${block.home}:${block.away} → ${block.target}`;
  if (block.type === 'matchclock') excerpt = block.action === 'end' ? '숨기기' : [block.label, block.time].filter(Boolean).join(' · ');
  if (block.type === 'goto') excerpt = target(block.scene);
  if (block.type === 'ending') excerpt = story.endings[block.endingId]?.title ?? '';
  if (block.type === 'call') excerpt = story.characters[block.from]?.name || block.from || '';
  if (block.type === 'market') excerpt = [block.item?.name, block.item?.price].filter(Boolean).join(' · ');
  if (block.type === 'dm' || block.type === 'story') excerpt = block.account ? `@${block.account}` : '';
  if (block.type === 'story_vn') excerpt = [block.scenes?.[0]?.speaker, block.scenes?.[0]?.text].filter(Boolean).join(' · ');
  if (block.type === 'stage') excerpt = [block.image ? story.assets?.[block.image]?.alt || '사진' : block.place ? STAGE_PLACES[block.place] : block.reset ? '처음 배경으로' : '',
    block.home || typeof block.y === 'number' ? '글상자 자리' : ''].filter(Boolean).join(' · ');
  if (block.type === 'delivery') excerpt = block.store || '';
  if (block.type === 'guild') excerpt = [block.server, block.channel && `#${block.channel}`].filter(Boolean).join(' · ');
  if (block.type === 'live') excerpt = [block.channel, block.title].filter(Boolean).join(' · ');
  if ((block.type === 'market' || block.type === 'dm') && !excerpt) excerpt = block.messages?.find((m) => m.text)?.text ?? '';
  const details = [];
  if (block.type === 'story_vn') details.push(`씬 ${block.scenes?.length ?? 0}개`);
  if (block.type === 'choice' || block.type === 'random') details.push(`${block.options?.length ?? 0}갈래`);
  if (['messenger', 'market', 'dm'].includes(block.type)) details.push(`말풍선 ${block.messages?.length ?? 0}개`);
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
  const beat = previewBeat(scene.blocks, blockIndex, first, forceBlock);
  game.index = beat.first;
  const clock = matchClockBefore(scene.blocks, game.index, game.vars);
  if (clock) game.matchClock = clock;
  const label = `${sceneLabel(story, game.sceneId)} · ${blockIndex + 1}번 ${blockSummary(first, story).label}`;
  return { story: { ...story, scenes: { ...story.scenes, [game.sceneId]: { ...scene, blocks: beat.blocks } } }, game, label };
}
