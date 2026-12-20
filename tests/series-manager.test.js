import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seriesBadge, suggestedNo, rootChoices, seriesReady } from '../js/platform/series-manager.js';

const works = [
  { id: 'r', title: '시설관리과 1화', series_id: null, series_no: null, series_done: false },
  { id: 'e2', title: '시설관리과 2화', series_id: 'r', series_no: 2 },
  { id: 'e3', title: '시설관리과 3화', series_id: 'r', series_no: 3 },
  { id: 'x', title: '다른 단편', series_id: null, series_no: null },
];

test('연재 묶기: 첫 화 후보는 자기 자신·다른 회차를 빼요', () => {
  assert.deepEqual(rootChoices(works, works[3]).map((w) => w.id), ['r']);
  assert.deepEqual(rootChoices(works, works[1]).map((w) => w.id), ['r', 'x']);
});

test('연재 묶기: 다음 번호 추천과 목록 배지', () => {
  assert.equal(suggestedNo(works, 'r'), 4);
  assert.equal(suggestedNo(works, 'r', 'e3'), 3);
  assert.equal(suggestedNo(works, 'x'), 2);
  assert.equal(seriesBadge(works[1], works), '「시설관리과 1화」의 2화');
  assert.equal(seriesBadge(works[0], works), '첫 화 · 회차 3개');
  assert.equal(seriesBadge(works[3], works), null);
  assert.equal(seriesReady({ id: 'old' }), false, '서버에 연재 칸이 없으면 버튼을 숨겨요');
});
