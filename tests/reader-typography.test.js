import test from 'node:test';
import assert from 'node:assert/strict';
import { TEXT_INKS, isGripPull, scrollReveal, readerTextSizePx, normalizeTextInk } from '../js/reader/typography-options.js';

test('size migrates legacy settings and accepts every whole pixel in range', () => {
  for (const [id, pixels] of Object.entries({ xs: 13, s: 15, m: 16, l: 19, xl: 22 })) {
    assert.equal(readerTextSizePx(null, id), pixels);
  }
  for (let px = 13; px <= 22; px++) assert.equal(readerTextSizePx(px, 's'), px);
  assert.equal(readerTextSizePx(undefined), 16);
  assert.equal(readerTextSizePx(12), 13);
  assert.equal(readerTextSizePx(23), 22);
  assert.equal(readerTextSizePx(17.7), 18);
  assert.equal(readerTextSizePx('23', 'l'), 19);
  assert.equal(readerTextSizePx(NaN, '__proto__'), 16);
});

test('selected ink round-trips known presets and falls back safely', () => {
  for (const [id] of TEXT_INKS) assert.equal(normalizeTextInk(id), id);
  assert.equal(normalizeTextInk('pink'), 'default');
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
