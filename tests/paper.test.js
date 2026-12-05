// 종이 기믹 블록 (9버전): 독자가 열 때까지 멈추고, 비밀 잉크는 충분히 본 독자에게만 기억의 조각
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareStory, CURRENT_SCHEMA_VERSION } from '../js/engine/story.js';
import { newGame, step, choose, isPausing } from '../js/engine/player.js';

const make = (blocks) => prepareStory({
  schemaVersion: CURRENT_SCHEMA_VERSION,
  meta: { id: 'p', title: '종이' },
  variables: { m1: { type: 'flag', initial: false } },
  start: 's',
  scenes: { s: { blocks: [...blocks, { type: 'ending', endingId: 'end' }] } },
  endings: { end: { title: '끝' } },
});

test('9버전: 방향·도구는 정해진 값만', () => {
  const { story } = make([{ type: 'note', direction: 'diagonal', title: '', text: 'a' }, { type: 'ink', tool: 'laser', text: '', secret: 'b' }]);
  assert.ok(CURRENT_SCHEMA_VERSION >= 9);
  assert.equal(story.scenes.s.blocks[0].direction, 'right');
  assert.equal(story.scenes.s.blocks[1].tool, 'uv');
});

test('쪽지·종이·잉크는 독자가 [계속]을 누를 때까지 멈춤', () => {
  const { story } = make([{ type: 'note', title: '', text: 'a' }, { type: 'crumple', text: 'b' }]);
  let game = newGame(story);
  for (const type of ['note', 'crumple']) {
    const r = step(story, game);
    assert.equal(r.block.type, type);
    assert.ok(isPausing(r.block));
    game = choose(story, r.game, r.index, 0, { opened: true }).game;
  }
  assert.equal(step(story, game).block.type, 'ending');
});

test('비밀 잉크: 비밀 글을 충분히 본 독자만 기억의 조각과 변수 바꾸기', () => {
  const ink = { type: 'ink', tool: 'uv', text: '겉', secret: '비밀', memory: '기억의 조각: 비밀', effects: [{ set: 'm1', value: true }] };
  const { story } = make([ink]);
  const r = step(story, newGame(story));
  const skipped = choose(story, r.game, r.index, 0, {}).game;
  assert.equal(skipped.vars.m1, false);
  assert.deepEqual(skipped.items, []);
  const seen = choose(story, r.game, r.index, 0, { revealed: true }).game;
  assert.equal(seen.vars.m1, true);
  assert.deepEqual(seen.items, [{ kind: 'memory', name: '기억의 조각: 비밀' }]);
  assert.equal(seen.trail.at(-1).revealed, true);
});
