import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { normalizePostitNote, POSTIT_STYLE_NAMES } from '../js/engine/postit.js';

test('포스트잇: 작가가 고른 글꼴·잉크·기울기·정렬과 표지가 파서와 저장을 지나도 남아요', () => {
  const script = [
    '[포스트잇: 판]',
    '노랑(글꼴=문예 명조, 잉크=빨강, 기울기=왼쪽, 표지=2004년, 정렬=가운데): 첫 메모.',
    '하늘(글꼴=scribble, 기울기=none):',
    '둘째 메모 첫 줄.',
    '둘째 메모 둘째 줄.',
    '보라: 세 번째 메모.',
  ].join('\n');
  const parsed = parseStory(script);
  assert.deepEqual(parsed.issues, []);
  const { story } = prepareStory(parsed.story);
  assert.deepEqual(story.scenes[story.start].blocks[0].notes, [
    { color: 'yellow', text: '첫 메모.', font: 'classic', ink: 'red', tilt: 'left', align: 'center', label: '2004년' },
    { color: 'sky', text: '둘째 메모 첫 줄.\n둘째 메모 둘째 줄.', font: 'scribble', tilt: 'none' },
    { color: 'purple', text: '세 번째 메모.' },
  ]);
});

test('포스트잇: 허용된 이름만 남기고 본문·표지는 문자열로 읽어요', () => {
  assert.deepEqual(Object.keys(POSTIT_STYLE_NAMES.font), ['classic', 'linen', 'clean', 'roundplay', 'scribble']);
  assert.deepEqual(normalizePostitNote(null), { color: 'yellow', text: '' });
  assert.deepEqual(normalizePostitNote({
    color: '#fefefe', text: '<b>원문</b>', font: 'url(https://example.org/test)', ink: 'styles',
    tilt: '99deg', align: 'justify', label: '2004년\r\n 3월', css: 'arbitrary',
  }), { color: 'yellow', text: '<b>원문</b>', label: '2004년  3월' });
  assert.equal(normalizePostitNote({ label: '가'.repeat(50), text: '가'.repeat(300) }).label.length, 32);
  assert.equal(normalizePostitNote({ text: '가'.repeat(300) }).text.length, 200);
});
