import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStorage } from '../js/engine/storage.js';
import { createEmptyStory } from '../js/editor/model.js';
import { loadWork, listWorks } from '../js/editor/works.js';
import { importWriterJSON, MAX_WRITER_JSON, recentWriting, writingEntryRoute } from '../js/editor/write/author-entry.js';

const persistent = (limit = () => false) => {
  const map = new Map();
  return createStorage({ backend: {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => { if (limit(key)) throw new Error('full'); map.set(key, value); },
    removeItem: (key) => map.delete(key),
  } });
};

test('writer chooser can reopen the last available draft and ignore outdated shortcuts', () => {
  const drafts = [{id:'newer'}, {id:'last'}, {id:'gone'}];
  assert.equal(recentWriting('last', drafts, (id) => id !== 'gone')?.id, 'last');
  assert.equal(recentWriting('gone', drafts, (id) => id !== 'gone')?.id, 'newer');
  assert.equal(recentWriting('last', drafts, () => false), null);
});

test('writer JSON checks contents, handles BOMs, and stores an independent editable draft', () => {
  const storage = persistent();
  const raw = createEmptyStory('take-one');
  assert.equal(importWriterJSON(storage, '{ typo }').story, null);
  assert.equal(importWriterJSON(storage, '가'.repeat(Math.floor(MAX_WRITER_JSON / 3) + 1)).story, null);
  const first = importWriterJSON(storage, '\uFEFF\n' + JSON.stringify(raw));
  assert.equal(first.story?.meta.id, 'take-one');
  assert.equal(loadWork(storage, 'take-one')?.meta.title, raw.meta.title);
  const duplicate = importWriterJSON(storage, JSON.stringify(raw));
  assert.ok(duplicate.copied);
  assert.notEqual(duplicate.story.meta.id, raw.meta.id);
  assert.equal(listWorks(storage).length, 2);
});

test('new imports do not inherit a surviving publishing link or overwrite a separate text draft', () => {
  const storage = persistent();
  storage.set('editor:publish:linked', { remoteId: 'server-id' });
  storage.set('write:doc:linear', { text: '기존 원고' });
  for (const id of ['linked', 'linear']) {
    const result = importWriterJSON(storage, JSON.stringify(createEmptyStory(id)));
    assert.ok(result.copied);
    assert.notEqual(result.story.meta.id, id);
    assert.equal(storage.get(`editor:publish:${result.story.meta.id}`), null);
  }
  assert.equal(storage.get('editor:publish:linked').remoteId, 'server-id');
  assert.equal(storage.get('write:doc:linear').text, '기존 원고');
});

test('writer entry does not navigate to a memory-only or partially saved import', () => {
  const raw = JSON.stringify(createEmptyStory('must-persist'));
  const disabled = createStorage({ backend: null });
  assert.equal(importWriterJSON(disabled, raw).story, null);
  assert.equal(loadWork(disabled, 'must-persist'), null);
  for (const failedKey of ['inovel:editor:work:must-persist', 'inovel:editor:works']) {
    const storage = persistent((key) => key === failedKey);
    assert.equal(importWriterJSON(storage, raw).story, null);
    assert.equal(loadWork(storage, 'must-persist'), null);
    assert.deepEqual(listWorks(storage), []);
  }
});


test('a writing-start or importer link takes precedence over a previous draft ID', () => {
  assert.deepEqual(writingEntryRoute('?id=work-a'), {id:'work-a',missing:false,importOpen:false});
  assert.deepEqual(writingEntryRoute('?id=work-a&entry=1'), {id:null,missing:false,importOpen:false});
  assert.deepEqual(writingEntryRoute('?id=work-a&mode=json'), {id:null,missing:false,importOpen:true});
  assert.deepEqual(writingEntryRoute('?id=../../bad'), {id:null,missing:true,importOpen:false});
});
