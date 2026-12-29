import { decodeInlineText } from '../../engine/inline-text.js?v=authorstyle1';
import { sliceTextSpans } from '../../engine/text-spans.js?v=authorstyle1';
/** 작가용 미리보기 시작점. 원본 원고나 발행용 Story는 변경하지 않아요. */
import { normalizeDreamTokens } from '../dream.js';
import { previewBeat } from '../preview-effects.js?v=cinema1';
import { choose } from '../../engine/player.js?v=stg15';
import { hasQuestButtons } from '../../engine/quest-notice.js?v=da2';

const sentences = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('ko', { granularity: 'sentence' }) : null;

function sentenceStart(row, offset) {
  if (sentences) {
    for (const item of sentences.segment(row)) {
      if (offset < item.index + item.segment.length) return item.index;
    }
  }
  // Segmenter가 없는 브라우저에서도 문장부호 다음의 공백은 인식해요.
  let start = 0;
  for (const m of row.matchAll(/[.!?…。！？]+[”’」』"']*\s+/g)) {
    if (m.index + m[0].length > offset) break;
    start = m.index + m[0].length;
  }
  return start;
}

export function previewLocation({ sourceAnchors }, text, start) {
  // selectionStart는 원래 원고 오프셋; 줄/열을 분리해 정규화된 파서 위치로 찾습니다.
  const before = text.slice(0, start);
  const rows = before.split(/\r\n?|\n/);
  const line = rows.length;
  const column = normalizeDreamTokens(rows.at(-1)).length;
  const anchor = sourceAnchors.find((x) => x.line >= line)
    ?? sourceAnchors.at(-1);
  if (!anchor) return null;
  let selectedColumn = anchor.line === line ? column : 0;
  if (anchor.line === line && anchor.sourceLength !== undefined) {
    const row = normalizeDreamTokens(text.split(/\r\n?|\n/)[line - 1] ?? '');
    const parsed = decodeInlineText(row.slice(anchor.column, anchor.column + anchor.sourceLength));
    selectedColumn = anchor.column + parsed.plainAt(Math.max(0, column - anchor.column));
  }
  return { ...anchor, selectedColumn };
}

/** 미리보기용 복사본에만 첫 줄/말풍선을 맞춥니다. 조건부 원고도 바로 볼 수 있게 첫 블록만 엽니다. */
export function applyPreviewLocation(story, game, location) {
  if (!location) return false;
  const { sceneId, index, textAt, column, length, selectedColumn, messageAt } = location;
  const original = story.scenes[sceneId]?.blocks[index];
  if (!original) return false;
  const block = { ...original };
  if (block.type === 'narration' && textAt !== undefined && !block.fx && !block.sfx && !block.spoiler) {
    const row = block.text.slice(textAt, textAt + length);
    const offset = Math.max(0, Math.min(row.length - 1, selectedColumn - column));
    const start = textAt + sentenceStart(row, offset);
    const rest = block.text.slice(start);
    block.text = rest.trimStart();
    if (block.textSpans) block.textSpans = sliceTextSpans(block.textSpans, start + rest.length - block.text.length);
  }
  if (block.type === 'messenger' && messageAt !== undefined) {
    let first = messageAt;
    while (first > 0 && block.messages[first]?.withPrevious === true) first--;
    block.messages = block.messages.slice(first);
  }
  const selected = previewBeat(story.scenes[sceneId].blocks, index, block, true);
  story.scenes[sceneId].blocks = selected.blocks;
  game.sceneId = sceneId;
  game.index = selected.first;
  return true;
}


/** 지정한 블록부터 뒷부분과 연결 장면을 그대로 이어서 재생합니다. */
export function applyPreviewBlock(story, game, { sceneId, index, wholeScene = false }) {
  const scene = story.scenes[sceneId];
  if (!scene || !Number.isInteger(index) || index < 0) return false;
  if (wholeScene) {
    if (index > scene.blocks.length) return false;
    game.sceneId = sceneId;
    game.index = index;
    return true;
  }
  const block = scene.blocks[index];
  if (!block) return false;
  const beat = previewBeat(scene.blocks, index, block, true);
  scene.blocks = beat.blocks;
  game.sceneId = sceneId;
  game.index = beat.first;
  return true;
}

/** 선택의 결과를 미리보기 새 게임에만 적용. 앞 장면의 기록은 추정하지 않아요. */
export function applyPreviewRoute(story, game, { sceneId, index, optionIndex }) {
  const scene = story.scenes[sceneId];
  const block = scene?.blocks[index];
  const key = block?.type === 'choice' ? 'options' : (block?.type === 'system' && block.display === 'popup') || hasQuestButtons(block) ? 'buttons' : null;
  const authored = key && block[key]?.[optionIndex];
  if (!authored) return null;
  // 까다로운 조건은 실제 원고에 그대로 두고, 지정한 갈래의 조건만 이 복사본에서 제외해요.
  const entries = block[key].map((entry, i) => i === optionIndex ? { ...entry, if: undefined } : entry);
  const blocks = scene.blocks.map((entry, i) => i === index ? { ...entry, [key]: entries } : entry);
  const previewStory = { ...story, scenes: { ...story.scenes, [sceneId]: { ...scene, blocks } } };
  return choose(previewStory, { ...game, sceneId, index: index + 1 }, index, optionIndex).game;
}
