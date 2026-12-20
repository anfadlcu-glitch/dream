import { test } from 'node:test';
import assert from 'node:assert/strict';
import { workStatus, STATUS_LABELS } from '../js/platform/work-status.js';

test('작품 상태 딱지: 연재중 · 완결 · 단편을 고르고, 모르면 붙이지 않아요', () => {
  assert.equal(workStatus({ series_total: 3, series_done: false, installment_mode: null }), 'ongoing');
  assert.equal(workStatus({ series_total: 3, series_done: true }), 'complete');
  assert.equal(workStatus({ installment_mode: 'ongoing' }), 'ongoing');
  assert.equal(workStatus({ installment_mode: 'complete' }), 'complete');
  assert.equal(workStatus({ installment_mode: null }), 'short');
  assert.equal(workStatus({ title: '옛 목록 (칸 없음)' }), null);
  assert.deepEqual(Object.values(STATUS_LABELS), ['연재중', '완결', '단편']);
});
