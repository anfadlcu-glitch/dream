import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildStory } from '../js/editor/write/doc.js';
import { prepareStory } from '../js/engine/story.js';
import { checkStory } from '../js/engine/check.js';
import { draftFromPlain, plainNameBody, plainNameNeeded, plainBody, prosePositionKey, proseVersion, savedProsePosition } from '../js/engine/plain-prose.js';
import { buildWorkRow } from '../js/platform/validate.js';
import { openPublicationDraft } from '../js/editor/publication-management.js';

const body = '  첫 문장\n\n[타자] 문자 그대로\n@친구: 안녕\n{이름} <b>글</b>\n';
const build = (text = body) => buildStory({ text, plain: true, meta: { title: '오늘의 글', category: 'dream' }, reader: null }, 'essay').story;

test('plain drafts round-trip literal syntax, spacing, newlines and long text', () => {
  const raw = body + '길'.repeat(18000);
  const draft = build(raw);
  const ready = prepareStory(draft).story;
  assert.equal(plainBody(ready), raw);
  assert.deepEqual(ready.reader.fields, {});
  assert.deepEqual(ready.endings, {});
  assert.equal(ready.meta.hasSound, false);
  assert.deepEqual(checkStory(draft).issues, []);
  assert.equal(draftFromPlain(ready).text, raw);
  assert.equal(plainBody(prepareStory(build(body.replaceAll('\n', '\r\n'))).story), body);
});

test('plain post can publish without an ending or cover and uses general catalog format', () => {
  const draft = build();
  const { row, errors } = buildWorkRow(draft, { format: 'interactive', isNew: true, visibility: 'public' });
  assert.deepEqual(errors, []);
  assert.equal(row.format, 'general');
  assert.equal(row.cover_path, null);
  assert.equal(row.hook, '첫 문장\n[타자] 문자 그대로');
  assert.equal(row.chars, body.length);
  assert.equal(plainBody(prepareStory(row.story).story), body);
  assert.ok(checkStory(build(' \n ')).issues.some((i) => i.level === 'error'));
  assert.ok(buildWorkRow(build(''), {}).errors.some((e) => e.includes('본문')));
  draft.meta.title = ' ';
  assert.ok(buildWorkRow(draft, {}).errors.some((e) => e.includes('제목')));
});

test('legacy and interactive drafts do not switch readers just because they have narration', () => {
  const draft = build();
  delete draft.meta.plainProse;
  assert.equal(plainBody(draft), null);
  draft.meta.plainProse = true;
  draft.scenes.post.blocks.push({ type: 'choice', options: [] });
  assert.equal(plainBody(draft), null);
  draft.scenes.post.blocks.pop();
  draft.scenes.post.blocks[0].fx = 'type';
  assert.equal(plainBody(draft), null);
});

test('published post reopens as a plain draft on a different browser and preserves a linked local edit', () => {
  const data = new Map();
  const store = { set(k, v) { data.set(k, structuredClone(v)); return true; }, get(k, initial = null) { return data.get(k) ?? initial; }, isPersistent: () => true };
  const row = { id: 'server-post', story: build(), visibility: 'public', format: 'general' };
  assert.equal(openPublicationDraft(store, row), 'write.html?id=essay');
  assert.equal(store.get('write:doc:essay').text, body);
  assert.equal(store.get('editor:publish:essay').remoteId, row.id);
  store.set('write:doc:essay', { text: '수정 중', plain: true });
  assert.equal(openPublicationDraft(store, row), 'write.html?id=essay');
  assert.equal(store.get('write:doc:essay').text, '수정 중');
});

test('scroll progress only applies to the same text', () => {
  const data = new Map([[prosePositionKey('essay'), { version: proseVersion(body), ratio: .45 }]]);
  assert.equal(savedProsePosition(data, 'essay', body), .45);
  assert.equal(savedProsePosition(data, 'essay', '새 글'), 0);
});

test('opt-in plain dream name uses the actual reader input without a default, leaving other syntax literal', () => {
  const story = build();
  const raw = '안녕 {이름}. {이름:이} 왔다. [타자] {$x} {다른이름}';
  assert.equal(plainNameBody(story, raw, '하루'), raw);
  story.meta.plainNameTemplate = true;
  story.meta.category = 'dream';
  assert.equal(plainNameBody(story, raw, ''), raw);
  assert.equal(plainNameBody(story, raw, '하루'), '안녕 하루. 하루가 왔다. [타자] {$x} {다른이름}');
  const ready = prepareStory(story).story;
  assert.equal(plainNameBody(ready, raw, '하루'), '안녕 하루. 하루가 왔다. [타자] {$x} {다른이름}');
  assert.equal(buildWorkRow(ready, { visibility: 'public' }).row.story.meta.plainNameTemplate, true);
  assert.equal(draftFromPlain(ready).meta.plainNameTemplate, true);
  story.meta.category = 'original';
  assert.equal(plainNameBody(story, raw, '하루'), raw);
});

test('a plain dream episode needs a name only for explicit name tokens without a usable stored name', () => {
  const story = build();
  assert.equal(plainNameNeeded(story, '{이름}', ''), false);
  story.meta.plainNameTemplate = true;
  for (const input of [undefined, null, '', ' {} ', 42]) {
    assert.equal(plainNameNeeded(story, '{이름:은} 왔다.', input), true);
  }
  assert.equal(plainNameNeeded(story, '{이름}', '하루'), false);
  assert.equal(plainNameNeeded(story, '[타자] {다른이름} {$이름}', ''), false);
  assert.equal(plainNameNeeded(story, '문장', ''), false);
  story.meta.category = 'original';
  assert.equal(plainNameNeeded(story, '{이름}', ''), false);
  story.meta.category = 'dream';
  delete story.meta.plainProse;
  assert.equal(plainNameNeeded(story, '{이름}', ''), false);
});
