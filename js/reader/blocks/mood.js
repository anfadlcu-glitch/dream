/**
 * 분위기: 독자 화면의 배경·글자색을 바꿈 (밤, 노을, 빗속, 회상, 위험, 몽환)
 * 장면이 바뀌면 원래대로 돌아가요. 'none'이면 지금 바로 원래대로.
 * 화면에 따로 그리는 건 없어요 (배경이 천천히 바뀜)
 */
import { MOODS } from '../../engine/story.js';

export function drawMood(block, ctx) {
  if (!MOODS.includes(block.mood) || block.mood === 'none') delete ctx.stage.dataset.mood;
  else ctx.stage.dataset.mood = block.mood;
}
