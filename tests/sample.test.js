// 샘플 작품이 망가지지 않았는지 확인: 경고 없음, 모든 엔딩에 도달 가능, 막다른 길 없음
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepareStory } from '../js/engine/story.js';
import { newGame, step, choose, visibleOptions } from '../js/engine/player.js';

const raw = JSON.parse(readFileSync(new URL('../stories/sample.json', import.meta.url), 'utf8'));
const { story, errors, warnings } = prepareStory(raw);

test('샘플 작품: 에러·경고 없음', () => {
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
});

/** 가능한 모든 선택을 다 해 보면서 도착한 엔딩을 모은다 */
function explore() {
  const endings = new Set();
  const deadEnds = [];
  const queue = [newGame(story)];
  let guard = 0;
  while (queue.length && guard++ < 10000) {
    let game = queue.shift();
    while (true) {
      const r = step(story, game);
      if (r.kind === 'deadEnd' || r.kind === 'error') {
        if (!game.endingId) deadEnds.push(game.sceneId);
        break;
      }
      game = r.game;
      if (r.kind === 'block' && r.block.type === 'choice') {
        const opts = visibleOptions(r.block, game.vars);
        if (opts.length === 0) deadEnds.push(game.sceneId);
        for (const { index } of opts) queue.push(choose(story, game, r.index, index).game);
        break;
      }
      if (r.kind === 'block' && r.block.type === 'ending') {
        endings.add(r.block.endingId);
        break;
      }
    }
  }
  return { endings, deadEnds };
}

test('샘플 작품: 엔딩 3개 이상, 모두 도달 가능, 막다른 길 없음', () => {
  const { endings, deadEnds } = explore();
  assert.ok(Object.keys(story.endings).length >= 3);
  assert.deepEqual([...endings].sort(), Object.keys(story.endings).sort());
  assert.deepEqual(deadEnds, []);
});
