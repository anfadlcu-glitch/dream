import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory } from '../js/editor/parser.js';
import { boardUnits } from '../js/editor/write/block-board.js';
import { readCallSource, writeCallSource } from '../js/editor/write/call-visual.js';
import { normalizeDiscordVoice } from '../js/engine/discord-voice.js';

const SRC = '# 1화\n밤.\n[전화: 해원]\n번호: 010-1234-5678\n기억: 호감 +1\n@해원: {{글꾸: 떨림}}여보세요{{/글꾸}}?\n@나: 응.\n(숨소리)\n[잡음]\n[정적: 3초]\n[전화종료]\n끝.\n';

test('통화 보며 고치기: [전화] 머리 줄과 아래 대사가 한 카드로 묶이고, 고칠 수 있어요', () => {
  const p = parseStory(SRC);
  const units = boardUnits(p, SRC);
  const call = units.find((u) => u.type === 'call');
  assert.equal(call.raw, '[전화: 해원]\n번호: 010-1234-5678\n기억: 호감 +1\n@해원: {{글꾸: 떨림}}여보세요{{/글꾸}}?\n@나: 응.\n(숨소리)\n[잡음]\n[정적: 3초]');
  assert.equal(call.visual, true);
  assert.equal(call.blocked, true); // 순서 바꾸기·지우기는 여전히 막혀요 (받기/거절 흐름)
  assert.ok(units.some((u) => u.type === 'callend'));
  // 조건 안의 전화는 보며 고치기 대상이 아니에요
  const cond = '# 1화\n[조건: 호감 >= 1]\n[전화: 해원]\n@해원: 안녕\n[전화종료]\n';
  assert.notEqual(boardUnits(parseStory(cond), cond).find((u) => u.type === 'call').visual, true);
});

test('통화 보며 고치기: 원고 ↔ 모양, 모르는 설정 줄은 그대로', () => {
  const raw = '[전화: 해원]\n번호: 010-1234-5678\n기억: 호감 +1\n@해원: {{글꾸: 떨림}}여보세요{{/글꾸}}?\n@나: 응.\n(숨소리)\n[잡음]\n[정적: 3초]';
  const m = readCallSource(raw);
  assert.equal(m.name, '해원');
  assert.equal(m.number, '010-1234-5678');
  assert.deepEqual(m.keep, ['기억: 호감 +1']);
  assert.deepEqual(m.items.map((i) => i.kind), ['say', 'say', 'note', 'fx', 'pause']);
  assert.equal(writeCallSource(m), raw);
  m.outgoing = true;
  m.items.push({ kind: 'say', who: '나', text: '{{글꾸: 타자}}끊어{{/글꾸}}' });
  const out = writeCallSource(m);
  assert.match(out, /^\[전화: 해원, 발신\]/);
  assert.match(out, /@나: \{\{글꾸: 타자\}\}끊어\{\{\/글꾸\}\}$/);
  assert.deepEqual(parseStory(`# 1화\n${out}\n[전화종료]\n`).issues.filter((i) => i.severity === 'error'), []);
  // 거절 불가 토글
  const n = readCallSource('[전화: 해원]\n거절: 불가\n@해원: 응');
  assert.equal(n.noDecline, true);
  assert.equal(writeCallSource(n), '[전화: 해원]\n거절: 불가\n@해원: 응');
  assert.equal(readCallSource('지문'), null);
});

test('디코 통화: 대사 꾸미기 태그는 잘리지 않고 남아요', () => {
  const long = `{{글꾸: 떨림}}${'가'.repeat(590)}{{/글꾸}}`;
  const b = normalizeDiscordVoice({ members: [{ id: 'a', name: 'A' }], lines: [{ id: 'l', memberId: 'a', text: long }] });
  assert.equal(b.lines[0].text, long);
});

test('통화 편집기 파일: 색 글자(#hex) 없이 tokens만, 인라인 style 속성 없음', () => {
  for (const f of ['css/call-visual.css', 'js/editor/write/call-visual.js', 'js/editor/write/style-bubble.js', 'js/reader/styled-text.js']) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), /#[0-9a-fA-F]{3,8}\b|\brgba?\(/, f);
  }
  const tokens = readFileSync('css/tokens.css', 'utf8');
  for (const v of readFileSync('css/call-visual.css', 'utf8').match(/var\(--color-[a-z0-9-]+/g)) assert.ok(tokens.includes(v.slice(4) + ':'), v);
  assert.doesNotMatch(readFileSync('js/editor/views/discord-voice.js', 'utf8'), /style="/);
});

test('통화 화면 밝기: 화면: 밝게 → 밝은 통화 화면 (이어지는 대사도), 토글로 넣고 빼요', () => {
  const src = '# 1화\n[전화: 해원]\n화면: 밝게\n@해원: 안녕\n? 누구야\n  @해원: 나야\n@해원: 끊을게\n[전화종료]\n';
  const r = parseStory(src);
  assert.deepEqual(r.issues.filter((i) => i.severity === 'error'), []);
  const calls = Object.values(r.story.scenes)[0].blocks.filter((b) => b.type === 'call');
  assert.ok(calls.length >= 2);
  assert.ok(calls.every((b) => b.theme === 'light'));
  assert.match(parseStory('# 1화\n[전화: 해원]\n화면: 보라\n@해원: 안녕\n[전화종료]\n').issues.map((i) => i.message).join(), /밝게 또는 어둡게/);
  const m = readCallSource('[전화: 해원]\n번호: 010\n@해원: 안녕');
  assert.equal(m.light, false);
  m.light = true;
  assert.equal(writeCallSource(m), '[전화: 해원]\n번호: 010\n화면: 밝게\n@해원: 안녕');
  assert.equal(readCallSource(writeCallSource(m)).light, true);
});
