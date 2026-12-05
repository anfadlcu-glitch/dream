import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PHOTO_GRID, PHOTO_REVEAL_CELLS, PHOTO_START_TURNS, photoStrokeCells, turnPhotoPiece } from '../js/reader/blocks/photo-scene.js';

test('all four original quadrants start rotated and each can be restored using the same action', () => {
  assert.equal(PHOTO_START_TURNS.length, 4);
  for (const orientation of PHOTO_START_TURNS) {
    assert.ok(orientation > 0 && orientation < 4);
    let turn = orientation;
    for (let i = 0; i < 4 - orientation; i++) turn = turnPhotoPiece(turn);
    assert.equal(turn, 0);
  }
});

test('a fast horizontal swipe leaves a continuous, bounded strip', () => {
  const cells = photoStrokeCells({ x: 0, y: 0.15 }, { x: 1, y: 0.15 });
  for (let x = 0; x < PHOTO_GRID; x++) assert.ok(cells.has(PHOTO_GRID + x));
  assert.ok([...cells].every((i) => i >= 0 && i < PHOTO_GRID ** 2));
  assert.ok(cells.size < PHOTO_REVEAL_CELLS);
});

test('two separate horizontal swipes are enough; a repeated swipe cannot raise reveal progress', () => {
  const swipe = (y) => photoStrokeCells({ x: 0, y }, { x: 1, y });
  const first = swipe(0.25);
  assert.equal(new Set([...first, ...swipe(0.25)]).size, first.size);
  assert.ok(new Set([...first, ...swipe(0.75)]).size >= PHOTO_REVEAL_CELLS);
});
