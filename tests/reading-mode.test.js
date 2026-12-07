import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildWorkRow } from '../js/platform/validate.js';
import { prepareStory } from '../js/engine/story.js';
import { initialReadingRecommendation, normalizeReadingMode } from '../js/reader/mode.js';

const story = () => ({
  meta: { id: 'mode-test', title: 'Test', readingMode: 'dark' },
  start: 'a', scenes: { a: { blocks: [{ type: 'narration', text: 'Test story.' }] } },
  endings: {},
});

test('발행 추천은 두 밝기 모드만 저장하고 비추천으로 제거할 수 있다', () => {
  const draft = story();
  for (const setting of ['dark', 'light', 'none', 'invalid', undefined]) {
    const { row, errors } = buildWorkRow(draft, { readingMode: setting });
    assert.deepEqual(errors, []);
    const expected = ['none', 'invalid'].includes(setting) ? undefined : setting ?? 'dark';
    assert.equal(prepareStory(row.story).story.meta.readingMode, expected);
    assert.equal('readingMode' in row.story.meta, expected !== undefined);
    assert.equal(draft.meta.readingMode, 'dark');
  }
  assert.equal(normalizeReadingMode({ dark: true }), null);
});

test('재발행은 저장된 변경 또는 서버의 공개 설정을 우선한다', () => {
  const draft = story();
  assert.equal(initialReadingRecommendation({}, draft.meta, undefined), 'dark');
  assert.equal(initialReadingRecommendation({}, draft.meta, { reading_mode: 'light' }), 'light');
  assert.equal(initialReadingRecommendation({}, draft.meta, { reading_mode: null }), 'none');
  assert.equal(initialReadingRecommendation({ readingMode: 'none' }, draft.meta, { reading_mode: 'dark' }), 'none');
  assert.equal(initialReadingRecommendation({ readingMode: 'light' }, draft.meta, { reading_mode: 'dark' }), 'light');
});
