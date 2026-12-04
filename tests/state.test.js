import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createVars, applyEffects } from '../js/engine/state.js';

const story = {
  variables: {
    love: { type: 'number', label: '하루 호감도', initial: 10, min: 0, max: 100, character: 'haru' },
    secret: { type: 'number', initial: 0, hidden: true },
    saw_phone: { type: 'flag', initial: false },
  },
};

test('처음 값 만들기', () => {
  assert.deepEqual(createVars(story), { love: 10, secret: 0, saw_phone: false });
});

test('더하기/빼기와 변화 기록', () => {
  const { vars, changes } = applyEffects(story, createVars(story), [{ add: 'love', value: 5 }]);
  assert.equal(vars.love, 15);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].delta, 5);
  assert.equal(changes[0].character, 'haru');
  assert.equal(changes[0].hidden, false);

  const r2 = applyEffects(story, vars, [{ add: 'love', value: -20 }]);
  assert.equal(r2.vars.love, 0, '최솟값 0 아래로 내려가지 않음');
  assert.equal(r2.changes[0].delta, -15, '실제로 바뀐 만큼만 표시');
});

test('최댓값을 넘지 않는다', () => {
  const { vars } = applyEffects(story, { love: 98 }, [{ add: 'love', value: 5 }]);
  assert.equal(vars.love, 100);
});

test('set으로 값 바꾸기, flag 켜기', () => {
  const { vars, changes } = applyEffects(story, createVars(story), [
    { set: 'love', value: 70 },
    { set: 'saw_phone', value: true },
  ]);
  assert.equal(vars.love, 70);
  assert.equal(vars.saw_phone, true);
  assert.equal(changes[1].type, 'flag');
});

test('숨김 변수는 hidden 표시가 붙는다', () => {
  const { changes } = applyEffects(story, createVars(story), [{ add: 'secret', value: 1 }]);
  assert.equal(changes[0].hidden, true);
});

test('원래 객체는 바뀌지 않는다', () => {
  const before = createVars(story);
  applyEffects(story, before, [{ add: 'love', value: 5 }]);
  assert.equal(before.love, 10);
});

test('없는 변수, 잘못된 값, flag에 더하기는 무시', () => {
  const start = createVars(story);
  const { vars, changes } = applyEffects(story, start, [
    { add: 'ghost', value: 1 },
    { add: 'love', value: 'abc' },
    { add: 'saw_phone', value: 1 },
    null,
  ]);
  assert.deepEqual(vars, start);
  assert.equal(changes.length, 0);
});

test('값이 그대로면 변화로 기록하지 않는다', () => {
  const { changes } = applyEffects(story, { love: 100 }, [{ add: 'love', value: 5 }]);
  assert.equal(changes.length, 0);
});
