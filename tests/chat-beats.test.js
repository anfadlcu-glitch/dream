import assert from 'node:assert/strict';
import test from 'node:test';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { chatLineControls, toggleChatTogether, insertChatReadMarker, findRoom } from '../js/editor/write/doc.js';
import { applyPreviewLocation, previewLocation } from '../js/editor/write/preview-start.js';
import { newGame } from '../js/engine/player.js';

const starter = '[카톡: 장도고]\n@나: 우산 두 개 있는 사람?\n@이규: 있음\n@노수민: 부러진 건 괜찮나요?';
const first = story => story.scenes[story.start].blocks[0];

test('현재 말풍선을 위 메시지와 묶고 마지막 읽음을 묶음 뒤에 적용', () => {
  const start = starter.indexOf('부러진');
  const paired = toggleChatTogether(starter, start, start + 3, chatLineControls(parseStory(starter), starter, start), true);
  assert.equal(paired.text.slice(paired.start, paired.end), '부러진');
  assert.equal(paired.text.replace('[동시 발송] ', ''), starter);
  const fromLead = paired.text.indexOf('있음');
  const ready = insertChatReadMarker(paired.text, fromLead, fromLead, chatLineControls(parseStory(paired.text), paired.text, fromLead));
  assert.equal(ready.text, paired.text + '\n[마지막 읽음]');
  assert.equal(findRoom(ready.text, ready.text.length).room, '장도고');
  const parsed = parseStory(ready.text);
  assert.deepEqual(parsed.issues, []);
  const { story, warnings } = prepareStory(parsed.story);
  assert.deepEqual(warnings, []);
  assert.equal(first(story).messages[2].withPrevious, true);
  assert.deepEqual(first(story).messages[3], { readAll: true });
  const game = newGame(story);
  assert.ok(applyPreviewLocation(story, game, previewLocation(parsed, ready.text, paired.start)));
  assert.deepEqual(first(story).messages.map(m => m.text ?? '읽음'), ['있음','부러진 건 괜찮나요?','읽음']);
});

test('날짜·다른 방을 건너 묶을 수 없고, 읽음 전 내 말풍선이 없으면 적용하지 않음', () => {
  const text = '[카톡: 단톡]\n@이규: 야.\n[다음 날]\n[동시 발송] @최종수: 우산 없냐?\n[마지막 읽음]\n[카톡: 최종수]\n[동시 발송] @나: 있어.';
  const parsed = parseStory(text);
  assert.equal(parsed.issues.length, 3);
  const firstRoom = first(parsed.story);
  assert.equal(firstRoom.messages[2].withPrevious, undefined);
  assert.ok(firstRoom.messages.every((m) => !m.readAll));
  assert.equal(parsed.story.scenes[parsed.story.start].blocks[1].messages[0].withPrevious, undefined);
});

test('유효한 카톡 JSON만 남기고 날짜 뒤 잘못 붙은 동시 발송은 무시', () => {
  const raw = parseStory(starter).story;
  const room = first(raw);
  room.messages = [{ from: 'me', text: '먼저 가.', withPrevious: true }, { divider: '다음 날' },
    { from: 'c1', text: '잠깐만.', withPrevious: true }, { readAll: true, withPrevious: true }, { readAll: true }];
  const msgs = first(prepareStory(raw).story).messages;
  assert.deepEqual(msgs.map(m=>m.withPrevious), [undefined,undefined,undefined,undefined]);
  assert.deepEqual(msgs[3], { readAll: true });
});
