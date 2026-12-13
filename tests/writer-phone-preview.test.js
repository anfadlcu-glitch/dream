import { test } from 'node:test';
import assert from 'node:assert/strict';
import { previewBeat, previewStopIndex } from '../js/editor/preview-effects.js';
import { choose, newGame } from '../js/engine/player.js';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { PHONE_ARRIVAL_EXAMPLE } from '../js/editor/write/phone-arrivals-editor.js';

const fixture = () => prepareStory(parseStory([
  '# 밤', ...PHONE_ARRIVAL_EXAMPLE, '', '[카톡: 이준]', '@나: 안 자.', '', '그 뒤의 이야기',
].join('\n')).story).story;

test('작가 스마트폰 블록 미리보기는 기존 카톡방까지만 연결한다', () => {
  const story = fixture();
  const scene = story.scenes[story.start];
  const original = structuredClone(scene.blocks);
  const { first, blocks } = previewBeat(scene.blocks, 0, scene.blocks[0], true);
  const last = previewStopIndex(scene.blocks, 0);
  assert.equal(first, 0);
  assert.equal(last, 2);
  assert.deepEqual(scene.blocks, original);
  scene.blocks = [...blocks.slice(0, last), { type: 'ending', endingId: 'writer-preview-stop' }];
  assert.deepEqual(scene.blocks.map(b => b.type), ['phone', 'messenger', 'ending']);
  assert.equal(choose(story, newGame(story), 0, 0, { opened: [], phoneArrived: 1 }).game.trail[0].phoneArrived, 1);
});

test('다른 방, 사이에 지문, 폴더폰, 알림 없는 폰은 미리보기를 늘리지 않는다', () => {
  const story = fixture();
  const [phone, room, prose] = story.scenes[story.start].blocks;
  assert.equal(previewStopIndex([phone, {...room, room:'다른 방'}], 0), 1);
  assert.equal(previewStopIndex([phone, prose, room], 0), 1);
  assert.equal(previewStopIndex([{...phone, model:'flip'}, room], 0), 1);
  assert.equal(previewStopIndex([{...phone, arrivals:[]}, room], 0), 1);
  assert.equal(previewStopIndex([prose, {...prose, withPrevious:true}], 0), 2);
});

test('미리보기에서 조건으로 닫힌 카톡은 강제로 열리지 않는다', () => {
  const story = fixture();
  const scene = story.scenes[story.start];
  const [phone, room] = scene.blocks;
  const gated = {...room, if: { flag: 'chat' }};
  const source = [phone, gated];
  const { blocks } = previewBeat(source, 0, phone, true);
  scene.blocks = blocks.slice(0, previewStopIndex(source, 0));
  assert.equal(scene.blocks[1].if.flag, 'chat');
  assert.equal(choose(story, newGame(story), 0, 0, { opened: [], phoneArrived: 1 }).game.trail[0].phoneArrived, undefined);
});
