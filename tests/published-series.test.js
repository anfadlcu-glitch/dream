import assert from 'node:assert/strict';
import { test } from 'node:test';
import { publishedSeries, publicEpisodeRows, isPublishedSequel } from '../js/platform/published-series.js';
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
