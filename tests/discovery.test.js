import { test } from 'node:test';
import assert from 'node:assert/strict';
import { availableGenres, meaningfulRanking, splitFirstLines } from '../js/platform/discovery.js';
import { homeEntry } from '../js/platform/home-entry.js';
import { createStorage } from '../js/engine/storage.js';

test('genre shortcuts count valid public genres, not duplicated labels or unsupported tags', () => {
  assert.deepEqual(availableGenres([
    { genres: ['공포', '공포', '추리·미스터리', '없는 장르'] },
    { genres: ['로맨스', '추리·미스터리'] },
    { genres: '공포' }, null,
  ]), ['추리·미스터리', '공포', '로맨스']);
  assert.deepEqual(availableGenres([]), []);
});

test('real rankings require enough titles and positive signals', () => {
  const items = [0, 6, 2, 1, 0].map((n) => ({ plays: n, likes: 0 }));
  assert.equal(meaningfulRanking(items.slice(0, 4), 'popular'), false);
  assert.equal(meaningfulRanking(items), false);
  assert.equal(meaningfulRanking(items, 'popular'), true);
  assert.equal(meaningfulRanking([{ likes: 100 }]), false);
});

test('single first line is discoverable without pretending there are more', () => {
  const row = { hook: '첫 문장이 있다.' };
  assert.deepEqual(splitFirstLines([row, { hook: '  ' }]), { cards: [row], hasMore: false });
  const many = Array.from({ length: 7 }, (_, i) => ({ hook: '첫 문장 ' + i }));
  assert.deepEqual(splitFirstLines(many), { cards: many.slice(0, 6), hasMore: true });
});

test('public detail links and quick start links are separate; resume stays its own link', () => {
  const store = createStorage({backend:null});
  const work = { id:'00000000-ffff-0a0a-bcdb-111111111111', title:'공개 작품', visibility:'public' };
  const entry = homeEntry(store, [work]);
  assert.equal(entry.href, 'work.html?id=' + work.id);
  assert.equal(entry.startHref, 'read.html?id=' + work.id + '&start=1');
  assert.equal(homeEntry(store, [{...work,visibility:'private'}]).startHref, undefined);
});
