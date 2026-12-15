import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory } from '../js/editor/parser.js';
import { readDmSource, writeDmSource } from '../js/editor/write/dm-visual.js';
import { SCREEN_TEMPLATES } from '../js/editor/write/screen-templates.js';

const dm = (src) => Object.values(parseStory(`# 1\n${src}`).story.scenes)[0].blocks.find((b) => b.type === 'dm');

test('DM 보며 고치기: 글 → 화면 → 글이 그대로 돌아와요', () => {
  const tpl = SCREEN_TEMPLATES.find((t) => t.id === 'dm').text.join('\n');
  assert.equal(writeDmSource(readDmSource(tpl)), tpl);
  const raw = '[DM: a.b]\n  @은우:   띄어 쓴 말\n  @나: [사진]\n  하트\n  아무 줄\n  읽음';
  assert.equal(writeDmSource(readDmSource(raw)), raw);
});

test('DM 보며 고치기: 고친 값이 문법대로 글이 되고 엔진이 그대로 읽어요', () => {
  const m = readDmSource('[DM: old]\n  @은우: 안녕\n  읽음');
  m.head.account = 'new.id'; m.head.dirty = true;
  m.rows.splice(1, 0, { kind: 'msg', who: '나', text: '응', photo: false, heart: true, raw: '', heartRaw: '' });
  m.rows.splice(2, 0, { kind: 'msg', who: '은@우', text: '바다]', photo: true, heart: false, raw: '', heartRaw: '' });
  m.rows.splice(3, 0, { kind: 'msg', who: '은우', text: '  ', photo: false, heart: false, raw: '', heartRaw: '' });
  m.rows[0].who = '나';
  const out = writeDmSource(m);
  assert.equal(out, '[DM: new.id]\n  @나: 안녕\n  @나: 응\n  하트\n  @은우: [사진: 바다]\n  읽음');
  const b = dm(out);
  assert.equal(b.account, 'new.id');
  assert.equal(b.seen, true);
  assert.deepEqual(b.messages.map((x) => [x.from, x.text ?? null, x.photo ?? null, x.heart === true]),
    [['me', '안녕', null, false], ['me', '응', null, true], [b.messages[2].from, null, '바다', false]]);
  m.rows.find((r) => r.kind === 'seen').on = false;
  assert.doesNotMatch(writeDmSource(m), /읽음/);
});

test('DM 보며 고치기: DM 머리줄이 아니면 열지 않아요, 색은 토큰에서만', () => {
  assert.equal(readDmSource('[방송: a | b]'), null);
  const tokens = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');
  for (const f of ['../js/editor/write/dm-visual.js', '../css/dm-visual.css']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b|\brgba?\(/, f);
    for (const [, name] of src.matchAll(/var\((--color-[a-z0-9-]+)/g)) assert.match(tokens, new RegExp(`${name}:`), name);
  }
});
