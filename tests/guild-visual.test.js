import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory } from '../js/editor/parser.js';
import { readGuildSource, writeGuildSource } from '../js/editor/write/guild-visual.js';
import { SCREEN_TEMPLATES } from '../js/editor/write/screen-templates.js';

const guild = (src) => Object.values(parseStory(`# 1\n${src}`).story.scenes)[0].blocks.find((b) => b.type === 'guild');

test('서버 채팅 보며 고치기: 글 → 화면 → 글이 그대로 돌아와요', () => {
  const tpl = SCREEN_TEMPLATES.find((t) => t.id === 'guild').text.join('\n');
  assert.equal(writeGuildSource(readGuildSource(tpl)), tpl);
  const raw = '[디스코드: 서버 | #일반]\n  @반응: 이 닉은 반응\n  반응:좋아\n  아무 말 없는 줄\n  채팅 입력: 끄기';
  assert.equal(writeGuildSource(readGuildSource(raw)), raw);
});

test('서버 채팅 보며 고치기: 고친 값이 문법대로 글이 되고 엔진이 그대로 읽어요', () => {
  const m = readGuildSource('[디코: 길드 | #잡담]\n  냥: 자?\n  멍: 아니');
  m.head.channel = '#공지'; m.head.server = '새 길드'; m.head.dirty = true;
  m.rows[1].reactions.push({ label: 'ㅋㅋ', count: 4, raw: '' });
  m.rows.push({ kind: 'divider', value: '새 메시지' });
  m.rows.push({ kind: 'msg', who: '냥', to: '멍', text: '문 두드려', at: false, reactions: [], raw: '' });
  m.rows.push({ kind: 'msg', who: '시간', to: '', text: '닉이 낱말', at: false, reactions: [], raw: '' });
  m.rows.push({ kind: 'msg', who: '멍', to: '', text: '  ', at: false, reactions: [], raw: '' });
  m.rows.push({ kind: 'input', on: true, raw: '' });
  const out = writeGuildSource(m);
  assert.match(out, /^\[디코: 새 길드 \| #공지\]/);
  assert.match(out, /^ {2}@시간: 닉이 낱말$/m);
  assert.equal(out.split('\n').filter((l) => l.startsWith('  멍')).length, 1, '빈 말은 넣지 않아요');
  const b = guild(out);
  assert.equal(b.channel, '공지');
  assert.equal(b.input, true);
  assert.deepEqual(b.items[1].reactions, [{ label: 'ㅋㅋ', count: 4 }]);
  assert.deepEqual(b.items[3].reply, { from: '멍', text: '아니' });
  assert.equal(b.items[4].from, '시간');
});

test('서버 채팅 보며 고치기: 디코 머리줄이 아니면 열지 않아요, 색은 토큰에서만', () => {
  assert.equal(readGuildSource('[방송: a | b]'), null);
  const tokens = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');
  for (const f of ['../js/editor/write/guild-visual.js', '../css/guild-visual.css']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b|\brgba?\(/, f);
    for (const [, name] of src.matchAll(/var\((--color-[a-z0-9-]+)/g)) assert.match(tokens, new RegExp(`${name}:`), name);
  }
});
