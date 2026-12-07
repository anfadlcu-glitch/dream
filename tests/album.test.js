import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { usedImageIds } from '../js/engine/image-assets.js';
import { blockOptions, isPausing } from '../js/engine/player.js';
import { puzzleCopyLines } from '../js/editor/write/puzzle-copy.js';

const draft = `# 졸업
[사진첩: 우리 3학년]
사진: img-abc123 | 합숙 마지막 날.
사진: 체육관 앞, 셋이 어깨동무.
마지막: 다음 사진은, 우리가.

끝.

[엔딩: 끝]`;

test('[사진첩]은 올린 사진과 글로 남긴 사진, 마지막 장을 순서대로 읽는다', () => {
  const { story, issues } = parseStory(draft);
  assert.equal(issues.length, 0);
  const album = story.scenes[story.start].blocks[0];
  assert.deepEqual(album, { type: 'album', title: '우리 3학년', photos: [{ asset: 'img-abc123', text: '합숙 마지막 날.' }, { text: '체육관 앞, 셋이 어깨동무.' }], last: '다음 사진은, 우리가.' });
  assert.deepEqual([...usedImageIds(story)], ['img-abc123']);
  assert.ok(isPausing(album));
  assert.deepEqual(blockOptions(album), [{ text: '계속' }]);
});

test('사진첩은 정해진 한도만 남기고, 잘못된 사진 ID와 빈 사진첩은 알려 준다', () => {
  const nine = Array.from({ length: 9 }, (_, i) => `사진: 장면 ${i + 1}`).join('\n');
  const many = parseStory(`# 가\n[사진첩]\n${nine}\n\n[엔딩: 끝]`);
  assert.equal(many.story.scenes[many.story.start].blocks[0].photos.length, 8);
  assert.ok(many.issues.some((i) => /8장까지/.test(i.message)));
  assert.ok(parseStory('# 가\n[사진첩]\n사진: img-??? | 메모\n\n[엔딩: 끝]').issues.some((i) => /사진 ID/.test(i.message)));
  assert.ok(parseStory('# 가\n[사진첩]\n\n[엔딩: 끝]').issues.some((i) => /한 줄 이상/.test(i.message)));
  const { story } = prepareStory({ meta: { title: 't' }, start: 'a', scenes: { a: { blocks: [
    { type: 'album', title: 'x'.repeat(80), photos: [{ asset: 'javascript:alert(1)', text: 'y'.repeat(300) }, { text: '' }, 'bad'], last: '' },
  ] } } });
  const album = story.scenes.a.blocks[0];
  assert.equal(album.title.length, 40);
  assert.deepEqual(album.photos, [{ text: 'y'.repeat(120) }]);
  assert.equal('last' in album, false);
});

test('글쓰기 양식에서 사진첩 줄을 만든다', () => {
  assert.deepEqual(puzzleCopyLines('paper:album', { title: '3학년', photos: 'img-abc123 | 합숙\n체육관 앞', last: '다음은 우리가' }),
    ['[사진첩: 3학년]', '사진: img-abc123 | 합숙', '사진: 체육관 앞', '마지막: 다음은 우리가']);
});
