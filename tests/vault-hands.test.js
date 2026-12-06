import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyPulse, matchesRhythm, panResult, rhythmDuration, sameBooks } from '../js/reader/blocks/vault-hands.js';

test('책장은 순서와 관계없이 정확한 책만 밀어야 열린다', () => {
  assert.equal(sameBooks([0, 2], new Set([2, 0])), true);
  assert.equal(sameBooks([0, 2], new Set([0, 1, 2])), false);
  assert.equal(sameBooks([0, 2], new Set([0])), false);
});
test('저울은 가짜의 무게 및 좌우 위치와 일치한다', () => {
  assert.equal(panResult(1, 2, 0, false), 0);
  assert.equal(panResult(0, 2, 0, false), 1);
  assert.equal(panResult(1, 0, 0, false), -1);
  assert.equal(panResult(0, 2, 0, true), -1);
});
test('답신은 짧음과 긺을 다른 길이로 구별하고 순서까지 확인한다', () => {
  assert.equal(classifyPulse(rhythmDuration('S')), 'S');
  assert.equal(classifyPulse(rhythmDuration('L')), 'L');
  assert.equal(matchesRhythm(['S', 'S', 'L'], ['S', 'S', 'L']), true);
  assert.equal(matchesRhythm(['S', 'S', 'L'], ['S', 'L', 'S']), false);
  assert.equal(matchesRhythm(['S', 'S', 'L'], ['S', 'S']), false);
});
