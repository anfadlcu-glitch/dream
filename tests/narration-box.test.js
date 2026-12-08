import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanNarrationBox, readBoxSpec, writeBoxSource } from '../js/engine/narration-box.js';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { boardUnits, changeBoardBox } from '../js/editor/write/block-board.js';
const box = { preset: 'sticky', line: 'wave', texture: 'leaves', color: '#287051', width: 5 };
const getBlocks = ({ story }) => story.scenes[story.start].blocks;
test('narration frame stores allowlisted controls, rejects CSS and invalid widths', () => {
  assert.deepEqual(readBoxSpec('sticky | wave | leaves | #287051 | 5'), box);
  assert.equal(readBoxSpec('sticky | wave | leaves | url(evil) | 5'), undefined);
  assert.equal(readBoxSpec('sticky | wave | leaves | #287051 | 200'), undefined);
  assert.deepEqual(cleanNarrationBox({ preset: { toString: null }, line: [], texture: 'constructor', color: 'url(evil)', width: 1e8 }),
    { preset: 'custom', line: 'solid', texture: 'plain', color: '#877366', width: 8 });
});
test('adding or removing a frame leaves another paragraph, effects and inline formatting unchanged', () => {
  const text = '첫 줄\n둘째 {{글꾸: 굵게|문장}}\n\n다음 지문\n\n[소리: 노크] 똑. 똑. 똑.';
  const parse = parseStory(text);
  const units = boardUnits(parse, text);
  const first = changeBoardBox(parse, text, units[0], box);
  assert.ok(first);
  const withBox = parseStory(first.text);
  assert.deepEqual(getBlocks(withBox)[0], { ...getBlocks(parse)[0], box });
  assert.deepEqual(getBlocks(withBox).slice(1), getBlocks(parse).slice(1));
  assert.deepEqual(getBlocks(prepareStory(withBox.story))[0].box, box);
  const removed = changeBoardBox(withBox, first.text, boardUnits(withBox, first.text)[0], null);
  assert.equal(removed.text, text);
});
test('box wraps a multiline styled narration without moving styled anchors', () => {
  const text = '[글꾸미기: 굵게] ' + writeBoxSource('첫 줄\n둘째 줄\n\n그다음', box);
  const parsed = parseStory(text);
  assert.equal(getBlocks(parsed)[0].text, '첫 줄\n둘째 줄');
  // Rewriting puts the box outside other modifiers, and cannot secretly join or split text.
  const rewritten = writeBoxSource(text, box);
  assert.equal((rewritten.match(/\[글박스:/g) ?? []).length, 1);
  const next = parseStory(rewritten);
  assert.equal(getBlocks(next)[0].text, '첫 줄\n둘째 줄');
  assert.equal(getBlocks(next)[0].format.bold, true);
  const removed = changeBoardBox(next, rewritten, boardUnits(next, rewritten)[0], null);
  assert.ok(removed);
  assert.equal(getBlocks(parseStory(removed.text))[0].text, '첫 줄\n둘째 줄');
  assert.equal(getBlocks(parseStory(removed.text))[0].box, undefined);
});

import { selectedInlineText, styleInlineSelection, styleSelectedLines } from '../js/editor/write/text-styles.js';
import { wrapCutLine, wrapScreenLine } from '../js/editor/write/effect-library.js';

test('boxed paragraph keeps underline selection, whole style and effects on the same block', () => {
  const initial = writeBoxSource('첫 낱말 나머지.\n둘째 줄.', box);
  const from = initial.indexOf('낱말');
  const parsed = parseStory(initial);
  const spans = selectedInlineText(parsed, initial, from, from + 2);
  const underline = styleInlineSelection(initial, from, from + 2, spans, { underline: true }).text;
  const bold = styleSelectedLines(underline, 0, 0, new Set([1]), { bold: true }).text;
  const cinema = wrapScreenLine(bold, 0, 0, '문틈 빛').text;
  const cut = wrapCutLine(cinema, 0, 0, '잔상').text;
  const [divider, b] = getBlocks(parseStory(cut));
  assert.equal(divider.type, 'cut');
  assert.equal(b.type, 'narration');
  assert.equal(b.text, '첫 낱말 나머지.\n둘째 줄.');
  assert.deepEqual(b.box, box);
  assert.equal(b.format.bold,true);
  assert.equal(b.textSpans[0].format.underline,true);
  assert.ok(b.screenFx);
  const [typed] = getBlocks(parseStory('[타자] ' + initial));
  assert.equal(typed.fx,'type');
  assert.equal(typed.text,b.text);
  assert.deepEqual(typed.box,box);
});
