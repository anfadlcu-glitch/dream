import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory } from '../js/editor/parser.js';
import { readKakaoSource, writeKakaoSource } from '../js/editor/write/kakao-visual.js';

const parse = (src) => parseStory(`# 1\n${src}`);
const blocks = (src) => JSON.stringify(Object.values(parse(src).story.scenes)[0].blocks);

test('카톡 보며 고치기: 글 → 화면 → 글이 그대로(또는 같은 뜻으로) 돌아와요', () => {
  const simple = '[카톡: 켄마, 초록]\n[날짜: 2026년 12월 15일]\n@켄마: 방금 껐어.\n[빠름] [망설임] @나: 수고했어(3초 뒤 읽음)';
  assert.equal(writeKakaoSource(readKakaoSource(simple)), simple);
  assert.equal(writeKakaoSource(readKakaoSource('@은우: 자?\n@나: 아니')), '@은우: 자?\n@나: 아니');
  const messy = '[카톡: 켄마]\n[느림]\n[망설임]\n@켄마: 시끄러\n[동시 발송] @켄마: 진짜로\n[다음 날] [보낸 시각: 09:10] @나: 잘 잤어?\n[마지막 읽음]';
  const out = writeKakaoSource(readKakaoSource(messy));
  assert.equal(blocks(out), blocks(messy), '뜻이 같아요');
  assert.deepEqual(parse(out).issues.map((i) => i.message), parse(messy).issues.map((i) => i.message));
  assert.match(out, /^\[마지막 읽음\]$/m, '모르는 줄은 원문 그대로');
});

test('카톡 보며 고치기: 고친 값이 문법대로 글이 되고 엔진이 그대로 읽어요', () => {
  const m = readKakaoSource('[카톡: 옛 방]\n@켄마: 안녕');
  m.head.room = '새 방'; m.head.look = { ...m.head.look, theme: 'yellow' }; m.head.dirty = true;
  m.rows.push({ kind: 'b', who: '나', text: '반가워', unread: '', speed: 'slow', typing: true, together: false, extra: [] });
  m.rows.push({ kind: 'b', who: '켄마', text: '   ', unread: '', speed: '', typing: false, together: false, extra: [] });
  m.rows.push({ kind: 'date', label: '다음 날' });
  m.rows.push({ kind: 'b', who: '이름:@해킹', text: '줄\n바꿈', unread: '', speed: 'fast', typing: false, together: false, extra: [] });
  const out = writeKakaoSource(m);
  assert.match(out, /^\[카톡: 새 방/);
  assert.match(out, /^\[느림\] \[망설임\] @나: 반가워$/m);
  assert.match(out, /^\[다음 날\]$/m);
  assert.match(out, /^\[빠름\] @이름해킹: 줄 바꿈$/m);
  assert.equal(out.split('\n').filter((l) => l.startsWith('@켄마')).length, 1, '빈 말풍선은 넣지 않아요');
  const p = parse(out);
  assert.equal(p.issues.filter((i) => i.level === 'error').length, 0);
  const b = Object.values(p.story.scenes)[0].blocks.find((x) => x.type === 'messenger');
  assert.equal(b.room, '새 방');
});

test('카톡 보며 고치기: 말풍선이 없으면 열지 않아요, 색은 토큰에서만', () => {
  assert.equal(readKakaoSource('[방송: a | b]'), null);
  const tokens = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');
  for (const f of ['../js/editor/write/kakao-visual.js', '../css/kakao-visual.css']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b|\brgba?\(/, f);
    for (const [, name] of src.matchAll(/var\((--color-[a-z0-9-]+)/g)) assert.match(tokens, new RegExp(`${name}:`), name);
  }
});

test('카톡 말풍선 초: [2.5초 뒤]가 엔진 대기 시간이 되고, 보며 고치기도 그대로 지켜요', () => {
  const raw = '[카톡: 켄마]\n@켄마: 안녕\n[2.5초 뒤] [망설임] @나: 응\n[0.5초 뒤]\n@켄마: 왜';
  const b = Object.values(parse(raw).story.scenes)[0].blocks.find((x) => x.type === 'messenger');
  assert.deepEqual(b.messages.map((x) => x.delay), [undefined, 2500, 500]);
  assert.equal(b.messages[1].hesitate, true);
  assert.match(parse('[카톡]\n[99초 뒤] @은우: 자?').issues.map((i) => i.message).join(), /0\.1초 뒤/);
  const m = readKakaoSource(raw);
  assert.deepEqual(m.rows.map((r) => r.speed), ['', 2.5, 0.5]);
  m.rows[0].speed = 1.25;
  const out = writeKakaoSource(m);
  assert.match(out, /^\[1\.3초 뒤\] @켄마: 안녕$/m);
  assert.match(out, /^\[2\.5초 뒤\] \[망설임\] @나: 응$/m);
  assert.equal(blocks(writeKakaoSource(readKakaoSource(raw))), blocks(raw));
});

test('카톡 보며 고치기: 공지와 묶음 답장 참조를 원문에 보존', () => {
  const source = '[카톡: 동네방]\n[카톡 공지: 주말 산책]\n[카톡 공지 원문: m1]\n[메시지 ID: m1] @봄: 어디로 갈까?\n[메시지 ID: m2] [묶음 답장: m1] @나: 공원!\n[메시지 ID: m3] [묶음 답장: m1 | 채팅방에도 표시] @봄: 좋아';
  const model = readKakaoSource(source);
  assert.deepEqual(model.notices, [{ text: '주말 산책' }, { messageId: 'm1' }]);
  assert.equal(model.rows[2].showInChat, true);
  assert.equal(model.rows[1].parent, 'm1');
  assert.equal(writeKakaoSource(model), source);
});

test('카톡 보며 고치기: 처음부터·말풍선 기준 예약·원문 공지 구분', () => {
  const source = '[카톡: 연습방]\n[카톡 공지: 처음 공지]\n[카톡 공지 예약: m1 | 나중 | 공지]\n[카톡 공지 원문: m1]\n[메시지 ID: m1] @은우: 오늘 봐.';
  const model = readKakaoSource(source);
  assert.deepEqual(model.notices, [
    { text: '처음 공지' }, { messageId: 'm1', text: '나중 | 공지' }, { messageId: 'm1' },
  ]);
  assert.equal(writeKakaoSource(model), source);
});

test('카톡 보며 고치기: 제목 없는 채팅에도 예약 공지를 붙여 저장할 수 있어요', () => {
  const noHeader = readKakaoSource('@은우: 자?\n@나: 아직.');
  noHeader.rows[1].id = 'm1';
  noHeader.notices.push({messageId:'m1',text:'확인했어'});
  const source = writeKakaoSource(noHeader);
  assert.ok(source.startsWith('[카톡]\n[카톡 공지 예약: m1 | 확인했어]\n'));
  const again = readKakaoSource(source);
  assert.deepEqual(again.notices,[{messageId:'m1',text:'확인했어'}]);
});

test('카톡 입력 중 표시 시간은 대기·망설임·읽음과 별도로 왕복해요', () => {
  const source = '[카톡: 봄]\n[2.5초 뒤] [입력 중 1.2초] @나: 잠깐만(3초 뒤 읽음)\n[망설임] [입력 중 2초] @봄: 응';
  const model = readKakaoSource(source);
  assert.equal(model.rows[0].typing, false);
  assert.equal(model.rows[0].typingDuration, 1200);
  assert.equal(model.rows[1].typing, true);
  assert.equal(writeKakaoSource(model), source);
});

test('카톡 보며 고치기: 읽음 처리는 위치와 기존 표기를 유지하는 전용 줄이에요', () => {
  const src = '[카톡: 방]\n@나: 먼저 보냄\n[읽음 처리]\n@나: 나중에 보냄\n[마지막 읽음]';
  const m = readKakaoSource(src);
  assert.deepEqual(m.rows.filter((r) => r.kind === 'read').map((r) => r.marker), ['[읽음 처리]', '[마지막 읽음]']);
  assert.equal(writeKakaoSource(m), src);
  const [first] = m.rows.splice(1, 1);
  m.rows.push(first);
  assert.equal(writeKakaoSource(m), '[카톡: 방]\n@나: 먼저 보냄\n@나: 나중에 보냄\n[마지막 읽음]\n[읽음 처리]');
});
