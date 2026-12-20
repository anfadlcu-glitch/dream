import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyPreviewBlock } from '../js/editor/write/preview-start.js';
import { choose, newGame, step } from '../js/engine/player.js';

const makeStory = () => ({
  start: 'opening', meta: {}, variables: { demo: { type: 'flag', initial: false } },
  endings: { original: { title: '본편 엔딩' } },
  scenes: {
    opening: { blocks: [{ type: 'narration', text: '이전 장면' }] },
    target: { blocks: [
      { type: 'narration', text: '건너뛸 앞부분' },
      { type: 'sound', sfx: 'knock', if: { flag: 'demo' } },
      { type: 'dialogue', character: 'host', text: '선택한 블록', if: { flag: 'demo' } },
      { type: 'narration', text: '건너뛸 조건문', if: { flag: 'demo' } },
      { type: 'narration', text: '바로 다음 블록' },
      { type: 'choice', options: [{ text: '계속', goto: 'following' }] },
    ] },
    following: { blocks: [{ type: 'narration', text: '다음 장면' }, { type: 'ending', endingId: 'original' }] },
  },
});

test('블록부터 시작해 앞 효과와 뒷부분, 분기, 다음 장면, 본편 엔딩까지 이어진다', () => {
  const original = makeStory();
  const copy = structuredClone(original);
  const game = newGame(copy);
  assert.equal(applyPreviewBlock(copy, game, { sceneId: 'target', index: 2 }), true);
  assert.equal(copy.scenes.target.blocks.length, original.scenes.target.blocks.length);
  const cue = step(copy, game);
  assert.equal(cue.block.sfx, 'knock');
  assert.equal(cue.index, 1);
  const selected = step(copy, cue.game);
  assert.equal(selected.block.text, '선택한 블록');
  assert.equal(selected.index, 2);
  const following = step(copy, selected.game);
  assert.equal(following.block.text, '바로 다음 블록');
  assert.equal(following.index, 4);
  const branch = step(copy, following.game);
  assert.equal(branch.block.type, 'choice');
  const opted = choose(copy, branch.game, branch.index, 0);
  const next = step(copy, opted.game);
  assert.equal(next.block.text, '다음 장면');
  const ending = step(copy, next.game);
  assert.equal(ending.block.endingId, 'original');
  assert.deepEqual(copy.endings, original.endings);
  assert.ok(original.scenes.target.blocks[2].if, '원본의 조건은 바뀌지 않음');
});

test('장면 단위 진입은 고른 장면의 처음부터 그대로 시작한다', () => {
  const story = makeStory();
  const game = newGame(story);
  assert.equal(applyPreviewBlock(story, game, { sceneId: 'target', index: 0, wholeScene: true }), true);
  assert.equal(step(story, game).block.text, '건너뛸 앞부분');
  assert.equal(applyPreviewBlock(story, game, { sceneId: 'missing', index: 0 }), false);
  assert.equal(applyPreviewBlock(story, game, { sceneId: 'target', index: 999 }), false);
});

test('작가 화면에서 블록만 간단히 보는 기능과 실제 이어서 보기 버튼을 구분한다', () => {
  const writer = readFileSync(new URL('../js/editor/write/main.js', import.meta.url), 'utf8');
  const structured = readFileSync(new URL('../js/editor/write/structured-pane.js', import.meta.url), 'utf8');
  assert.match(writer, /applyPreviewBlock\(ready, game, pickedAt\.fromPanel\)/);
  assert.doesNotMatch(writer, /writer-preview-stop/);
  assert.match(structured, /여기서부터 미리보기[\s\S]*?preview\(selected,event\)/);
  assert.match(structured, /이 블록만 빠르게 보기/);
});
