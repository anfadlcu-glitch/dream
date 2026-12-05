// [잠금장치] 모양: 다이얼 — 숫자 바퀴를 돌려 맞추는 자물쇠
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';

const src = (shape, answer = '0417') => `# 1
[잠금장치: 금고]
설명: 숫자 바퀴 네 개.
모양: ${shape}
정답: ${answer}
성공: #열림

# 열림
열렸다.
[엔딩: 끝]`;
const lockOf = (story) => story.scenes[story.start].blocks.find((b) => b.type === 'input');

test('모양: 다이얼 → dial 블록, 자리 수 그대로', () => {
  const r = parseStory(src('다이얼'));
  assert.deepEqual(r.issues.filter((i) => i.severity === 'error'), []);
  const b = lockOf(r.story);
  assert.equal(b.dial, true);
  assert.equal(b.digits, 4);
  assert.ok(!JSON.stringify(b).includes('0417'), '정답은 글자 그대로 저장 안 됨');
  assert.deepEqual(prepareStory(r.story).errors, []);
});

test('다이얼 정답에 숫자가 아닌 글자가 있으면 오류', () => {
  const r = parseStory(src('다이얼', '해원'));
  assert.ok(r.issues.some((i) => i.severity === 'error' && i.message.includes('다이얼')));
});

test('다이얼 정답 자리 수가 서로 다르면 오류', () => {
  const r = parseStory(src('다이얼', '0417, 12'));
  assert.ok(r.issues.some((i) => i.severity === 'error' && i.message.includes('다이얼')));
});

test('모양: 키패드는 그대로, 모르는 모양은 경고', () => {
  assert.equal(lockOf(parseStory(src('키패드')).story).dial, undefined);
  const r = parseStory(src('동그라미'));
  assert.ok(r.issues.some((i) => i.severity === 'warning'));
});

test('자리 수 없는 dial 표시는 정리할 때 지워짐', () => {
  const r = parseStory(src('다이얼'));
  const b = lockOf(r.story);
  delete b.digits;
  const { story } = prepareStory(r.story);
  assert.equal(lockOf(story).dial, undefined);
});
