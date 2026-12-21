import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatKakaoDate } from '../js/engine/kakao-date.js';
import { indexMessengerThreads } from '../js/reader/blocks/messenger-threads.js';

test('Kakao formats dates using Korean calendar labels, not locale or supplied weekday', () => {
  for (const input of ['2026-12-21','December 21, 2026','Monday, December 21, 2026','2026년 12월 21일 일요일']) {
    assert.deepEqual(formatKakaoDate(input), {text:'2026년 12월 21일 월요일',isDate:true});
  }
  assert.deepEqual(formatKakaoDate('다음 날'),{text:'다음 날',isDate:false});
  assert.deepEqual(formatKakaoDate('2026-02-29'),{text:'2026-02-29',isDate:false});
  assert.equal(formatKakaoDate('2024-02-29').text,'2024년 2월 29일 목요일');
});

test('A Kakao reply can belong to only one root, and roots cannot become hidden replies', () => {
  const {roots,replies}=indexMessengerThreads([
    {messageId:'a',replies:[{messageId:'b'},{messageId:'x'},{messageId:'x'}]},
    {messageId:'b',replies:[{messageId:'x',showInChat:true},{messageId:'y',showInChat:true}]}
  ]);
  assert.deepEqual([...roots], [['a',['x']],['b',['y']]]);
  assert.deepEqual([...replies], [['x',{root:'a',showInChat:false}],['y',{root:'b',showInChat:true}]]);
});
