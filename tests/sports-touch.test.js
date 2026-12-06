import test from 'node:test';
import assert from 'node:assert/strict';
import { countWindowTrace, makeWindowTrace } from '../js/reader/blocks/sports-touch.js';

const p = (x, y) => ({ x, y });

test('버스 창은 왼쪽에 이미 그려진 안내선을 성공 조건으로 세지 않는다', () => {
  const trace = makeWindowTrace();
  assert.equal(countWindowTrace(trace, p(25, 25), p(185, 178)), false);
  assert.equal(trace.distance, 0);
});

test('오른쪽의 짧고 반복되는 흔들림은 실제 그림을 대신할 수 없다', () => {
  const trace = makeWindowTrace();
  for (let i = 0; i < 50; i++) {
    assert.equal(countWindowTrace(trace, p(298, 90), p(309, 96)), false);
    assert.equal(countWindowTrace(trace, p(309, 96), p(298, 90)), false);
  }
  assert.ok(trace.distance > 122);
});

test('오른쪽 위에서 굽어 아래까지 내려 그리면 한 번에 하트가 완성된다', () => {
  const trace = makeWindowTrace();
  const points = [p(211, 72), p(239, 56), p(266, 55), p(289, 83), p(282, 106), p(261, 137), p(231, 162), p(210, 179)];
  let found = false;
  for (let i = 1; i < points.length; i++) found ||= countWindowTrace(trace, points[i - 1], points[i]);
  assert.equal(found, true);
});
