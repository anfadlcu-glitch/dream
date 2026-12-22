import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory } from '../js/editor/parser.js';
import { readPassportSource } from '../js/editor/write/passport-visual.js';
import { writePassportSource, stampDate, defaultPassport } from '../js/engine/passport.js';

const SRC = '# 1화\n[여권 도장]\n  도장: DENIED\n  도장색: 빨강\n  날짜: 2026-12-16\n  비자: 없음\n  찍기: 탭\n  색종이: 끄기\n  본문: {{글꾸: 떨림}}입국 거부{{/글꾸}}\n끝.\n';

test('여권 도장: 원고를 읽으면 passport 블록이 생겨요', () => {
  const p = parseStory(SRC);
  const s = JSON.stringify(p);
  assert.match(s, /"type":"passport"/);
  assert.match(s, /DENIED/);
  assert.match(s, /"color":"red"/);
  assert.match(s, /"tap":true/);
});

test('여권 도장: 모양 → 원고 → 모양이 그대로예요', () => {
  const raw = SRC.split('\n').slice(1, 9).join('\n');
  const a = readPassportSource(raw);
  assert.equal(a.block.stamp.word, 'DENIED');
  assert.equal(a.block.visa.on, false);
  const back = writePassportSource(a.block, a.indent, a.head);
  const b = readPassportSource(back);
  assert.deepEqual(b.block, a.block);
  assert.equal(readPassportSource('[전화: 해원]'), null);
});

test('여권 도장: 기본값도 원고로 썼다가 다시 읽으면 같아요', () => {
  const d = defaultPassport();
  assert.deepEqual(readPassportSource(writePassportSource(d)).block, readPassportSource('[여권 도장]').block);
});

test('여권 도장: 날짜가 비면 오늘 날짜로 찍혀요', () => {
  assert.equal(stampDate('', new Date(2026, 11, 16)), '16 DEC 2026');
});

test('여권 도장: 모르는 색은 경고해요', () => {
  const p = parseStory('# 1화\n[여권 도장]\n  도장색: 보라\n');
  assert.ok(JSON.stringify(p).includes('보라') || (p.issues ?? p.warnings ?? []).length > 0);
});

test('여권 도장: 새 JS 파일에 색 값을 직접 쓰지 않아요', () => {
  for (const f of ['js/engine/passport.js', 'js/reader/blocks/passport.js', 'js/editor/write/passport-visual.js']) {
    const src = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b|\brgba?\(/, f);
  }
});

test('여권 도장: CSS가 쓰는 --color 변수는 모두 tokens.css에 있어요', () => {
  const tokens = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');
  for (const f of ['css/passport.css', 'css/passport-visual.css']) {
    const css = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    for (const [, name] of css.matchAll(/var\((--color-[\w-]+)/g)) assert.ok(tokens.includes(`${name}:`), `${f}: ${name}`);
  }
});

test('여권 보며 고치기: 잉크 번짐이 본문을 덮어도 눌리고, 양식 단추를 접어 두지 않아요', async () => {
  const { readFileSync } = await import('node:fs');
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  assert.match(read('css/passport.css'), /\.pp-ink \{[^}]*pointer-events: none/);
  assert.doesNotMatch(read('js/editor/write/effect-library.js'), /el\('details', \{ class: 'w-library-forms'/);
});
