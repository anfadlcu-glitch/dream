import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { newBlock } from '../js/editor/model.js';
import { puzzleCopyLines } from '../js/editor/write/puzzle-copy.js';

function parsed(id, values) {
  const lines = puzzleCopyLines(id, values);
  assert.ok(lines);
  const { story, issues } = parseStory(lines.join('\n'));
  assert.deepEqual(issues, []);
  const checked = prepareStory(story);
  assert.deepEqual([...checked.errors, ...checked.warnings], []);
  return checked.story.scenes[checked.story.start].blocks[0];
}

test('손전등 직접 입력은 예시 대신 작성한 설명·단서·금기만 넣는다', () => {
  const b = parsed('device:flashlight', { text: '불빛을 낮췄다.\n눈에 익은 흔적이었다.', clue: '접힌 출입 기록', taboo: '서랍 위 사진' });
  assert.equal(b.text, '불빛을 낮췄다.\n눈에 익은 흔적이었다.');
  assert.equal(b.clue, '접힌 출입 기록');
  assert.equal(b.taboo, '서랍 위 사진');
  assert.equal(parsed('device:flashlight', { clue: '종이' }).taboo, undefined);
  assert.equal(puzzleCopyLines('device:flashlight', { text: '설명만' }), null);
});

test('조각 퍼즐, 라디오, 숨 고르기 직접 입력은 저장값 그대로 읽힌다', () => {
  const b = parsed('device:jigsaw', { text: '첫 줄\n둘째 줄' });
  assert.equal(b.title, '');
  assert.equal(b.text, '첫 줄\n둘째 줄');
  assert.equal(puzzleCopyLines('device:jigsaw', { title: '닫는 기호]', text: '내용' }), null);
  assert.equal(parsed('device:tune', { target: '101.2', line: '계단 쪽으로 와.' }).line, '계단 쪽으로 와.');
  assert.equal(parsed('fx:breath', { text: '잠깐 숨을 쉬었다.' }).text, '잠깐 숨을 쉬었다.');
});

test('스튜디오의 새 퍼즐은 작가 문구를 자동 입력하지 않는다', () => {
  const story = { characters: {}, meta: {} };
  assert.deepEqual(newBlock('redact', story).parts, [{ text: '' }, { secret: '' }]);
  for (const t of ['flashlight','jigsaw','breath']) assert.equal(newBlock(t, story).text, '');
  assert.equal(newBlock('tune', story).line, '');
});
