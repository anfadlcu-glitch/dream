// 이어 읽던 작품 목록 (첫 화면 '이어 읽던 작품')
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStorage } from '../js/engine/storage.js';
import { autoSave, clearAuto } from '../js/engine/saves.js';
import { recordRecent, unfinishedRecent, forgetRecent } from '../js/platform/recent.js';

const mem = () => createStorage({ backend: null });
const game = (endingId = null) => ({ sceneId: 's1', index: 2, vars: {}, trail: [], items: [], endingId });

test('읽기 시작한 작품만, 최근 순, 같은 작품은 한 번', () => {
  const s = mem();
  recordRecent(s, { id: 'a', title: '가', author: { nickname: '작가' } }, 1);
  recordRecent(s, { id: 'b', title: '나' }, 2);
  recordRecent(s, { id: 'a', title: '가', author: { nickname: '작가' } }, 3);
  autoSave(s, 'w-a', { game: game(), names: {} });
  autoSave(s, 'w-b', { game: game(), names: {} });
  assert.deepEqual(unfinishedRecent(s).map((r) => r.id), ['a', 'b']);
  assert.equal(unfinishedRecent(s)[0].author, '작가');
});

test('처음부터(자동 저장 지움)·엔딩 도착·빼기 하면 목록에서 빠짐', () => {
  const s = mem();
  for (const id of ['a', 'b', 'c']) {
    recordRecent(s, { id, title: id });
    autoSave(s, `w-${id}`, { game: game(), names: {} });
  }
  clearAuto(s, 'w-a');
  autoSave(s, 'w-b', { game: game('end1'), names: {} });
  assert.deepEqual(unfinishedRecent(s).map((r) => r.id), ['c']);
  forgetRecent(s, 'c');
  assert.deepEqual(unfinishedRecent(s), []);
});

test('망가진 저장값은 무시', () => {
  const s = mem();
  s.set('recent', [null, 3, { id: 1 }, { id: 'x', title: '정상' }]);
  autoSave(s, 'w-x', { game: game(), names: {} });
  assert.deepEqual(unfinishedRecent(s).map((r) => r.id), ['x']);
});
