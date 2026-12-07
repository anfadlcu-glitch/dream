import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeReceive, receiveScale } from '../js/reader/blocks/sports-rally.js';

test('리시브 15/35% 양쪽 경계를 포함하고 1800ms에 원이 정확히 겹친다', () => {
  assert.equal(receiveScale(0, 1800), 0.2);
  assert.equal(receiveScale(1800, 1800), 1);
  for (const n of [0.85, 1, 1.15]) assert.equal(gradeReceive(n), 0);
  for (const n of [0.65, 0.84, 1.16, 1.35]) assert.equal(gradeReceive(n), 1);
  for (const n of [0.64, 1.36, 2.5]) assert.equal(gradeReceive(n), 2);
});

test('작게 출발한 배구공은 계속 커지며 같은 타이밍 창에 진입한다', () => {
  const speed = 1800;
  for (let ms = 10; ms <= 2200; ms += 10) assert.ok(receiveScale(ms, speed) > receiveScale(ms - 10, speed));
  for (const [elapsed, outcome] of [[1370, 2], [1380, 1], [1620, 0], [1800, 0], [1980, 0], [2000, 1], [2220, 1], [2230, 2]]) {
    assert.equal(gradeReceive(receiveScale(elapsed, speed)), outcome, String(elapsed));
  }
});
