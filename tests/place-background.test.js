// 장소 배경 8종: [배경: 체육관] 문법, 장면을 넘겨도 남고, 세이브에 들어감
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory, PLACE_WORDS } from '../js/editor/parser.js';
import { prepareStory, PLACE_MOODS, MOODS } from '../js/engine/story.js';
import { newGame, step } from '../js/engine/player.js';

test('장소 8종은 모두 분위기 이름으로 쓸 수 있음', () => {
  assert.deepEqual(PLACE_MOODS, ['gym', 'classroom', 'bus', 'rain', 'cafe', 'night', 'corridor', 'paper']);
  for (const p of PLACE_MOODS) assert.ok(MOODS.includes(p), p);
  assert.deepEqual([...new Set(Object.values(PLACE_WORDS))].sort(), [...PLACE_MOODS].sort());
});

test('[배경: 낱말] → mood 블록, 모르는 장소는 경고', () => {
  const r = parseStory('# 시작\n[배경: 체육관]\n공이 튀었다.\n[배경: 방과 후 교실]\n[배경: 우주]\n');
  const blocks = Object.values(r.story.scenes)[0].blocks;
  assert.deepEqual(blocks.slice(0, 3), [{ type: 'mood', mood: 'gym' }, { type: 'narration', text: '공이 튀었다.' }, { type: 'mood', mood: 'classroom' }]);
  assert.equal(r.issues.length, 1);
  assert.match(r.issues[0].message, /없는 장소/);
  // [배경음:]과 헷갈리지 않음
  assert.equal(Object.values(parseStory('# 시작\n[배경음: 빗소리]\n').story.scenes)[0].blocks[0].type, 'ambient');
});

test('장소 배경은 장면이 바뀌어도 남고, [배경: 기본]에서 꺼짐', () => {
  const src = '# 하나\n[배경: 체육관]\n첫 장면.\n-> #둘\n\n# 둘\n둘째 장면.\n[배경: 기본]\n끝.\n';
  const { story } = prepareStory(parseStory(src).story);
  let game = newGame(story);
  const seen = [];
  for (let i = 0; i < 20; i++) {
    const r = step(story, game);
    if (r.kind === 'deadEnd' || r.kind === 'error') break;
    game = r.game;
    if (r.kind === 'block' && r.block.type === 'narration') seen.push([r.block.text, game.place]);
    if (r.kind === 'block' && r.block.type === 'ending') break;
  }
  assert.deepEqual(seen, [['첫 장면.', 'gym'], ['둘째 장면.', 'gym'], ['끝.', undefined]]);
});
