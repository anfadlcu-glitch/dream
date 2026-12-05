/** 작가용 미리보기 시작점. 원본 원고나 발행용 Story는 변경하지 않아요. */
import { normalizeDreamTokens } from '../dream.js';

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
  return anchor ? { ...anchor, selectedColumn: anchor.line === line ? column : 0 } : null;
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
    block.text = block.text.slice(textAt + sentenceStart(row, offset)).trimStart();
  }
  if (block.type === 'messenger' && messageAt !== undefined) block.messages = block.messages.slice(messageAt);
  delete block.if;
  story.scenes[sceneId].blocks[index] = block;
  game.sceneId = sceneId;
  game.index = index;
  return true;
}
