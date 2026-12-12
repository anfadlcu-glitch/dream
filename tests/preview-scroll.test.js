import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scrollPreviewBy } from '../js/editor/write/preview-scroll.js';

const area = (scrollTop, scrollHeight, clientHeight) => ({scrollTop,scrollHeight,clientHeight});
test('미리보기 위 스와이프는 가장 안쪽을 먼저, 끝이면 부모까지 같은 제스처로 스크롤한다', () => {
  const demo = area(90, 300, 200), sheet = area(0, 620, 400);
  assert.equal(scrollPreviewBy([demo,sheet],65),65);
  assert.equal(demo.scrollTop,100);
  assert.equal(sheet.scrollTop,55);
  assert.equal(scrollPreviewBy([demo,sheet],-130),-130);
  assert.equal(demo.scrollTop,0);
  assert.equal(sheet.scrollTop,25);
});
test('양쪽 끝에서 넘치는 스와이프 거리는 소비하지 않는다', () => {
  const demo = area(30, 300, 200), sheet = area(4, 400, 380);
  assert.equal(scrollPreviewBy([demo,sheet],100),86);
  assert.equal(scrollPreviewBy([demo,sheet],-140),-120);
});
