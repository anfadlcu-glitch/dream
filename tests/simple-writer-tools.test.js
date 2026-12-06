import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { appendSimpleBranch, simpleLineAction } from '../js/editor/write/simple-tools.js';
import { applyPreviewLocation, previewLocation } from '../js/editor/write/preview-start.js';
import { newGame } from '../js/engine/player.js';

test('plain writing needs no heading and preserves paragraph text', () => {
  const source = '그날은 비가 왔다.\n\n그다음 날은 갰다.';
  const { story, issues } = parseStory(source);
  assert.equal(issues.length, 0);
  const blocks = story.scenes[story.start].blocks;
  assert.deepEqual(blocks.filter((b) => b.type === 'narration').map((b) => b.text), ['그날은 비가 왔다.', '그다음 날은 갰다.']);
  assert.equal(blocks.at(-1).type, 'ending');
});

test('aside and typewriter combine on the selected line and preserve neighbors and existing styles', () => {
  const source = '앞줄.\n[글꾸미기: 밑줄] 이 줄만 바꾼다.\n뒤줄.';
  const start = source.indexOf('이 줄만'), end = start + '이 줄만'.length;
  const aside = simpleLineAction(parseStory(source), source, start, end, 'aside');
  const typed = simpleLineAction(parseStory(aside.text), aside.text, aside.start, aside.end, 'type');
  assert.equal(typed.text.slice(typed.start, typed.end), '이 줄만');
  const parsed = parseStory(typed.text);
  const { story } = parsed;
  const blocks = story.scenes[story.start].blocks;
  assert.deepEqual(blocks.slice(0,3).map((b) => b.text), ['앞줄.', '이 줄만 바꾼다.', '뒤줄.']);
  assert.deepEqual(blocks[1].format, { underline: true, delivery: 'aside', anim: 'typewriter' });
  const game = newGame(story);
  assert.ok(applyPreviewLocation(story, game, previewLocation(parsed, typed.text, typed.start)));
  assert.equal(story.scenes[game.sceneId].blocks[game.index].text, '이 줄만 바꾼다.');
  assert.equal(simpleLineAction(parsed, typed.text, typed.start, typed.end, 'type').text, typed.text);
});

test('line tools reject selections across multiple lines and choices', () => {
  const source = '첫 줄\n둘째 줄\n? 대답';
  const parsed = parseStory(source);
  assert.ok(simpleLineAction(parsed, source, 0, source.indexOf('둘째') + 2, 'aside').error);
  assert.ok(simpleLineAction(parsed, source, source.indexOf('대답'), source.length, 'type').error);
});

test('each new option goes to its own scene without changing original prose', () => {
  const source = '문 앞에 섰다.\n';
  const out = appendSimpleBranch(parseStory(source), source, ['문을 연다', '기다린다']);
  assert.ok(out.text.startsWith(source));
  assert.equal(out.text.slice(out.start, out.start + 1), '\n');
  const { story, issues } = parseStory(out.text);
  assert.deepEqual(issues, []);
  const choice = story.scenes[story.start].blocks.find((b) => b.type === 'choice');
  assert.equal(new Set(choice.options.map((o) => o.goto)).size, 2);
  for (const option of choice.options) assert.equal(story.scenes[option.goto].blocks.at(-1).type, 'ending');
  const closed = source + '[엔딩: 끝]';
  assert.ok(appendSimpleBranch(parseStory(closed), closed, ['A','B']).error);
});
