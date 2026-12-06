import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStorage } from '../js/engine/storage.js';
import { parseStory } from '../js/editor/parser.js';
import { loadWork, saveWork } from '../js/editor/works.js';
import { forgetPause, openPublicationDraft, pausePublication, wasPausedHere } from '../js/editor/publication-management.js';
import { studioEditKey } from '../js/editor/studio.js';

const id = 'd9e98ff8-12ea-4c56-9b53-d7586eea0c79';
const fresh = () => createStorage({backend: {
  data: new Map(),
  getItem(key) { return this.data.get(key) ?? null; }, setItem(key, val) { this.data.set(key, val); },
  removeItem(key) { this.data.delete(key); },
}});
const remote = () => ({ id, visibility: 'public', format:'interactive', updated_at: 'before',
  story: parseStory('# 열람실\n아직 문이 열려 있다.\n\n[엔딩: 귀가]', { id: 'draft_a' }).story,
  cover_path:'cover.webp', comments_off: true,
});

test('발행 취소는 원고, 표지, 주소를 바꾸거나 삭제하지 않고 독자 접근만 막는다', async () => {
  const store = fresh();
  const work = remote();
  const calls = [];
  const result = await pausePublication({
    getOwnWorkStatus: async (workId, owner) => { calls.push(['status', workId, owner]); return work; },
    setWorkPassword: async (workId, code) => { calls.push(['password', workId, code]); },
    updateWork: async (workId, patch, compare) => {
      calls.push(['update', workId, patch, compare]);
      return { id, visibility: 'private', updated_at:'after' };
    },
  }, store, id, 'owner');
  assert.deepEqual(calls, [
    ['status', id, 'owner'], ['password', id, ''], ['update', id, { visibility: 'private' }, { userId:'owner', updatedAt:'before' }],
  ]);
  assert.equal(result.cover_path, work.cover_path);
  assert.equal(result.story, work.story);
  assert.equal(wasPausedHere(store, result), true);
  assert.equal(wasPausedHere(store, { ...result, updated_at: 'newer' }), false);
  forgetPause(store, id);
  assert.equal(wasPausedHere(store, result), false);
});

test('소유권이 없거나 서버 확인이 실패하면 발행 취소를 성공 처리하지 않는다', async () => {
  const store = fresh();
  await assert.rejects(pausePublication({ getOwnWorkStatus: async () => null }, store, id, 'owner'), /작품을 찾지/);
  await assert.rejects(pausePublication({ getOwnWorkStatus: async () => remote(),
    setWorkPassword: async () => {}, updateWork: async () => null }, store, id, 'owner'), /상태가 바뀌었/);
  assert.equal(wasPausedHere(store, { ...remote(), visibility:'private' }), false);
});

test('수정은 기존 초안을 다시 열고, 같은 발행 주소를 연결한다', () => {
  const store = fresh();
  const work = remote();
  assert.equal(openPublicationDraft(store, work), 'editor.html?id=draft_a');
  assert.equal(store.get('editor:publish:draft_a').remoteId, id);
  assert.equal(store.get('editor:publish:draft_a').coverPath, 'cover.webp');
  const draft = loadWork(store, 'draft_a');
  draft.meta.title = '미발행 수정 원고';
  saveWork(store, draft);
  assert.equal(openPublicationDraft(store, work), 'editor.html?id=draft_a');
  assert.equal(loadWork(store, 'draft_a').meta.title, '미발행 수정 원고');
  store.set('write:doc:draft_a', { text: '쓰던 원고' });
  assert.equal(openPublicationDraft(store, work), 'write.html?id=draft_a');
  store.set(studioEditKey('draft_a'), true);
  assert.equal(openPublicationDraft(store, { ...work, visibility:'private' }), 'editor.html?id=draft_a');
  assert.equal(store.get('editor:publish:draft_a').visibility, 'private');
});

test('같은 로컬 ID가 다른 서버 작품에 묶인 경우 덮어쓰지 않는다', () => {
  const store = fresh();
  const work = remote();
  saveWork(store, work.story);
  store.set('editor:publish:draft_a', { remoteId: 'another' });
  assert.throws(() => openPublicationDraft(store, work), /다른 발행 작품/);
  assert.equal(store.get('editor:publish:draft_a').remoteId, 'another');
});
