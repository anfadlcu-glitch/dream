import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareStory } from '../js/engine/story.js';
import { newGame, step } from '../js/engine/player.js';
import { canStack, cleanStage, nextStage, stageView } from '../js/engine/stage.js';
import { isSpoken, styleSpeech } from '../js/engine/speech.js';
import { usedImageIds } from '../js/engine/image-assets.js';
import { parseStory } from '../js/editor/parser.js';

const make = (blocks, meta = {}) => prepareStory({ schemaVersion: 25, meta: { id: 't', title: 't', ...meta }, start: 'a',
  scenes: { a: { blocks: [...blocks, { type: 'goto', scene: 'b' }] }, b: { blocks: [{ type: 'narration', text: '끝' }] } } }).story;

test('한 화면 설정이 없는 작품은 그대로 스크롤', () => {
  assert.equal(make([]).meta.stage, undefined);
  assert.equal(make([], { stage: 'x', speech: 'constructor' }).meta.stage, undefined);
  assert.equal(make([], { speech: 'constructor' }).meta.speech, undefined);
});
test('이상한 값은 기본값으로 다듬는다', () => {
  assert.deepEqual(cleanStage({ at: '__proto__', stack: 3, image: 'https://x', place: 'gym' }), { at: 'bottom', stack: 'short', place: 'gym' });
  const [block] = make([{ type: 'stage', at: 'left', image: 'javascript:1', place: 'nope' }]).scenes.a.blocks;
  assert.deepEqual({ at: block.at, image: block.image, place: block.place }, { at: undefined, image: undefined, place: undefined });
});
test('배경과 자리는 장면이 바뀌어도 세이브에 남는다', () => {
  const story = make([{ type: 'stage', image: 'img-one' }, { type: 'stage', at: 'top' }], { stage: { place: 'night' } });
  let game = newGame(story);
  for (let i = 0; i < 3; i++) game = step(story, game).game;
  assert.equal(game.sceneId, 'b');
  assert.deepEqual(game.stage, { image: 'img-one', at: 'top' });
  assert.deepEqual(stageView(story.meta.stage, game.stage), { at: 'top', image: 'img-one' });
});
test('사진은 연한 장소 그림보다 먼저고, 기본으로 되돌릴 수 있다', () => {
  const blocks = [{ type: 'mood', mood: 'gym' }, { type: 'stage', image: 'img-one', at: 'top' }, { type: 'mood', mood: 'rain' }, { type: 'mood', mood: 'paper' }];
  const run = (base) => {
    const story = make(blocks, { stage: base });
    let game = newGame(story);
    return blocks.map(() => { game = step(story, game).game; const v = stageView(story.meta.stage, game.stage, game.place); return v.image ?? v.place; });
  };
  assert.deepEqual(run({ place: 'night' }), ['gym', 'img-one', 'img-one', 'night']);
  assert.deepEqual(run({ image: 'img-base' }), ['img-base', 'img-one', 'img-one', 'img-base']);
  assert.equal(nextStage({ image: 'img-a', at: 'top' }, { reset: true, at: 'base' }), undefined);
});
test('배경으로 쓴 사진은 발행할 때 빠지지 않는다', () => {
  assert.deepEqual([...usedImageIds(make([{ type: 'stage', image: 'img-mid' }], { stage: { image: 'img-first' } }))].sort(), ['img-first', 'img-mid']);
});
test('지문만 쌓고 대사·문서·연출 문장은 따로 보여 준다', () => {
  const n = (text, more) => ({ type: 'narration', text, ...more });
  assert.equal(canStack(n('독백')), true);
  assert.equal(canStack(n('"대사"')), false);
  assert.equal(canStack(n('쾅', { screenFx: 'shake' })), false);
  assert.equal(canStack(n('공문', { format: { layout: 'official' } })), false);
  assert.equal(canStack({ type: 'messenger' }), false);
});
test('대사 꾸미기는 직접 꾸민 값을 덮지 않고 원고도 바꾸지 않는다', () => {
  const block = { type: 'narration', text: '"야."', format: { tone: 'red' } };
  assert.equal(styleSpeech(block, 'gold').format.tone, 'red');
  assert.deepEqual(block.format, { tone: 'red' });
  assert.equal(styleSpeech({ text: '"야."' }, 'gold').format.tone, 'gold');
  assert.equal(isSpoken('그가 "야" 했다'), false);
});
test('원고 문법', () => {
  const { story, issues } = parseStory('# 하나\n[배경: 사진] img-abc\n[글상자: 가운데]\n[배경: 체육관]\n안녕');
  assert.equal(issues.filter((i) => i.level === 'error').length, 0);
  const blocks = Object.values(story.scenes)[0].blocks;
  assert.deepEqual(blocks.slice(0, 3).map(({ type, image, at, mood }) => ({ type, image, at, mood })), [
    { type: 'stage', image: 'img-abc', at: undefined, mood: undefined }, { type: 'stage', image: undefined, at: 'middle', mood: undefined }, { type: 'mood', image: undefined, at: undefined, mood: 'gym' }]);
});
test('배경이 비치면 글씨가 안 읽히는 블록에는 뒤판을 깐다', async () => {
  const { stageKind } = await import('../js/engine/stage.js');
  assert.equal(stageKind({ type: 'narration', text: '글' }), 'text');
  assert.equal(stageKind({ type: 'messenger' }), 'card');
  assert.equal(stageKind({ type: 'flashlight' }), 'panel');
  assert.equal(stageKind({ type: '앞으로 생길 블록' }), 'panel');
});
