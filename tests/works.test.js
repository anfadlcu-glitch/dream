import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStorage } from '../js/engine/storage.js';
import { listWorks, saveWork, loadWork, deleteWork, importWork, replaceWork, previousWork } from '../js/editor/works.js';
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

test('같은 원고를 덮어쓸 때는 발행 연결을 유지하고 되돌릴 초안을 남김', () => {
  const map = new Map();
  const s = createStorage({ backend: { setItem:(k,v)=>map.set(k,v), getItem:(k)=>map.get(k) ?? null, removeItem:(k)=>map.delete(k) } });
  const before = createEmptyStory('same');
  before.meta.title = '이전';
  const after = structuredClone(before);
  after.meta.title = '수정';
  saveWork(s, before);
  s.set('editor:publish:same', { remoteId: 'same-public-id', visibility: 'public' });
  assert.equal(replaceWork(s, before, after).story.meta.title, '수정');
  assert.equal(loadWork(s, 'same').meta.title, '수정');
  assert.equal(previousWork(s, 'same').meta.title, '이전');
  assert.equal(s.get('editor:publish:same').remoteId, 'same-public-id');
  assert.equal(listWorks(s).length,1);
  assert.equal(replaceWork(s, after, previousWork(s, 'same')).story.meta.title, '이전');
  assert.equal(previousWork(s, 'same').meta.title, '수정');
});

test('다른 원고와 복구본을 보존하지 못하는 상태에서는 교체하지 않음', () => {
  const s = createStorage({ backend: null });
  const before = createEmptyStory('same');
  saveWork(s,before);
  assert.equal(replaceWork(s,before,createEmptyStory('other')).story,null);
  assert.equal(replaceWork(s,before,before).story,null);
  assert.equal(previousWork(s,'same'),null);
});
