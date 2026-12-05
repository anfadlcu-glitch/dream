import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { autoSave } from '../js/engine/saves.js';
import { createStorage } from '../js/engine/storage.js';
import { homeEntry, readingHistory, SAMPLE_ENTRY } from '../js/platform/home-entry.js';
import { recordRecent } from '../js/platform/recent.js';
import { readingTime, shortInfo, workGenres, workTeaser } from '../js/platform/work-row.js';

const WORK = { id: '11111111-a111-b111-c111-111111111111', title: '뒤늦게 온 초대장' };
const makeStorage = () => createStorage({ backend: null });
const save = (storage, storyId, savedAt, endingId = null) => autoSave(storage, storyId, {
  game: { sceneId: 'door', trail: [], vars: {}, items: [], endingId }, names: {},
}, savedAt);

test('fresh visitor gets the public static sample even with an empty catalogue', () => {
  const storage = makeStorage();
  const sample = JSON.parse(readFileSync(new URL('../stories/sample.json', import.meta.url), 'utf8'));
  assert.equal(homeEntry(storage), SAMPLE_ENTRY);
  assert.equal(SAMPLE_ENTRY.id, sample.meta.id);
  assert.equal(SAMPLE_ENTRY.title, sample.meta.title);
  assert.equal(SAMPLE_ENTRY.genre, sample.meta.genres.join(' · '));
  const opening = sample.scenes[sample.start].blocks.find((block) => block.type === 'narration').text.split(String.fromCharCode(10))[0];
  assert.equal(SAMPLE_ENTRY.hook, opening);
  assert.equal(SAMPLE_ENTRY.href, 'read.html?story=sample&demo=1');
});

test('unfinished catalogue work loads its existing autosave; finished/stale work does not', () => {
  const storage = makeStorage();
  recordRecent(storage, WORK, 20);
  assert.equal(homeEntry(storage).kind, 'sample');
  save(storage, `w-${WORK.id}`, 21);
  assert.equal(homeEntry(storage).title, WORK.title);
  assert.equal(homeEntry(storage).href, `read.html?id=${WORK.id}&continue=1`);
  save(storage, `w-${WORK.id}`, 23, 'done');
  assert.equal(homeEntry(storage).kind, 'sample');
});

test('sample and catalogue progress share newest unfinished criterion', () => {
  const storage = makeStorage();
  recordRecent(storage, WORK, 20);
  save(storage, `w-${WORK.id}`, 23);
  save(storage, SAMPLE_ENTRY.id, 27);
  assert.equal(homeEntry(storage).href, 'read.html?story=sample&continue=1');
  assert.equal(readingHistory(storage).length, 2);
  save(storage, `w-${WORK.id}`, 30);
  assert.equal(homeEntry(storage).title, WORK.title);
  save(storage, SAMPLE_ENTRY.id, 35, 'done');
  assert.equal(readingHistory(storage).length, 1);
});

test('a title card shows known genre and approximate duration, never a missing duration', () => {
  assert.equal(shortInfo({ category: 'dream', genres: ['미스터리'], chars: 2400 }), '미스터리 · 약 4분');
  assert.equal(shortInfo({ category: 'dream', chars: 0 }), '드림');
  assert.equal(readingTime({}), null);
  assert.equal(workTeaser({ summary: ' 안내문 끝에 한 줄이 있었다.', hook: '다른 문장' }), '안내문 끝에 한 줄이 있었다.');
  assert.equal(workTeaser({ hook: '첫 문장\n두 번째 문장' }), '첫 문장');
  assert.equal(workTeaser({}), '');
});

test('featured public work uses the first available row, with local resume taking precedence', () => {
  const storage = makeStorage();
  const rows = [
    { ...WORK, id: '22222222-a222-b222-c222-222222222222', visibility: 'private' },
    { ...WORK, id: '33333333-a333-b333-c333-333333333333', blinded: true },
    WORK,
    { ...WORK, id: '44444444-a444-b444-c444-444444444444' },
  ];
  const feature = homeEntry(storage, rows);
  assert.equal(feature.kind, 'public');
  assert.equal(feature.title, WORK.title);
  assert.equal(feature.href, `work.html?id=${WORK.id}`);
  save(storage, SAMPLE_ENTRY.id, 27);
  assert.equal(homeEntry(storage, rows).href, 'read.html?story=sample&continue=1');
});

test('both genre labels survive without inventing a duration', () => {
  assert.deepEqual(workGenres({ genres: ['공포', '추리·미스터리', '공포'] }), ['공포', '추리·미스터리']);
  assert.equal(shortInfo({ genres: ['공포', '추리·미스터리'], chars: 0 }), '공포 · 추리·미스터리');
  assert.equal(shortInfo({ genres: ['공포', '추리·미스터리'], chars: 2400 }), '공포 · 추리·미스터리 · 약 4분');
});
