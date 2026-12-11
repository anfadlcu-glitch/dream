import test from 'node:test';
import assert from 'node:assert/strict';
import { CINEMATIC_EFFECTS, readCinematicEffect } from '../js/engine/screen-effects.js';
import { INLINE_SCREEN_EFFECTS, prepareStory } from '../js/engine/story.js';
import { parseStory } from '../js/editor/parser.js';
import { needsReadingBeat } from '../js/engine/reading-beat.js';
import { effectResults, wrapScreenLine } from '../js/editor/write/effect-library.js';

test('eight cinematics are discoverable, parse standalone or on a narration beat, and retain their labels on load', () => {
  assert.equal(CINEMATIC_EFFECTS.length, 8);
  // three.js로 그리는 두 연출(빗물 유리창·빛과 먼지)만 조금 길어요
  const long = new Set(['rain-glass', 'dust-light']);
  for (const { id, label, example, ms } of CINEMATIC_EFFECTS) {
    assert.ok(ms <= (long.has(id) ? 3200 : 1600));
    assert.equal(readCinematicEffect(label.replace(/ /g, '')).id, id);
    assert.ok(INLINE_SCREEN_EFFECTS.includes(id));
    assert.ok(effectResults('screen', label).some((x) => x.id === `screen:${id}`));
    const parsed = parseStory(`# 테스트\n[화면: ${label}]\n[화면: ${label}] ${example}`);
    assert.deepEqual(parsed.issues, []);
    const { story } = prepareStory(parsed.story);
    const [cue, line] = story.scenes[story.start].blocks;
    assert.deepEqual(cue, {type: 'effect', effect: id});
    assert.equal(needsReadingBeat(cue), false);
    assert.equal(line.text, example);
    assert.equal(line.screenFx, id);
  }
});

test('writer can apply or replace the effect on a line without inserting examples or rewriting words', () => {
  const source = '# 예\n아무도 없었다.\n';
  const picked = '없었다.';
  const from = source.indexOf(picked);
  const first = wrapScreenLine(source, from, from + picked.length, '문틈 빛');
  assert.equal(first.text, '# 예\n[화면: 문틈 빛] 아무도 없었다.\n');
  assert.equal(first.text.slice(first.start, first.end), picked);
  const next = wrapScreenLine(first.text, first.start, first.end, '전등 잔광');
  assert.equal(next.text, '# 예\n[화면: 전등 잔광] 아무도 없었다.\n');
  assert.equal(next.text.slice(next.start, next.end), picked);
});

test('an attached cinematic coexists with synthesized sound and text-motion tags without adding a block', () => {
  for (const line of ['[화면: 문틈 빛] [소리: 노크] [타자] 남아 있다.', '[소리: 노크] [화면: 문틈 빛] [타자] 남아 있다.']) {
    const { story, issues } = parseStory(line);
    assert.deepEqual(issues, []);
    const [block, next] = story.scenes[story.start].blocks;
    assert.equal(block.type, 'narration');
    assert.equal(block.text, '남아 있다.');
    assert.equal(block.sfx, 'knock');
    assert.equal(block.fx, 'type');
    assert.equal(block.screenFx, 'door-gap');
    assert.equal(next.type, 'ending');
  }
});
