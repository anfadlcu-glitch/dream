import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readChoiceSource, writeChoiceSource } from '../js/editor/write/choice-visual.js';
import { visualBlockTitle } from '../js/editor/write/visual-blocks.js';
import { parseStory } from '../js/editor/parser.js';

const RAW = '? 창밖을 본다\n  커튼 사이로 그림자가 보였다.\n  [소리: 노크]\n? 이불 속으로 숨는다 -> #2';

test('선택지 보며 고치기: 안 고치면 글이 한 글자도 안 바뀌어요', () => {
  assert.equal(writeChoiceSource(readChoiceSource(RAW)), RAW);
});

test('선택지 보며 고치기: 단추 글·반응 글을 고치고, 새 선택지를 더하고, 빈 선택지는 빼요', () => {
  const m = readChoiceSource(RAW);
  assert.equal(m.opts.length, 2);
  assert.equal(m.opts[1].goto, '2');
  m.opts[0].text = '커튼을 연다';
  m.opts[1].bodyText = '숨을 죽였다.\n발소리가 멀어졌다.';
  m.opts[1].bodyDirty = true;
  m.opts.push({ text: '전화를 건다', goto: '', head: '', body: [], bodyText: '', bodyDirty: false });
  m.opts.push({ text: '  ', goto: '', head: '', body: [], bodyText: '', bodyDirty: false });
  const out = writeChoiceSource(m);
  assert.equal(out, '? 커튼을 연다\n  커튼 사이로 그림자가 보였다.\n  [소리: 노크]\n? 이불 속으로 숨는다 -> #2\n  숨을 죽였다.\n  발소리가 멀어졌다.\n? 전화를 건다');
  const { issues } = parseStory(`# 1\n${out}\n\n# 2\n끝\n`);
  assert.deepEqual(issues.filter((i) => i.severity === 'error'), []);
});

test('선택지 보며 고치기: ? 줄이 아닌 글이나 타이머 선택지는 열지 않아요', () => {
  assert.equal(readChoiceSource('[타이머: 10초]\n? 달린다'), null);
  assert.equal(readChoiceSource('? 간다\n그냥 지문'), null);
  assert.equal(visualBlockTitle({ type: 'choice', raw: '? 간다\n? 멈춘다', block: {} }), '선택지 보며 고치기');
  assert.equal(visualBlockTitle({ type: 'choice', raw: '[타이머: 10초]\n? 간다', block: { timer: {} } }), '');
});

test('선택지 가는 곳: 장면 이름은 #·]·-> 를 빼고, 가는 곳을 바꾸면 -> #장면 이 붙어요', async () => {
  const { sceneName } = await import('../js/editor/write/choice-visual.js');
  assert.equal(sceneName(' #숨은 결말] -> '), '숨은 결말');
  const m = readChoiceSource('? 간다\n? 멈춘다 -> #2화');
  m.opts[0].goto = '숨은 결말';
  m.opts[1].goto = '';
  assert.equal(writeChoiceSource(m), '? 간다 -> #숨은 결말\n? 멈춘다');
});
