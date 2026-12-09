// 연출 보관함: 모든 연출 카드에 그 연출만의 그림이 있어요
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EFFECTS } from '../js/editor/write/effect-library.js';
import { hasCardArt } from '../js/editor/write/card-art.js';

test('연출 보관함의 모든 카드에 따로 그린 그림이 있다', () => {
  const missing = EFFECTS.filter(({ id }) => !hasCardArt(id)).map(({ id }) => id);
  assert.deepEqual(missing, [], `그림이 없는 연출: ${missing.join(', ')}`);
});
