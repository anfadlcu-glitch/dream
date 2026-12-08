import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStorage } from '../js/engine/storage.js';
import { saveToSlot, loadSlot, listSlots, deleteSlot, recordEnding, seenEndings, SLOT_COUNT, loadAuto, autoSave, canLoadPosition, canLoadSavedPosition } from '../js/engine/saves.js';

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

test('원고에서 위치가 사라진 자동 기록은 건너뛰되 원본은 보존', () => {
  const s = createStorage({ backend: null });
  const make = (size) => ({ scenes: { a: { blocks: Array.from({ length: size }, () => ({})) } } });
  autoSave(s, 'st', { game, names: { 이름: '여름' } }, 1000);
  assert.ok(loadAuto(s, 'st', make(2)), '장면의 끝 위치는 정상');
  assert.equal(loadAuto(s, 'st', make(1)), null, '잘린 장면의 잘못된 위치는 차단');
  assert.equal(loadAuto(s, 'st', { scenes: {} }), null, '삭제된 장면은 차단');
  assert.equal(loadAuto(s, 'st').savedAt, 1000, '실패해도 기록을 삭제하지 않음');
});

test('저장 위치 검증: 손상된 숫자·이력 차단, 첫 블록과 빈 장면은 허용', () => {
  const story = { scenes: { a: { blocks: [] } } };
  assert.equal(canLoadPosition(story, { sceneId: 'a', index: 0, trail: [] }), true);
  assert.equal(canLoadPosition(story, { sceneId: 'a', index: -1 }), false);
  assert.equal(canLoadPosition(story, { sceneId: 'a', index: '0' }), false);
  assert.equal(canLoadPosition(story, { sceneId: 'a', index: 0, trail: [null] }), false);
  assert.equal(canLoadPosition(story, { sceneId: 'a', index: 0, trail: [{ index: 0 }] }), false);
});

const manuscript = (...texts) => ({ scenes: { a: { blocks: texts.map((text) => ({ type: 'text', text })) } } });

test('같은 수의 문단을 바꾸고 재발행한 경우 자동·수동 저장 위치를 거부하고 원본을 보존', () => {
  const s = createStorage({ backend: null });
  const original = manuscript('첫째', '둘째', '갈림길', '마지막');
  const updated = manuscript('둘째', '첫째', '갈림길', '마지막');
  autoSave(s, 'st', { game, names: {}, story: original }, 1000);
  saveToSlot(s, 'st', 1, { game, story: original }, 1000);
  assert.ok(loadAuto(s, 'st', original));
  assert.equal(loadAuto(s, 'st', updated), null);
  assert.equal(canLoadSavedPosition(updated, loadSlot(s, 'st', 1)), false);
  assert.equal(loadAuto(s, 'st').savedAt, 1000);
  assert.equal(loadSlot(s, 'st', 1).savedAt, 1000);
});

test('읽던 위치 이후의 보완과 객체 필드 순서 변경은 이어 읽기를 막지 않음', () => {
  const s = createStorage({ backend: null });
  autoSave(s, 'st', { game, names: {}, story: manuscript('첫째', '둘째', '갈림길', '마지막') });
  const revised = manuscript('첫째', '둘째', '갈림길', '보완', '추가');
  revised.scenes.a.blocks[0] = { text: '첫째', type: 'text' };
  assert.ok(loadAuto(s, 'st', revised));
  assert.equal(loadAuto(s, 'st', manuscript('첫째', '둘째', '다른 갈림길', '마지막')), null);
});
