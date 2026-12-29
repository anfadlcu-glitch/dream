import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AFTERWORD_MAX, afterwordText, cleanAfterword } from '../js/engine/afterword.js';
import { prepareStory } from '../js/engine/story.js';
import { buildWorkRow } from '../js/platform/validate.js';

const story = (afterword) => ({ schemaVersion: 25, meta: { id: 'a', title: '글', category: 'original', afterword }, reader: { fields: {} }, characters: {}, variables: {}, start: 's',
  scenes: { s: { blocks: [{ type: 'narration', text: '가' }, { type: 'ending', endingId: 'e' }] } }, endings: { e: { title: '끝' } } });

test('작가의 말: 켰을 때만 보이고, 꺼도 써 둔 글은 원고에 남아요', () => {
  assert.equal(cleanAfterword('x'), null);
  assert.equal(cleanAfterword({ on: false, text: ' ' }), null);
  assert.deepEqual(cleanAfterword({ on: 'yes', text: '후기' }), { on: false, text: '후기' });
  assert.equal(cleanAfterword({ on: true, text: '가'.repeat(AFTERWORD_MAX + 5) }).text.length, AFTERWORD_MAX);
  assert.equal(afterwordText(story({ on: false, text: '후기' })), '');
  assert.equal(afterwordText(prepareStory(story({ on: true, text: ' 후기\n둘째 줄 ' })).story), '후기\n둘째 줄');
});

test('작가의 말: 꺼 둔 글은 올리지 않고, 켜고 비워 두면 알려 줘요', () => {
  const row = (afterword) => buildWorkRow(story(afterword), { visibility: 'public', genres: [], links: [], isNew: true });
  assert.equal(row({ on: false, text: '비밀 초고' }).row.story.meta.afterword, undefined);
  assert.deepEqual(row({ on: true, text: '후기' }).row.story.meta.afterword, { on: true, text: '후기' });
  assert.ok(row({ on: true, text: '' }).errors.some((e) => e.includes('작가의 말이 비어')));
});
