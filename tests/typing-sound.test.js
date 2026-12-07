import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { simpleLineAction } from '../js/editor/write/simple-tools.js';
import { writeText } from '../js/reader/dom.js';

const first = (story) => story.scenes[story.start].blocks[0];
test('타자 기본은 무음, 소리 옵션은 형식 정리 후에도 남고 별도 효과음과 공존', () => {
  const silent = first(parseStory('[타자] 문이 열렸다.').story);
  assert.equal(silent.fx, 'type');
  assert.equal(silent.format, undefined);
  for (const line of ['[타자: 소리] [소리: 철컥] 문이 열렸다.', '[소리: 철컥] [타자: 소리] 문이 열렸다.']) {
    const parsed = parseStory(line);
    assert.deepEqual(parsed.issues, []);
    const block = first(prepareStory(parsed.story).story);
    assert.deepEqual([block.text, block.fx, block.format.anim, block.sfx], ['문이 열렸다.', 'type', 'typewriterSound', 'latch']);
  }
});

test('혼잣말과 함께 쓰며 현재 줄에서 소리 선택을 바꿔도 본문이 그대로', () => {
  for (const source of ['[혼잣말] [타자: 소리] 누구야.', '[타자: 소리] [혼잣말] 누구야.']) {
    const parsed = parseStory(source);
    assert.deepEqual(first(parsed.story).format, { anim: 'typewriterSound', delivery: 'aside' });
    const pos = source.indexOf('누구야');
    const change = simpleLineAction(parsed, source, pos, pos + 3, 'type');
    const block = first(parseStory(change.text).story);
    assert.equal(change.text.slice(change.start, change.end), '누구야');
    assert.deepEqual(block.format, { anim: 'typewriter', delivery: 'aside' });
    assert.equal(block.text, '누구야.');
    const on = simpleLineAction(parseStory(change.text), change.text, change.start, change.end, 'typeSound');
    assert.equal(first(parseStory(on.text).story).format.anim, 'typewriterSound');
  }
});

test('소리 타자는 보이는 글자에만 소리를 내고 건너뛰기·정적 연출에는 울리지 않음', async () => {
  for (const [anim, flags, expected] of [
    ['typewriter', {}, 0], ['typewriterSound', {}, 2],
    ['typewriterSound', { instant: true }, 0], ['typewriterSound', { reduceMotion: true }, 0],
    ['typewriterSound', { skipping: () => true }, 0],
  ]) {
    let ticks = 0;
    const node = { textContent: '', classList: new Set() };
    node.classList.remove = node.classList.delete;
    await writeText(node, '가 나', { anim }, { scroll() {}, wait() {}, typingTick() { ticks++; }, ...flags });
    assert.equal(ticks, expected);
    assert.equal(node.textContent, '가 나');
    assert.equal(node.classList.has('typing'), false);
  }
});
