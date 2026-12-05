// 메신저 방마다 꾸미기: [카톡: 은우, 초록, 손글씨] · (3초 뒤 읽음)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory, parseMessengerHeader, messengerHeader } from '../js/editor/parser.js';
import { prepareStory as normalizeStory } from '../js/engine/story.js';
import { lookClasses } from '../js/reader/blocks/messenger.js';

const rooms = (text) => Object.values(parseStory(text).story.scenes).flatMap((s) => s.blocks).filter((b) => b.type === 'messenger');

test('[카톡: …] 낱말로 방 이름·테마·글꼴·배경·표시를 고른다', () => {
  const [room] = rooms('[카톡: 은우, 초록, 손글씨, 하늘 배경, 큰 글씨, 1 숨김, 시간 보임, 프로필 숨김]\n@은우: 안녕');
  assert.equal(room.room, '은우');
  assert.deepEqual(room.look, { theme: 'green', font: 'hand', bg: 'sky', size: 'l', read: false, time: true, avatar: false });
});

test('[카톡]만 쓰면 기본 모양, 새 [카톡]은 새 방을 연다', () => {
  const list = rooms('[카톡]\n@은우: 하나\n[메신저: 단톡방, 보라]\n@나: 둘');
  assert.equal(list.length, 2);
  assert.deepEqual(list[0].look ?? {}, {});
  assert.equal(list[1].room, '단톡방');
  assert.equal(list[1].look.theme, 'purple');
});

test('(3초 뒤 읽음): 내 말풍선에만, 글에서는 지워진다', () => {
  const { story, issues } = parseStory('[카톡]\n@나: 자?(3초뒤 읽음)\n@은우: 응 (2초 뒤 읽음)');
  const msgs = Object.values(story.scenes).flatMap((s) => s.blocks).find((b) => b.type === 'messenger').messages;
  assert.equal(msgs[0].text, '자?');
  assert.equal(msgs[0].readAfter, 3000);
  assert.equal(msgs[1].text, '응');
  assert.equal(msgs[1].readAfter, undefined);
  assert.ok(issues.some((i) => /읽음/.test(i.message)), '상대 말풍선엔 안내');
});

test('설정 ↔ 글 줄: 왕복해도 같다', () => {
  const look = { theme: 'pink', font: 'round', bg: 'white', size: 's', read: false, time: true, avatar: false };
  const line = messengerHeader({ room: '은우', look });
  const back = parseMessengerHeader(line.slice('[카톡: '.length, -1));
  assert.equal(back.room, '은우');
  assert.deepEqual(back.look, look);
  assert.equal(messengerHeader({}), '[카톡]');
  // 방 이름이 설정 낱말과 같으면 '방:'을 붙여 헷갈리지 않게
  assert.equal(parseMessengerHeader(messengerHeader({ room: '초록' }).slice(5, -1)).room, '초록');
});

test('저장된 작품의 모양 값은 정해진 것만 남는다 (임의 CSS 불가)', () => {
  const { story } = normalizeStory({ schemaVersion: 9, meta: { title: 't' }, start: 's', scenes: { s: { blocks: [{ type: 'messenger', look: { theme: 'red;}body{', font: 'hand', bg: 'url(x)', read: false, extra: 1 },
    messages: [{ from: 'me', text: 'a', readAfter: 99999999 }, { from: '은우', text: 'b', readAfter: 1000 }] }] } } });
  const b = story.scenes.s.blocks[0];
  assert.deepEqual(b.look, { font: 'hand', read: false });
  assert.equal(b.messages[0].readAfter, 600000);
  assert.equal(b.messages[1].readAfter, undefined);
});

test('lookClasses: 정해진 이름만 클래스로', () => {
  assert.equal(lookClasses({ theme: 'green', font: 'hand', bg: 'dark', size: 'l', avatar: false }), 'mt-green mf-hand mb-dark ms-l no-avatar');
  assert.equal(lookClasses({ theme: 'x" onclick', font: 'hand' }), 'mf-hand');
  assert.equal(lookClasses(undefined), '');
});
