/**
 * 분위기: 독자 화면의 배경·글자색을 바꿈 (노을, 회상, 위험, 몽환…)
 * 장면이 바뀌면 원래대로 돌아가요. 'none'이면 지금 바로 원래대로.
 *
 * 장소 배경 (PLACE_MOODS: 체육관·교실·버스·빗속·카페·밤하늘·복도·기본 종이)은 따로 깔리는 아주 연한 그림이에요.
 * 다음 장소 배경이 나올 때까지 장면이 바뀌어도 남아요. 'paper'·'none'이면 원래 종이로.
 * 화면에 따로 그리는 글은 없어요 (배경이 천천히 바뀜)
 */
import { MOODS, PLACE_MOODS } from '../../engine/story.js?v=journal2';

export function drawMood(block, ctx) {
  if (PLACE_MOODS.includes(block.mood)) {
    ctx.setPlace?.(block.mood);
    return;
  }
  if (!MOODS.includes(block.mood) || block.mood === 'none') {
    delete ctx.stage.dataset.mood;
    ctx.setPlace?.('paper');
  } else ctx.stage.dataset.mood = block.mood;
}
