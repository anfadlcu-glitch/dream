import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crumpleFrame, crumpleProgress, CRUMPLE_PULL_PX, CRUMPLE_RUB_PX } from '../js/reader/blocks/paper.js';

test('종이 모서리는 손을 따라가고 좁은 뭉치에서 같은 꼭짓점 수를 유지하며 펴짐', () => {
  const crushed = crumpleFrame(0);
  const moving = crumpleFrame(0.55, 180, -55);
  const flat = crumpleFrame(1);
  assert.equal(crushed['--crumple-scale-x'], '0.480');
  assert.equal(flat['--crumple-scale-x'], '1.000');
  assert.equal(moving['--crumple-x'], '22px');
  assert.ok(parseFloat(moving['--crumple-y']) < 0);
  assert.ok(parseFloat(moving['--crumple-scale-x']) > parseFloat(crushed['--crumple-scale-x']));
  assert.notEqual(crushed['--crumple-outline'], flat['--crumple-outline']);
  for (const phase of [crushed, moving, flat]) {
    assert.equal(phase['--crumple-outline'].split(',').length, 16);
  }
  assert.ok(parseFloat(flat['--crumple-creases']) > 0, '다 펴도 옅은 주름이 남아야 함');
});

test('손을 끌거나 제자리에서 문지르거나 여러 번 나누어 끌 수 있음', () => {
  assert.equal(crumpleProgress(0, CRUMPLE_PULL_PX, 0, CRUMPLE_PULL_PX), 1);
  assert.equal(crumpleProgress(0, 0, 0, CRUMPLE_RUB_PX), 1);
  const partial = crumpleProgress(0, 0, 60, 60);
  assert.ok(partial > 0 && partial < 1);
  assert.equal(crumpleProgress(partial, 0, -60, 60), 1);
  assert.equal(crumpleProgress(0, 1200, 1200, 2000), 1);
});
