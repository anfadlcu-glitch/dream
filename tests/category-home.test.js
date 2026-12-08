import test from 'node:test';
import assert from 'node:assert/strict';
import { originalShelf } from '../js/platform/category-home.js';
import { listWorks } from '../js/platform/api.js';

test('original category routes accept catalogue genres, not arbitrary shelf values', () => {
  assert.equal(originalShelf('추리·미스터리'), '추리·미스터리');
  assert.equal(originalShelf('판타지'), '판타지');
  assert.equal(originalShelf('dream'), '');
  assert.equal(originalShelf(null), '');
});

test('category queries keep public/exclusion controls and use scoped search columns', async () => {
  const calls = [];
  const q = Object.fromEntries(['select', 'eq', 'in', 'contains', 'not', 'or', 'order', 'range'].map((op) => [op,
    (...args) => { calls.push([op, ...args]); return q; },
  ]));
  q.then = (resolve) => resolve({ data: [], error: null });
  globalThis.supabase = { createClient: () => ({ from: (name) => { assert.equal(name, 'work_list'); return q; } }) };
  await listWorks({ category: 'original', categoryGenre: '공포', genre: '판타지', q: '메모', excludeTags: ['유혈'] });
  assert.ok(calls.some(([op, key, v]) => op === 'eq' && key === 'category' && v === 'original'));
  assert.ok(calls.some(([op, key, v]) => op === 'eq' && key === 'visibility' && v === 'public'));
  assert.ok(calls.some(([op, key, v]) => op === 'eq' && key === 'blinded' && v === false));
  assert.deepEqual(calls.find(([op]) => op === 'contains'), ['contains', 'genres', ['판타지', '공포']]);
  assert.ok(calls.some(([op, key]) => op === 'not' && key === 'warnings'));
  assert.equal(calls.find(([op]) => op === 'or')[1], 'title.ilike.*메모*,author_nickname.ilike.*메모*,summary.ilike.*메모*');
  calls.length = 0;
  await listWorks({ fanShelf: 'bl', q: '학교', sort: 'popular' });
  assert.deepEqual(calls.find(([op]) => op === 'in'), ['in', 'category', ['fanfic', 'dream']]);
  assert.deepEqual(calls.find(([op]) => op === 'contains'), ['contains', 'genres', ['BL']]);
  assert.equal(calls.find(([op]) => op === 'or')[1], 'title.ilike.*학교*,fandom.ilike.*학교*,summary.ilike.*학교*');
  assert.ok(calls.some(([op, key]) => op === 'order' && key === 'plays'));
});
