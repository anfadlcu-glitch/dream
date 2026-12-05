import test from 'node:test';
import assert from 'node:assert/strict';
import { knockBeats } from '../js/reader/blocks/narration.js';

test('only three matching short knock beats use the sequenced reveal', () => {
  assert.deepEqual(knockBeats('똑. 똑. 똑.'), ['똑.', '똑.', '똑.']);
  assert.deepEqual(knockBeats('톡톡.톡톡.톡톡.'), ['톡톡.', '톡톡.', '톡톡.']);
  assert.equal(knockBeats('문이 열렸다. 아무도 없었다. 비가 왔다.'), null);
  assert.equal(knockBeats('똑. 톡. 똑.'), null);
  assert.equal(knockBeats('똑. 똑.'), null);
  assert.equal(knockBeats('똑.\n똑. 똑.'), null);
});
