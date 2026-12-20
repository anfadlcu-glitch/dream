import assert from 'node:assert/strict';
import test from 'node:test';
import { parseStory } from '../js/editor/parser.js';
import { writerPreviewDestination } from '../js/editor/write/preview-return.js';

const source = [
  '# 현관',
  '원래 있던 문장',
  '? 나가 보기',
  '  -> #정원',
  '',
  '# 정원',
  '긴 문장입니다. 두 번째 문장도 있습니다.',
  '이어지는 지문입니다.',
  '',
  '[대화: 정민] 여기로 와.',
  '[엔딩: 끝]',
].join('\r\n');

test('마지막 재생 장면의 실제 대사 블록으로 복귀한다 (CRLF 원문)', () => {
  const parsed = parseStory(source);
  const sceneId = Object.keys(parsed.story.scenes)[1];
  const index = parsed.story.scenes[sceneId].blocks.findIndex(b => b.type === 'dialogue');
  assert.ok(index >= 0);
  assert.deepEqual(writerPreviewDestination(parsed, source, { sceneId, index }), {
    sceneId, index, start: source.indexOf('[대화: 정민]'), line: 10,
  });
});

test('한 블록을 여러 줄에 걸쳐 보여 줘도 편집기에서는 카드의 첫 줄로 복귀한다', () => {
  const parsed = parseStory(source);
  const sceneId = Object.keys(parsed.story.scenes)[1];
  const index = parsed.story.scenes[sceneId].blocks.findIndex(b => b.type === 'narration');
  assert.equal(writerPreviewDestination(parsed, source, { sceneId, index }).start, source.indexOf('긴 문장입니다.'));
});

test('원문이 없는 공개작은 실제 장면과 블록 인덱스로 돌아간다', () => {
  const parsed = parseStory(source);
  const sceneId = Object.keys(parsed.story.scenes)[1];
  const index = parsed.story.scenes[sceneId].blocks.findIndex(b => b.type === 'dialogue');
  assert.deepEqual(writerPreviewDestination(parsed, '', { sceneId, index }, true), { sceneId, index });
  assert.equal(writerPreviewDestination(parsed, '', { sceneId: 'missing', index }, true), null);
  assert.equal(writerPreviewDestination(parsed, source, { sceneId, index: -1 }), null);
});

test('공개작의 빈 장면은 장면을 유지하되 없는 블록을 대상으로 하지 않는다', () => {
  const parsed = { story: { scenes: { s1: { blocks: [] } } } };
  assert.deepEqual(writerPreviewDestination(parsed, '', { sceneId: 's1', index: 0 }, true), { sceneId: 's1', index: null });
});
