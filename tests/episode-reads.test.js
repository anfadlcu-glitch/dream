import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStorage } from '../js/engine/storage.js';
import { readEpisodeIds, markEpisodeRead, episodeOwnTitle, episodeLabel, seriesTitle, nextUnreadEpisode, episodeDate } from '../js/engine/episode-reads.js';

test('열어 본 회차를 기억하고, 저장이 막혀도 메모리로 남아요', () => {
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() {} };
  for (const storage of [createStorage({ backend: null }), createStorage({ backend: blocked })]) {
    markEpisodeRead(storage, 'w-1', 'a');
    markEpisodeRead(storage, 'w-1', 'a');
    markEpisodeRead(storage, 'w-1', 'b');
    assert.deepEqual([...readEpisodeIds(storage, 'w-1')], ['a', 'b']);
    assert.equal(readEpisodeIds(storage, 'w-2').size, 0);
  }
});

test('회차 이름: 번호만 있는 제목은 두 번 쓰지 않아요', () => {
  assert.equal(episodeOwnTitle('4화', 4), '');
  assert.equal(episodeOwnTitle('제 4화', 4), '');
  assert.equal(episodeOwnTitle('방송 사고', 3), '방송 사고');
  assert.equal(episodeLabel({ no: 3, title: '방송 사고' }), '3화 · 방송 사고');
  assert.equal(episodeLabel({ no: 4, title: '4화' }), '4화');
});

test('따로 올린 회차 제목에서 작품 제목만 뽑아요', () => {
  assert.equal(seriesTitle('우리 학교 스트리머 3화'), '우리 학교 스트리머');
  assert.equal(seriesTitle('시설관리과 - 2화'), '시설관리과');
  assert.equal(seriesTitle('3화'), '3화');
  assert.equal(seriesTitle('평범한 제목'), '평범한 제목');
});

test('이어 읽기: 열어 본 회차 중 가장 뒤의 다음 화', () => {
  const rows = [{ id: 'a', no: 1 }, { id: 'b', no: 2 }, { id: 'c', no: 3 }];
  assert.equal(nextUnreadEpisode(rows, new Set()), null);
  assert.equal(nextUnreadEpisode(rows, new Set(['a'])).id, 'b');
  assert.equal(nextUnreadEpisode(rows, new Set(['c', 'a'])).id, 'c');
  assert.equal(episodeDate('2026-11-12T03:00:00Z').endsWith('12일'), true);
  assert.equal(episodeDate('bad'), '');
});
