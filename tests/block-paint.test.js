import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory, parseMessengerHeader, messengerHeader } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { PAINT_KINDS, cleanPaint, paintLine, paintProps, readPaintLine, contrast, inkOn } from '../js/engine/block-paint.js';
import { paintGroups, paintWarning } from '../js/editor/write/paint-panel.js';
import { readBoardSource, writeBoardSource } from '../js/editor/write/board-visual.js';
import { readGuildSource, writeGuildSource } from '../js/editor/write/guild-visual.js';
import { readLiveSource, writeLiveSource } from '../js/editor/write/live-visual.js';
import { readDmSource, writeDmSource } from '../js/editor/write/dm-visual.js';
import { readTwitterXSource } from '../js/editor/write/x-visual.js';

const parse = (text) => { const p = parseStory(`# 시작\n${text}`); return { block: Object.values(p.story.scenes)[0].blocks[0], issues: p.issues, story: p.story }; };
const TONE = '꾸밈: 배경색 #1b2340 | 글자색 하양 | 포인트색 노랑 | 글자 크기 110% | 모서리 50%';
const TONE_PAINT = { bg: '#1b2340', text: '#ffffff', accent: '#f5d061', size: 1.1, round: 0.5 };
const CHAT = '꾸밈: 배경색 하늘 | 내 말풍선 노랑 | 상대 말풍선 #222222 | 모서리 50%';
const CHAT_PAINT = { bg: '#7cc4f7', mine: '#f5d061', other: '#222222', round: 0.5 };
const CASES = [
  ['board', '[익명게시판: 자유]', '제목: 안녕\n  글쓴이: 댓글', TONE, TONE_PAINT],
  ['guild', '[디코: 서버 | #일반]', '하루: 안녕', TONE, TONE_PAINT],
  ['live', '[방송: 채널 | 제목]', '하루: 안녕', TONE, TONE_PAINT],
  ['twitter_x', '[X: 추천]', '[트윗 · 파랑] 하루 | @haru | 방금\n  본문: 안녕', TONE, TONE_PAINT],
  ['dm', '[DM: haru]', '@하루: 안녕', CHAT, CHAT_PAINT],
];

test('꾸밈 한 줄이 블록마다 읽히고, 저장된 이야기에도 그대로 남아요', () => {
  for (const [type, head, body, line, paint] of CASES) {
    const { block, issues, story } = parse(`${head}\n  ${line}\n  ${body}`);
    assert.equal(block.type, type);
    assert.deepEqual(issues, [], type);
    assert.deepEqual(block.paint, paint, type);
    const saved = Object.values(prepareStory(JSON.parse(JSON.stringify(story))).story.scenes)[0].blocks[0];
    assert.deepEqual(saved.paint, paint, type);
    assert.equal(paintLine(paint), line, type);
  }
});

test('꾸밈 줄은 댓글·말풍선으로 세지 않고, 없으면 예전 그대로예요', () => {
  for (const [type, head, body, line] of CASES) {
    const strip = ({ paint, ...b }) => JSON.stringify(b);
    const plain = parse(`${head}\n  ${body}`).block;
    assert.equal(plain.paint, undefined, type);
    assert.equal(strip(parse(`${head}\n  ${line}\n  ${body}`).block), strip(plain), type);
  }
});

test('보며 고치기로 열었다 저장해도 꾸밈이 남고, 지우면 줄도 사라져요', () => {
  const io = { board: [readBoardSource, writeBoardSource], guild: [readGuildSource, writeGuildSource], live: [readLiveSource, writeLiveSource], dm: [readDmSource, writeDmSource] };
  for (const [type, head, body, line, paint] of CASES) {
    const raw = `${head}\n  ${line}\n  ${body}`;
    if (type === 'twitter_x') { assert.deepEqual(readTwitterXSource(raw).paint, paint); continue; }
    const [read, write] = io[type];
    const m = read(raw);
    assert.deepEqual(m.paint, paint, type);
    assert.equal(write(m), raw, type);
    m.paint = {};
    assert.equal(write(m), `${head}\n  ${body}`, type);
  }
});

test('카톡은 머리 줄 낱말로: 방 이름·말풍선 색과 섞여도 되돌아와요', () => {
  const inside = '은우, 초록, 배경색 하늘, 내 말풍선 노랑, 상대 말풍선 #222222, 글자 크기 120%, 모서리 50%';
  const { room, look, unknown } = parseMessengerHeader(inside);
  assert.equal(room, '은우');
  assert.deepEqual(unknown, []);
  assert.deepEqual(look, { theme: 'green', paint: { ...CHAT_PAINT, size: 1.2 } });
  assert.equal(messengerHeader({ room, look }), `[카톡: ${inside}]`);
  assert.equal(parseMessengerHeader(messengerHeader({ room: '배경색 하늘' }).slice(5, -1)).room, '배경색 하늘', '방 이름이 꾸밈 낱말이어도');
  assert.equal(parseMessengerHeader('배경색 이야기방').room, '배경색 이야기방');
  const { block, issues } = parse(`[카톡: ${inside}]\n@은우: 안녕`);
  assert.deepEqual([block.look.paint.size, issues], [1.2, []]);
  assert.deepEqual(parse('[카톡: 은우, 하늘 배경]\n@은우: 안녕').block.look, { bg: 'sky' }, '예전 낱말은 그대로');
});

test('보안: 색 코드가 아닌 값·모르는 항목·범위 밖 숫자는 버리거나 잘라요', () => {
  assert.equal(cleanPaint('board', { bg: 'red;background:url(x)', accent: 'var(--x)', style: 'x', mine: '#ffffff' }), undefined);
  assert.deepEqual(cleanPaint('board', { size: 99, round: -3 }), { size: 1.5, round: 0 });
  assert.equal(cleanPaint('narration', { bg: '#ffffff' }), undefined);
  assert.equal(cleanPaint('dm', { size: 1, round: '2' }), undefined);
  assert.deepEqual(paintProps('board', { bg: 'url(x)' }), { classes: [], vars: {} });
  for (const v of Object.values(paintProps('board', TONE_PAINT).vars)) assert.match(v, /^(#[0-9a-f]{6}|\d+(\.\d+)?)$/);
  assert.equal(readPaintLine('guild', '꾸밈: 나 오늘 예뻐?'), null, "이름이 '꾸밈'인 사람의 말");
  assert.deepEqual(readPaintLine('board', '꾸밈: 배경색 하늘 | 반짝이'), { paint: { bg: '#7cc4f7' }, bad: ['반짝이'] });
  assert.match(parse('[디코: 서버 | #일반]\n  꾸밈: 배경색 하늘 | 반짝이\n  하루: 안녕').issues[0].message, /반짝이/);
});

test('글자색: 배경만 고르면 읽히는 쪽으로 맞추고, 비슷하면 알려줘요', () => {
  assert.equal(paintProps('board', { bg: '#1b2340' }).vars['--pt-text'], '#ffffff');
  assert.equal(paintProps('dm', { bg: '#fff3d6' }).vars['--pt-text'], '#000000');
  for (const hex of ['#000000', '#ffffff', '#808080', '#3e7bfa', '#f28c38']) assert.ok(contrast(inkOn(hex), hex) >= 4.5, hex);
  assert.match(paintWarning('#777777', '#808080'), /글자 색/);
  assert.match(paintWarning('#000000', '#ffffff', '#fff3d6'), /포인트/);
  assert.equal(paintWarning([24, 24, 27], [255, 255, 255], '#3e7bfa'), '');
});

test('조절판·CSS: 항목마다 이름이 있고, 색은 tokens.css에서만', () => {
  for (const type of Object.keys(PAINT_KINDS)) assert.deepEqual(paintGroups(type).flatMap((g) => g.controls.map((c) => c.key)), PAINT_KINDS[type]);
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const css = read('css/block-paint.css');
  const tokens = read('css/tokens.css') + css + read('css/fiction-forum.css');
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b|\brgba?\(/);
  for (const [, name] of css.matchAll(/var\((--color-[a-z0-9-]+)/g)) assert.ok(tokens.includes(`${name}:`), name);
  for (const [, name] of css.matchAll(/(--color-[a-z0-9-]+):/g)) assert.ok(read('css/tokens.css').includes(`${name}:`), `쓰이지 않는 이름: ${name}`);
  for (const page of ['read.html', 'write.html', 'editor.html']) assert.match(read(page), /css\/block-paint\.css/);
});
