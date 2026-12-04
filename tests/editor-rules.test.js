import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conditionToRows, rowsToCondition, effectsToRows, rowsToEffects, describeCondition } from '../js/editor/rules.js';
import { evaluate } from '../js/engine/conditions.js';

const story = {
  variables: {
    love: { type: 'number', label: '하루 호감도' },
    saw: { type: 'flag', label: '폰 봤음' },
  },
};

test('조건 없음 ↔ 빈 줄', () => {
  assert.deepEqual(conditionToRows(undefined), { mode: 'all', rows: [], complex: false });
  assert.equal(rowsToCondition('all', [], story), undefined);
});

test('조건 하나 왕복', () => {
  for (const cond of [{ var: 'love', op: '>=', value: 50 }, { flag: 'saw' }, { flag: 'saw', value: false }]) {
    const { mode, rows } = conditionToRows(cond);
    assert.deepEqual(rowsToCondition(mode, rows, story), cond);
  }
});

test('all / any 왕복', () => {
  const cond = { any: [{ var: 'love', op: '<', value: 10 }, { flag: 'saw' }] };
  const { mode, rows } = conditionToRows(cond);
  assert.equal(mode, 'any');
  assert.deepEqual(rowsToCondition(mode, rows, story), cond);
});

test('드롭다운으로 못 그리는 조건은 complex', () => {
  assert.equal(conditionToRows({ not: { flag: 'saw' } }).complex, true);
  assert.equal(conditionToRows({ all: [{ any: [{ flag: 'saw' }] }] }).complex, true);
});

test('변수를 안 고른 줄은 무시, 숫자 칸은 숫자로', () => {
  const cond = rowsToCondition('all', [{ var: '', op: '>=', value: 1 }, { var: 'love', op: '>=', value: '30' }], story);
  assert.deepEqual(cond, { var: 'love', op: '>=', value: 30 });
  assert.equal(evaluate(cond, { love: 30 }), true);
});

test('효과 왕복: 더하기, 빼기, 바꾸기, 예/아니오', () => {
  const effects = [{ add: 'love', value: 5 }, { add: 'love', value: -3 }, { set: 'love', value: 10 }, { set: 'saw', value: true }];
  const rows = effectsToRows(effects);
  assert.deepEqual(rows.map((r) => r.mode), ['add', 'sub', 'set', 'set']);
  assert.deepEqual(rowsToEffects(rows, story), effects);
});

test('조건 문장', () => {
  assert.equal(describeCondition({ var: 'love', op: '>=', value: 50 }, story), '하루 호감도 50 이상');
  assert.equal(describeCondition({ all: [{ flag: 'saw' }, { var: 'love', op: '<', value: 5 }] }, story), '폰 봤음: 예 그리고 하루 호감도 5 미만');
});
