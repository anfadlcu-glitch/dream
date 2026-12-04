import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, choose, visibleOptions } from '../js/engine/player.js';

const story = {
  start: 'a',
  variables: {
    love: { type: 'number', initial: 0 },
    saw: { type: 'flag', initial: false },
  },
  scenes: {
    a: {
      blocks: [
        { type: 'narration', text: '첫 문장' },
        { type: 'narration', text: '폰 본 사람만', if: { flag: 'saw' } },
        {
          type: 'choice',
          options: [
            { text: '본다', effects: [{ set: 'saw', value: true }] },
            { text: '고백', goto: 'c', if: { var: 'love', op: '>=', value: 50 } },
            { text: '간다', goto: 'b', effects: [{ add: 'love', value: 5 }] },
          ],
        },
        { type: 'narration', text: '선택 후 이어짐' },
      ],
      next: 'b',
    },
    b: { blocks: [{ type: 'ending', endingId: 'e1' }] },
    c: { blocks: [] },
  },
};

test('조건이 안 맞는 블록은 건너뛴다', () => {
  let g = newGame(story);
  let r = step(story, g);
  assert.equal(r.block.text, '첫 문장');
  r = step(story, r.game);
  assert.equal(r.block.type, 'choice', '폰 안 봤으니 두 번째 블록은 건너뜀');
});

test('선택지에서는 멈춰 있다 (세이브해도 선택지가 다시 나옴)', () => {
  let g = newGame(story);
  g = step(story, g).game;
  const r1 = step(story, g);
  const r2 = step(story, r1.game);
  assert.equal(r1.index, r2.index);
});

test('조건부 선택지는 조건이 맞을 때만 보인다', () => {
  const g = newGame(story);
  const block = story.scenes.a.blocks[2];
  assert.deepEqual(visibleOptions(block, g.vars).map((o) => o.index), [0, 2]);
  assert.deepEqual(visibleOptions(block, { love: 50 }).map((o) => o.index), [0, 1, 2]);
});

test('goto 없는 선택지는 같은 장면에서 이어진다', () => {
  let g = step(story, newGame(story)).game;
  const res = choose(story, g, 2, 0);
  assert.equal(res.moved, false);
  assert.equal(res.game.vars.saw, true);
  const r = step(story, res.game);
  assert.equal(r.block.text, '선택 후 이어짐');
});

test('goto 선택지는 다른 장면으로 이동하고 변수가 바뀐다', () => {
  const res = choose(story, newGame(story), 2, 2);
  assert.equal(res.moved, true);
  assert.equal(res.game.sceneId, 'b');
  assert.equal(res.game.vars.love, 5);
  assert.equal(res.changes[0].delta, 5);
  assert.deepEqual(res.game.trail, []);
});

test('조건이 안 맞는 선택지는 고를 수 없다', () => {
  assert.throws(() => choose(story, newGame(story), 2, 1));
});

test('장면이 끝나면 next 장면으로, 엔딩에서는 endingId가 기록된다', () => {
  let g = choose(story, newGame(story), 2, 0).game;
  g = step(story, g).game; // '선택 후 이어짐'
  const r = step(story, g);
  assert.equal(r.kind, 'scene');
  assert.equal(r.game.sceneId, 'b');
  const end = step(story, r.game);
  assert.equal(end.block.type, 'ending');
  assert.equal(end.game.endingId, 'e1');
  assert.equal(step(story, end.game).kind, 'deadEnd');
});

test('블록도 next도 없는 장면은 막다른 길', () => {
  assert.equal(step(story, { ...newGame(story), sceneId: 'c' }).kind, 'deadEnd');
});

test('없는 장면이면 error', () => {
  assert.equal(step(story, { ...newGame(story), sceneId: 'zzz' }).kind, 'error');
});

test('trail에 본 블록과 고른 선택지가 남는다 (불러오기용)', () => {
  let g = step(story, newGame(story)).game;
  g = choose(story, g, 2, 0).game;
  assert.deepEqual(g.trail, [{ index: 0 }, { index: 2, option: 0 }]);
});

test('장면 이동(goto) 블록: 조건이 맞으면 이동, 아니면 건너뜀', () => {
  const s = {
    start: 'a',
    variables: { love: { type: 'number', initial: 0 } },
    scenes: {
      a: {
        blocks: [
          { type: 'goto', scene: 'b', if: { var: 'love', op: '>=', value: 50 } },
          { type: 'goto', scene: '' }, // 가는 곳 비어 있음 → 무시
          { type: 'narration', text: '호감도가 낮다' },
        ],
      },
      b: { blocks: [{ type: 'narration', text: '고백 장면' }] },
    },
  };
  const low = step(s, newGame(s));
  assert.equal(low.block.text, '호감도가 낮다');

  const high = step(s, { ...newGame(s), vars: { love: 60 } });
  assert.equal(high.kind, 'scene');
  assert.equal(high.game.sceneId, 'b');
  assert.equal(step(s, high.game).block.text, '고백 장면');

  const broken = { ...s, scenes: { a: { blocks: [{ type: 'goto', scene: 'zzz' }] } } };
  assert.equal(step(broken, newGame(broken)).kind, 'error');
});
