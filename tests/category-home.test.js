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
  const q = Object.fromEntries(['select', 'eq', 'in', 'contains', 'not', 'or', 'order', 'range', 'is'].map((op) => [op,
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
  // 연재: 2화부터는 숨기고, 새로운 순은 최근 회차 날짜로
  assert.ok(calls.some(([op, key, v]) => op === 'is' && key === 'series_id' && v === null));
  calls.length = 0;
  await listWorks({});
  assert.ok(calls.some(([op, key]) => op === 'order' && key === 'latest_at'));
});

test('연재 칸이 아직 없는 서버면 예전 목록으로 한 번 더 물어봐요', async () => {
  const selects = [];
  let first = true;
  const q = Object.fromEntries(['eq', 'in', 'contains', 'not', 'or', 'order', 'range', 'is'].map((op) => [op, () => q]));
  q.select = (cols) => { selects.push(cols); return q; };
  q.then = (resolve) => {
    const res = first ? { data: null, error: { code: '42703', message: 'column work_list.series_id does not exist' } } : { data: [{ id: 'x', title: 't', author_nickname: 'n' }], error: null };
    first = false;
    resolve(res);
  };
  globalThis.supabase = { createClient: () => ({ from: () => q }) };
  const { listWorks: fresh } = await import('../js/platform/api.js?fallback');
  const rows = await fresh({});
  assert.equal(rows.length, 1);
  assert.match(selects[0], /series_id/);
  assert.doesNotMatch(selects[1], /series_id/);
});

test('회차가 묶인 첫 화는 목록에서 작품 이름과 전체 회차 수로', async () => {
  const q = Object.fromEntries(['select', 'eq', 'in', 'contains', 'not', 'or', 'order', 'range', 'is'].map((op) => [op, () => q]));
  q.then = (resolve) => resolve({ data: [{ id: 'r', title: '시설관리과 1화', episode_count: 2, author_nickname: 'n' }], error: null });
  globalThis.supabase = { createClient: () => ({ from: () => q }) };
  const { listWorks: fresh } = await import('../js/platform/api.js?rows');
  const [row] = await fresh({});
  assert.equal(row.title, '시설관리과');
  assert.equal(row.series_total, 3);
  assert.equal(row.episode_title, '시설관리과 1화');
});
