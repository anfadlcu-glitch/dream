import { test } from 'node:test';
import assert from 'node:assert/strict';
import { receiptWaitDelay } from '../js/reader/blocks/receipt-wait.js';

test('읽음 대기는 1~8초로 제한하고 누락·잘못된 값은 기본으로 처리한다', () => {
  assert.equal(receiptWaitDelay(25), 1000);
  assert.equal(receiptWaitDelay(8001), 8000);
  assert.equal(receiptWaitDelay(3659.65), 3660);
  assert.equal(receiptWaitDelay(), 2500);
  assert.equal(receiptWaitDelay(null), 2500);
  assert.equal(receiptWaitDelay(Infinity), 2500);
});

test('다시 그리기·시간제한 끄기·동작 줄이기·한 번에 보기는 기다리지 않는다', () => {
  for (const key of ['instant', 'noTimer', 'reduceMotion', 'readAll']) {
    assert.equal(receiptWaitDelay(5000, { [key]: true }), 0);
  }
  assert.equal(receiptWaitDelay(5000, { skipping: () => true }), 0);
});
