import test from 'node:test';
import assert from 'node:assert/strict';
import { TEXT_INKS, TEXT_SIZES, isGripPull, scrollReveal, normalizeTextSize, normalizeTextInk } from '../js/reader/typography-options.js';

test('selected typography round-trips known presets and defaults invalid preferences', () => {
  for (const [id] of TEXT_SIZES) assert.equal(normalizeTextSize(id), id);
  for (const [id] of TEXT_INKS) assert.equal(normalizeTextInk(id), id);
  assert.equal(normalizeTextSize(null), 'm');
  assert.equal(normalizeTextInk('pink'), 'default');
  assert.ok(TEXT_SIZES[0][2] < 15);
});

test('grip requires an intentional vertical upward pull', () => {
  const start = { x: 100, y: 700 };
  assert.equal(isGripPull(start, { x: 110, y: 655 }), true);
  assert.equal(isGripPull(start, { x: 100, y: 690 }), false);
  assert.equal(isGripPull(start, { x: 100, y: 755 }), false);
  assert.equal(isGripPull(start, { x: 150, y: 650 }), false);
});

test('backward scroll reveals only with recent input and enough travel', () => {
  assert.deepEqual(scrollReveal({ last: 210, travel: 0, next: 170, fresh: true }), { travel: 40, reveal: false });
  assert.deepEqual(scrollReveal({ last: 170, travel: 40, next: 150, fresh: true }), { travel: 0, reveal: true });
  assert.deepEqual(scrollReveal({ last: 170, travel: 40, next: 210, fresh: true }), { travel: 0, reveal: false });
  assert.deepEqual(scrollReveal({ last: 210, travel: 40, next: 0, fresh: false }), { travel: 0, reveal: false });
});
