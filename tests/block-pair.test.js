import test from 'node:test';
import assert from 'node:assert/strict';
import { canPair, pairedWithPrevious } from '../js/engine/block-pair.js';
import { parseStory } from '../js/editor/parser.js';
import { studioPreview } from '../js/editor/studio.js';

test('supports two inline puzzles, but not timed choices, scene jumps, or conditional previews of unplayed choices', () => {
  const light = { type: 'flashlight' };
  const puzzle = { type: 'jigsaw', withPrevious: true };
  assert.equal(pairedWithPrevious([light, puzzle], 1), true);
  assert.equal(pairedWithPrevious([puzzle], 0), false);
  assert.equal(canPair({ type: 'choice' }, puzzle), false);
  assert.equal(canPair(light, { type: 'goto' }), false);
  assert.equal(canPair(light, { ...puzzle, if: { flag: 'key' } }), false);
  assert.equal(canPair(puzzle, light), false);
});

test('standalone marker applies to the preceding block and preserves content/anchors', () => {
  const parsed = parseStory('# 방\n책상 아래를 살핀다.\n\n[조각퍼즐: 사진]\n  내용: 바다\n[앞 블록과 함께]');
  const blocks = parsed.story.scenes[parsed.story.start].blocks;
  assert.equal(blocks[0].text, '책상 아래를 살핀다.');
  assert.equal(blocks[1].title, '사진');
  assert.equal(pairedWithPrevious(blocks, 1), true);
  assert.equal(parsed.issues.length, 0);
});

test('previewing the second block opens the linked previous block and keeps preceding sound', () => {
  const parsed = parseStory('# 복도\n[소리: 노크]\n빛이 켜졌다.\n\n[조각퍼즐: 사진]\n  내용: 바다\n[앞 블록과 함께]');
  const { story, game } = studioPreview(parsed.story, { blockIndex: 2, forceBlock: true });
  assert.equal(game.index, 0);
  assert.equal(pairedWithPrevious(story.scenes[game.sceneId].blocks, 2), true);
});

test('pairs cannot cross scene boundaries', () => {
  const { issues, story } = parseStory('# 방\n책상\n# 복도\n사진\n[앞 블록과 함께]');
  assert.equal(issues.length, 1);
  assert.equal(Object.values(story.scenes)[1].blocks[0].withPrevious, undefined);
});
