import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeReceive, receiveScale } from '../js/reader/blocks/sports-rally.js';

test('리시브 15/35% 양쪽 경계를 포함하고 1800ms에 원이 정확히 겹친다', () => {
  assert.equal(receiveScale(0, 1800), 2.5);
  assert.equal(receiveScale(1800, 1800), 1);
  for (const n of [0.85, 1, 1.15]) assert.equal(gradeReceive(n), 0);
  for (const n of [0.65, 0.84, 1.16, 1.35]) assert.equal(gradeReceive(n), 1);
  for (const n of [0.64, 1.36, 2.5]) assert.equal(gradeReceive(n), 2);
});
