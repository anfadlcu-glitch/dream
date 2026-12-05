// 공유 카드 이미지: 줄바꿈 계산 (그리기는 브라우저에서 확인)
import { test } from 'node:test';
import assert from 'node:assert/strict';

// card-image.js는 화면 모듈(dom.js)을 불러오지만 wrapText만 쓰므로 그대로 import 가능
const { wrapText } = await import('../js/reader/card-image.js');
const measure = (s) => Array.from(s).length * 10; // 한 글자 = 10px

test('폭을 넘으면 줄바꿈, 줄 수가 넘치면 …', () => {
  assert.deepEqual(wrapText('가나다라마바', 30, measure), ['가나다', '라마바']);
  assert.deepEqual(wrapText('첫 줄\n둘째', 100, measure), ['첫 줄', '둘째']);
  assert.deepEqual(wrapText('가나다라마바사아', 30, measure, 2), ['가나다', '라마…']);
});
test('영어 단어는 되도록 자르지 않고, 너무 길면 자름', () => {
  assert.deepEqual(wrapText('ab cdef', 50, measure), ['ab', 'cdef']);
  assert.deepEqual(wrapText('abcdefgh', 30, measure), ['abc', 'def', 'gh']);
  assert.deepEqual(wrapText('', 30, measure), ['']);
});
