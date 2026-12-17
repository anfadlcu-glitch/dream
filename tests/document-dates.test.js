import test from 'node:test';
import assert from 'node:assert/strict';
import { openDocumentDate, resolveDocumentDates } from '../js/reader/document-dates.js';
import { defaultDocumentSheet, readDocumentSheetLine, writeDocumentSheetSource, normalizeDocumentSheet } from '../js/engine/document-sheet.js';

test('Document dates are local calendar dates with rollover and padded display', () => {
  assert.equal(resolveDocumentDates('{날짜+7일} / {날짜+15일}', '2026-12-27'), '01월 03일 / 01월 11일');
  assert.equal(resolveDocumentDates('{날짜+7일}', '2028-02-22'), '02월 29일');
  assert.equal(resolveDocumentDates('{날짜+1일}', '2026-03-08'), '03월 09일');
  assert.equal(resolveDocumentDates('00월 00일 {이름}', '2026-12-20'), '00월 00일 {이름}');
});

test('Date anchor remains per work; preview and non-date documents do not save', () => {
  const map = new Map();
  globalThis.localStorage = { getItem: k => map.get(k), setItem: (k, v) => map.set(k, v) };
  const story = { meta: { id: '4' }, scenes: { s1: { blocks: [{ type: 'document_sheet', rows: [['{날짜+7일}']] }] } } };
  const day = n => new Date(2026, 11, n, 0, 15);
  try {
    assert.equal(openDocumentDate(story, { now: day(17), preview: true }), '2026-12-17');
    assert.equal(map.size, 0);
    assert.equal(openDocumentDate(story, { now: day(18) }), '2026-12-18');
    assert.equal(openDocumentDate(story, { now: day(19) }), '2026-12-18');
    assert.equal(openDocumentDate({ ...story, meta: { id: '5' } }, { now: day(19) }), '2026-12-19');
    assert.equal(openDocumentDate({ meta: { id: '6' }, scenes: {} }, { now: day(20) }), '2026-12-20');
    assert.equal(map.size, 2);
  } finally { delete globalThis.localStorage; }
});

test('Both reservation layouts and date fields remain editable and survive text export', () => {
  for (const [label, layout] of [['항공권', 'flight'], ['숙소 예약', 'hotel']]) {
    const block = defaultDocumentSheet();
    block.rows = [];
    assert.equal(readDocumentSheetLine(block, '양식: ' + label), undefined);
    readDocumentSheetLine(block, '행: 출발 | {날짜+15일} 18:40');
    assert.equal(normalizeDocumentSheet(block).layout, layout);
    const source = writeDocumentSheetSource(block);
    assert.ok(source.includes('양식: ' + label));
    assert.ok(source.includes('{날짜+15일} 18:40'));
  }
});
