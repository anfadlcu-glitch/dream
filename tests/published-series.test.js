import assert from 'node:assert/strict';
import { test } from 'node:test';
import { publishedSeries, publicEpisodeRows, isPublishedSequel, publishedEpisodeEntry, publishedEpisodeUrl } from '../js/platform/published-series.js';
import { requiresOpeningName, openingNameStory } from '../js/reader/entry-preferences.js';

test('published table of contents preserves all seven positions and only shows same-author public, unblinded works', () => {
  const first = '388c0cc9-07f3-41b0-baed-c2730373d3f1';
  const series = publishedSeries(first);
  const rows = series.ids.map(id => ({ id, author_id: 'a', visibility: 'public', blinded: false, chars: 100 }));
  assert.equal(series.complete, true);
  assert.deepEqual(publicEpisodeRows(series, rows[0], rows.slice(1).reverse()).map(r => r.no), [1, 2, 3, 4, 5, 6, 7]);
  rows[1].visibility = 'private';
  rows[2].blinded = true;
  rows[3].author_id = 'b';
  assert.deepEqual(publicEpisodeRows(series, rows[0], rows.slice(1)).map(r => r.no), [1, 5, 6, 7]);
  assert.equal(isPublishedSequel(first), false);
  assert.equal(isPublishedSequel(series.ids[6]), true);
});

test('first episode and standalone openings require a name but subsequent episodes do not', () => {
  assert.equal(requiresOpeningName({ serial: false }), true);
  assert.equal(requiresOpeningName({ serial: true, firstScene: 'first' }), true);
  assert.equal(requiresOpeningName({ serial: true, firstScene: 'first', scene: 'first' }), true);
  assert.equal(requiresOpeningName({ serial: true, firstScene: 'first', scene: 'other' }), false);
  assert.equal(requiresOpeningName({ serial: true, firstScene: 'first', publishedSequel: true }), false);
  const original = { reader: { fields: {} } };
  assert.deepEqual(Object.keys(openingNameStory(original).reader.fields), ['이름']);
  assert.deepEqual(original.reader.fields, {});
});

import { createStorage } from '../js/engine/storage.js';
import { autoSave } from '../js/engine/saves.js';
import { prosePositionKey, proseEpisodeKey } from '../js/engine/plain-prose.js';

test('a normal published episode selection preserves unfinished saves; explicit restart stays unchanged', () => {
  const storage = createStorage({ backend: null });
  const id = 'episode-a';
  const workId = 'w-' + id;
  const initial = publishedEpisodeUrl(id);
  assert.deepEqual(publishedEpisodeEntry(storage, id), { resume: false, href: initial });
  autoSave(storage, workId, { game: { sceneId: 'a', index: 4, trail: [], vars: {} }, names: {} });
  assert.deepEqual(publishedEpisodeEntry(storage, id), { resume: true, href: 'read.html?id=episode-a&continue=1' });
  assert.equal(publishedEpisodeEntry(storage, 'episode-b').resume, false);
  assert.equal(publishedEpisodeUrl(id), initial);
  autoSave(storage, workId, { game: { sceneId: 'a', index: 5, endingId: 'end', vars: {} }, names: {} });
  assert.equal(publishedEpisodeEntry(storage, id).resume, false);
});

test('partial published prose resumes including a remembered internal episode, not completed or malformed ratios', () => {
  const storage = createStorage({ backend: null });
  const id = 'prose-a', workId = 'w-' + id;
  for (const ratio of [0, 1, '0.4', -1, 2]) {
    storage.set(prosePositionKey(workId), { version: '10:123', ratio });
    assert.equal(publishedEpisodeEntry(storage, id).resume, false);
  }
  storage.set(prosePositionKey(workId), { version: '10:123', ratio: 0.4 });
  assert.equal(publishedEpisodeEntry(storage, id).resume, true);
  storage.set('plain-last:' + workId, 'second');
  storage.set(prosePositionKey(proseEpisodeKey(workId, 'second')), { version: '20:123', ratio: 0.7 });
  assert.equal(publishedEpisodeEntry(storage, id).resume, true);
  assert.equal(publishedEpisodeEntry(storage, 'another').resume, false);
});
