import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sceneHeading } from '../js/reader/scene-heading.js';

test('독립 발행 회차는 제목에 적힌 회차 번호를 유지한다', () => {
  assert.equal(sceneHeading('3화', 0, 1), '3화');
  assert.equal(sceneHeading('제 3화: 야간 호출', 0, 1), '제 3화: 야간 호출');
});

test('한 작품에 여러 회차가 있을 때 번호 없는 제목에 번호를 붙인다', () => {
  assert.equal(sceneHeading('야간 호출', 2, 4), '3화 · 야간 호출');
  assert.equal(sceneHeading('', 2, 4), '3화');
  assert.equal(sceneHeading('3화 · 야간 호출', 2, 4), '3화 · 야간 호출');
  assert.equal(sceneHeading('3화재 현장', 2, 4), '3화 · 3화재 현장');
});

test('단편은 작가가 정한 장면 이름만 쓴다', () => {
  assert.equal(sceneHeading('야간 호출', -1, 0), '야간 호출');
  assert.equal(sceneHeading('', -1, 0), '');
});
