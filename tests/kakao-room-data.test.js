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

test('Kakao scheduled notice keeps its custom copy and stays bound to the chosen message', () => {
  const source = '[카톡: 단톡]\n[카톡 공지: 시작 안내]\n[카톡 공지 예약: second | 낚싯대 | 준비물]\n[카톡 공지 예약: missing | 공개하면 안 됨]\n@준: 먼저 왔어.\n[메시지 ID: second] @나: 짐 챙겼어.\n[카톡 공지 원문: second]';
  const parsed = parseStory(source);
  assert.deepEqual(parsed.issues, []);
  const { story } = prepareStory(JSON.parse(JSON.stringify(parsed.story)));
  assert.deepEqual(story.scenes.s1.blocks[0].notices, [
    { text: '시작 안내' }, { messageId: 'second', text: '낚싯대 | 준비물' }, { messageId: 'second' },
  ]);
});

test('Kakao per-message receipt mode stays separate from bubble text and JSON round-trip', async () => {
  const { readKakaoSource, writeKakaoSource } = await import('../js/editor/write/kakao-visual.js');
  const { messengerReceipt } = await import('../js/reader/blocks/messenger.js');
  const txt = '[카톡: 대화]\n@나: 숨긴 숫자(1 숨김)\n@친구: 남길 숫자(1 유지)\n@나: 기다렸다 읽기(7초 뒤 읽음)';
  const roundtrip = writeKakaoSource(readKakaoSource(txt));
  const parsed = await import('../js/editor/parser.js').then(m => m.parseStory(roundtrip));
  const block = Object.values(parsed.story.scenes)[0].blocks.find(b => b.type === 'messenger');
  assert.deepEqual(block.messages.map(m => m.text), ['숨긴 숫자', '남길 숫자','기다렸다 읽기']);
  assert.equal(block.messages[0].hideUnread, true);
  assert.equal(block.messages[1].keepUnread, true);
  assert.equal(block.messages[2].readAfter, 7000);
  assert.equal(messengerReceipt(block.messages[0]).visible, false);
  assert.equal(messengerReceipt(block.messages[1]).visible, true);
  assert.equal(messengerReceipt(block.messages[2]).readAfter, 7000);
});

test('Kakao per-message typing duration keeps separate timing, clamps, and preserves legacy hesitation', () => {
  const parsed = parseStory(`[카톡: 방]
[보낸 시각: 12:00] [2.5초 뒤] [입력 중 0.05초] @나: 잠깐만(3초 뒤 읽음)
[망설임] [입력 중 8.99초] @봄: 응
[동시 발송] [입력 중 1.2초] @봄: 빨리
@봄: 기본값`);
  assert.deepEqual(parsed.issues, []);
  const messages = prepareStory(JSON.parse(JSON.stringify(parsed.story))).story.scenes.s1.blocks[0].messages;
  assert.deepEqual(messages.map(m => [m.typingDuration, m.hesitate]), [[100, undefined], [8000, true], [1200, undefined], [undefined, undefined]]);
  assert.equal(messages[0].time, '12:00');
  assert.equal(messages[0].delay, 2500);
  assert.equal(messages[0].readAfter, 3000);
  assert.equal(messages[2].withPrevious, true);
});

test('A Kakao read event works without a reply and keeps the same room', () => {
  const parsed = parseStory('[카톡: 조용한 방]\n@나: 자?\n@나: 얘기 좀 하자\n[읽음 처리]');
  assert.deepEqual(parsed.issues, []);
  const blocks = Object.values(parsed.story.scenes)[0].blocks.filter(b => b.type === 'messenger');
  assert.equal(blocks.length, 1);
  assert.deepEqual(blocks[0].messages.at(-1), { readAll: true });
  const restored = prepareStory(JSON.parse(JSON.stringify(parsed.story)));
  assert.deepEqual(Object.values(restored.story.scenes)[0].blocks.find(b => b.type === 'messenger').messages.at(-1), { readAll: true });
  const incoming = parseStory('[카톡]\n@친구: 혼잣말(1 유지)\n[읽음 처리]\n@친구: 다시 보냄');
  assert.deepEqual(incoming.issues, []);
  assert.equal(Object.values(incoming.story.scenes)[0].blocks.find(b => b.type === 'messenger').messages[1].readAll, true);
});
