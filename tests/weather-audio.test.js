import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStory } from '../js/editor/write/doc.js';
import { prepareStory } from '../js/engine/story.js';
import { buildWorkRow } from '../js/platform/validate.js';
import { effectResults } from '../js/editor/write/effect-library.js';

test('weather effects are searchable and usable alone, repeated or attached to prose', () => {
  assert.equal(effectResults('sound', '번개')[0]?.id, 'sound:thunder');
  assert.equal(effectResults('sound', '빗소리').find(i => i.id === 'sound:rain')?.label, '빗소리');
  const doc = buildStory({ text: '# 시작\n[소리: 번개 | 2회]\n[소리: 빗소리] 창이 젖었다.', meta: {}, reader: null }, 'weather');
  assert.deepEqual(doc.issues, []);
  const { story } = prepareStory(doc.story);
  assert.equal(story.meta.hasSound, true);
  assert.deepEqual(story.scenes[story.start].blocks.filter(b => b.sfx).map(b => [b.type, b.sfx, b.sfxRepeat]), [
    ['sound', 'thunder', 2], ['narration', 'rain', undefined],
  ]);
});

test('whole-work rain remains optional and survives plain and interactive publication', () => {
  for (const plain of [false, true]) {
    const build = mode => buildStory({ plain, text: plain ? '비가 왔다.' : '# 시작\n비가 왔다.', meta: { title: '날씨', backgroundSound: mode }, reader: null }, 'weather').story;
    const original = build('rain');
    const publicStory = buildWorkRow(original, {}).row.story;
    const checked = prepareStory(publicStory).story;
    assert.equal(checked.meta.backgroundSound, 'rain');
    assert.equal(checked.meta.hasSound, true);
    const normal = prepareStory(build('unknown')).story;
    assert.equal(normal.meta.backgroundSound, undefined);
    assert.equal(normal.meta.hasSound, false);
  }
});
