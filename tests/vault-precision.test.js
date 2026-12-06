import test from 'node:test';
import assert from 'node:assert/strict';
import { clockTick, timeFromTicks, compassMatch, mirrorTrace } from '../js/reader/blocks/vault-precision.js';

test('the clock rounds to independent twelve-position hands and snaps by five minutes', () => {
  assert.deepEqual([clockTick(0, -4), clockTick(4, 0), clockTick(0, 4), clockTick(-4, 0)], [0, 3, 6, 9]);
  assert.deepEqual(timeFromTicks(0, 0), { hour: 12, minute: 0 });
  assert.deepEqual(timeFromTicks(-1, 15), { hour: 11, minute: 15 });
});

test('the compass checks both exact length and order', () => {
  assert.equal(compassMatch(['U', 'L', 'U'], ['U', 'L', 'U']), true);
  assert.equal(compassMatch(['U', 'U', 'L'], ['U', 'L', 'U']), false);
  assert.equal(compassMatch(['U', 'L'], ['U', 'L', 'U']), false);
});

test('each mirror layout has exactly one valid path and stops at the correct failed fixture', () => {
  const combinations = Array.from({ length: 16 }, (_, i) => [Math.trunc(i / 4), i % 4]);
  for (const answer of combinations) {
    assert.deepEqual(combinations.filter((possible) => mirrorTrace(possible, answer).solved), [answer]);
    assert.equal(mirrorTrace(answer, answer).lines.length, 3);
    assert.equal(mirrorTrace([answer[0], (answer[1] + 1) % 4], answer).stage, 2);
  }
});
