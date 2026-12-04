import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, variablesInCondition } from '../js/engine/conditions.js';

const vars = { love: 50, saw_phone: true, met_jin: false };

test('조건이 없으면 항상 참', () => {
  assert.equal(evaluate(undefined, vars), true);
  assert.equal(evaluate(null, vars), true);
});

test('flag: 켜져 있으면 참, value:false면 꺼져 있을 때 참', () => {
  assert.equal(evaluate({ flag: 'saw_phone' }, vars), true);
  assert.equal(evaluate({ flag: 'met_jin' }, vars), false);
  assert.equal(evaluate({ flag: 'met_jin', value: false }, vars), true);
  assert.equal(evaluate({ flag: '없는변수' }, vars), false);
});

test('숫자 비교 연산자들', () => {
  assert.equal(evaluate({ var: 'love', op: '>=', value: 50 }, vars), true);
  assert.equal(evaluate({ var: 'love', op: '>', value: 50 }, vars), false);
  assert.equal(evaluate({ var: 'love', op: '<=', value: 50 }, vars), true);
  assert.equal(evaluate({ var: 'love', op: '<', value: 50 }, vars), false);
  assert.equal(evaluate({ var: 'love', op: '==', value: 50 }, vars), true);
  assert.equal(evaluate({ var: 'love', op: '!=', value: 50 }, vars), false);
});

test('없는 숫자 변수는 0으로 본다', () => {
  assert.equal(evaluate({ var: 'nope', op: '==', value: 0 }, vars), true);
});

test('all / any / not 조합', () => {
  const high = { var: 'love', op: '>=', value: 50 };
  assert.equal(evaluate({ all: [high, { flag: 'saw_phone' }] }, vars), true);
  assert.equal(evaluate({ all: [high, { flag: 'met_jin' }] }, vars), false);
  assert.equal(evaluate({ any: [{ flag: 'met_jin' }, high] }, vars), true);
  assert.equal(evaluate({ not: { flag: 'met_jin' } }, vars), true);
  assert.equal(evaluate({ all: [] }, vars), true);
  assert.equal(evaluate({ any: [] }, vars), false);
});

test('이상한 조건(오타, 모르는 연산자, 문자열)은 안전하게 거짓', () => {
  assert.equal(evaluate({ var: 'love', op: '=>', value: 1 }, vars), false);
  assert.equal(evaluate({ wat: 1 }, vars), false);
  assert.equal(evaluate('love >= 50', vars), false);
  assert.equal(evaluate({ var: 'love', op: '>=', value: 'abc' }, vars), false);
});

test('조건 안의 변수 이름 모으기', () => {
  const cond = { all: [{ flag: 'a' }, { any: [{ var: 'b', op: '>', value: 1 }, { not: { flag: 'c' } }] }] };
  assert.deepEqual(variablesInCondition(cond).sort(), ['a', 'b', 'c']);
});
