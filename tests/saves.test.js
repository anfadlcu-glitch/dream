import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStorage } from '../js/engine/storage.js';
import { saveToSlot, loadSlot, listSlots, deleteSlot, recordEnding, seenEndings, SLOT_COUNT } from '../js/engine/saves.js';

const game = { sceneId: 'a', index: 2, vars: { love: 5 }, trail: [{ index: 0 }], endingId: null, items: [] };

test('세이브 3칸 저장/불러오기', () => {
  const s = createStorage({ backend: null });
  assert.equal(SLOT_COUNT, 3);
  assert.equal(saveToSlot(s, 'st', 1, { game, names: { 이름: '여름' }, label: '1장' }, 1000), true);
  const data = loadSlot(s, 'st', 1);
  assert.equal(data.savedAt, 1000);
  assert.deepEqual(data.game, game);
  assert.deepEqual(listSlots(s, 'st').map(Boolean), [false, true, false]);
});

test('범위 밖 칸은 거부', () => {
  const s = createStorage({ backend: null });
  assert.equal(saveToSlot(s, 'st', 3, { game }), false);
  assert.equal(saveToSlot(s, 'st', -1, { game }), false);
  assert.equal(loadSlot(s, 'st', 99), null);
});

test('작품마다 세이브가 따로', () => {
  const s = createStorage({ backend: null });
  saveToSlot(s, 'A', 0, { game });
  assert.equal(loadSlot(s, 'B', 0), null);
});

test('손상된 세이브는 빈칸 취급', () => {
  const s = createStorage({ backend: null });
  s.set('save:st:0', { game: 'broken' });
  assert.equal(loadSlot(s, 'st', 0), null);
});

test('삭제', () => {
  const s = createStorage({ backend: null });
  saveToSlot(s, 'st', 0, { game });
  deleteSlot(s, 'st', 0);
  assert.equal(loadSlot(s, 'st', 0), null);
});

test('엔딩 도감: 처음 본 엔딩만 새로 기록', () => {
  const s = createStorage({ backend: null });
  assert.equal(recordEnding(s, 'st', 'happy'), true);
  assert.equal(recordEnding(s, 'st', 'happy'), false);
  recordEnding(s, 'st', 'bad');
  assert.deepEqual(seenEndings(s, 'st'), ['happy', 'bad']);
  assert.deepEqual(seenEndings(s, 'other'), []);
});
