import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStorage } from '../js/engine/storage.js';
import { listWorks, saveWork, loadWork, deleteWork, importWork } from '../js/editor/works.js';
import { createEmptyStory } from '../js/editor/model.js';

test('저장·목록·불러오기·삭제', () => {
  const s = createStorage({ backend: null });
  const a = createEmptyStory('a');
  const b = createEmptyStory('b');
  saveWork(s, a, 1);
  saveWork(s, b, 2);
  assert.deepEqual(listWorks(s).map((w) => w.id), ['b', 'a'], '최근 것이 위');
  a.meta.title = '고친 제목';
  saveWork(s, a, 3);
  assert.deepEqual(listWorks(s).map((w) => w.title), ['고친 제목', '제목 없는 작품']);
  assert.equal(loadWork(s, 'a').meta.title, '고친 제목');
  deleteWork(s, 'a');
  assert.equal(loadWork(s, 'a'), null);
  assert.equal(listWorks(s).length, 1);
});

test('불러오기: 잘못된 JSON은 거부, 같은 id면 사본으로', () => {
  const s = createStorage({ backend: null });
  assert.ok(importWork(s, { nope: true }).errors.length);
  const first = importWork(s, createEmptyStory('x'));
  assert.equal(first.copied, false);
  const second = importWork(s, createEmptyStory('x'));
  assert.equal(second.copied, true);
  assert.notEqual(second.story.meta.id, 'x');
  assert.equal(listWorks(s).length, 2);
});
