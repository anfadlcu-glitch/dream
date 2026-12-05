import test from 'node:test';
import assert from 'node:assert/strict';
import { tactileGestureCompletes } from '../js/reader/blocks/tactile.js';

test('종이는 한 번 가로로 밀어 열고, 페이지를 세로로 움직이거나 짧게 스치면 열리지 않는다', () => {
  assert.equal(tactileGestureCompletes('flip', -58, 12, 355), true);
  assert.equal(tactileGestureCompletes('flip', 58, 80, 355), false);
  assert.equal(tactileGestureCompletes('flip', 15, 0, 355), false);
  assert.equal(tactileGestureCompletes('flip', 36, 0, 160), true);
});

test('김 서린 유리는 단 한 번의 충분한 스와이프로 방향 상관없이 닦인다', () => {
  assert.equal(tactileGestureCompletes('glass', 43, 30, 355), true);
  assert.equal(tactileGestureCompletes('glass', 0, -56, 355), true);
  assert.equal(tactileGestureCompletes('glass', 8, -5, 355), false);
});

test('빛에 비추는 종이는 쓸기 대신 잠깐 눌러 주는 동작만 기다린다', () => {
  assert.equal(tactileGestureCompletes('impress', 100, 100, 355), false);
});
