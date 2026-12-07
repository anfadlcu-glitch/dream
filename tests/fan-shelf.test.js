import test from 'node:test';
import assert from 'node:assert/strict';
import { fanShelfState, filterFanShelf } from '../js/platform/fan-shelf.js';
import { buildWorkRow } from '../js/platform/validate.js';

test('2차 기본 주소, 새 딥링크, 예전 드림 주소를 지원한다', () => {
  assert.equal(fanShelfState(new URLSearchParams('tab=fanfic')), 'all');
  assert.equal(fanShelfState(new URLSearchParams('tab=fanfic&section=gl')), 'gl');
  assert.equal(fanShelfState(new URLSearchParams('tab=fanfic&section=invalid')), 'all');
  assert.equal(fanShelfState(new URLSearchParams('tab=dream&q=하이큐')), 'dream');
});

test('2차 전체는 드림을 포함하며, BL·GL은 1차를 제외하고 각각 장르를 사용한다', () => {
  const build = (shelf) => {
    const calls = [];
    const query = Object.fromEntries(['in', 'eq', 'contains'].map((verb) =>
      [verb, (...args) => { calls.push([verb, ...args]); return query; }]));
    assert.equal(filterFanShelf(query, shelf), query);
    return calls;
  };
  assert.deepEqual(build('all'), [['in', 'category', ['fanfic', 'dream']]]);
  assert.deepEqual(build('dream'), [['eq', 'category', 'dream']]);
  assert.deepEqual(build('bl'), [['in', 'category', ['fanfic', 'dream']], ['contains', 'genres', ['BL']]]);
  assert.deepEqual(build('gl'), [['in', 'category', ['fanfic', 'dream']], ['contains', 'genres', ['GL']]]);
});

test('발행 시 드림과 BL·GL을 함께 저장하며, 분류 없는 2차도 저장한다', () => {
  const dream = buildWorkRow({ meta: { title: '드림', category: 'dream' }, scenes: {} }, { genres: ['BL', 'GL'] });
  assert.deepEqual(dream.errors, []);
  assert.equal(dream.row.category, 'dream');
  assert.deepEqual(dream.row.genres, ['BL', 'GL']);
  const other = buildWorkRow({ meta: { title: '2차', category: 'fanfic' }, scenes: {} }, {});
  assert.deepEqual(other.errors, []);
  assert.equal(other.row.category, 'fanfic');
  assert.deepEqual(other.row.genres, []);
});
