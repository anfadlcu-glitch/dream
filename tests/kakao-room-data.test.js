import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';

test('Kakao structured fields survive TXT parse and JSON preparation with no visible tags', () => {
  const parsed = parseStory(`[카톡: 우리 방]
[카톡 공지: 저녁 모임]
[카톡 공지 원문: root]
[보낸 시각: 08:30] [메시지 ID: root] @은우: 먼저 왔어.
[동시 발송] [묶음 답장: root | 채팅방에도 표시] [메시지 ID: a] @나: 갈게. (2초 뒤 읽음)
@나: 뒷문으로 갈게. [메시지 ID: b] [묶음 답장: root]
[날짜: 2026-12-21]
@은우: 내일 봐.`);
  assert.deepEqual(parsed.issues, []);
  assert.deepEqual(parsed.sourceAnchors.slice(0, 3), [1, 2, 3].map(line => ({line, sceneId:'s1', index:0})));
  const { story, errors } = prepareStory(JSON.parse(JSON.stringify(parsed.story)));
  assert.deepEqual(errors, []);
  const b = story.scenes.s1.blocks[0];
  assert.deepEqual(b.notices, [{text:'저녁 모임'}, {messageId:'root'}]);
  assert.deepEqual(b.threads, [{messageId:'root', replies:[{messageId:'a',showInChat:true},{messageId:'b'}]}]);
  assert.equal(b.messages[0].time,'08:30');
  assert.equal(b.messages[1].text,'갈게.');
  assert.equal(b.messages[1].readAfter,2000);
  assert.equal(b.messages[1].withPrevious,true);
  assert.equal(b.messages[2].text,'뒷문으로 갈게.');
});

test('Kakao invalid/orphan references do not suppress unrelated messages', () => {
  const { story } = prepareStory(parseStory(`@은우: 처음 [메시지 ID: root]
@나: 내용 [메시지 ID: b] [묶음 답장: missing]
[카톡 공지 원문: missing]
@은우: 마지막`).story);
  const b = story.scenes.s1.blocks[0];
  assert.equal(b.notices, undefined);
  assert.equal(b.threads, undefined);
  assert.equal(b.messages.at(-1).text,'마지막');
});
