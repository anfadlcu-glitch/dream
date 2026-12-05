// 7버전: 메신저·전화의 타이핑 효과(typing)와 효과음(sfx)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareStory, CURRENT_SCHEMA_VERSION } from '../js/engine/story.js';
import { voicePitch } from '../js/reader/sfx.js';

const make = (blocks, meta = {}) => prepareStory({
  schemaVersion: 7, meta: { id: 't', title: 't', ...meta }, start: 's',
  characters: { haru: { name: '하루' } },
  scenes: { s: { blocks: [...blocks, { type: 'ending', endingId: 'e' }] } },
  endings: { e: { title: 'e' } },
});

test('7버전으로 올라감, 6버전 작품도 그대로 열림', () => {
  assert.equal(CURRENT_SCHEMA_VERSION, 7);
  const { story, errors } = prepareStory({ schemaVersion: 6, meta: { id: 'o', title: 'o' }, start: 's', scenes: { s: { blocks: [{ type: 'messenger', messages: [] }] } } });
  assert.deepEqual(errors, []);
  assert.equal(story.scenes.s.blocks[0].typing, undefined, '예전 작품은 효과 없음');
});

test('타이핑·효과음은 켜기(true)만 남고 이상한 값은 버림', () => {
  const { story } = make([
    { type: 'messenger', messages: [], typing: true, sfx: 'loud.mp3' },
    { type: 'call', from: 'haru', lines: [], typing: 'yes', sfx: true },
  ]);
  const [m, c] = story.scenes.s.blocks;
  assert.equal(m.typing, true);
  assert.equal(m.sfx, undefined, '소리 파일 주소 같은 건 못 넣음');
  assert.equal(c.typing, undefined);
  assert.equal(c.sfx, true);
});

test('효과음이 있는 작품은 자동으로 "소리 있는 작품" (시작 전 안내)', () => {
  assert.equal(make([{ type: 'call', from: 'haru', lines: [], sfx: true }]).story.meta.hasSound, true);
  assert.equal(make([{ type: 'call', from: 'haru', lines: [], typing: true }]).story.meta.hasSound, false);
});

test('인물마다 목소리 높이가 늘 같고, 들을 만한 범위', () => {
  assert.equal(voicePitch('haru'), voicePitch('haru'));
  for (const id of ['haru', 'me', 'seoyun', '']) {
    const p = voicePitch(id);
    assert.ok(p >= 200 && p < 360, `${id}: ${p}`);
  }
});
