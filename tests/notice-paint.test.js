import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { cleanPaint, paintKind, paintLine, paintProps } from '../js/engine/block-paint.js';
import { paintGroups, readRgb } from '../js/editor/write/paint-panel.js';
import { boardUnits } from '../js/editor/write/block-board.js';
import { visualBlockTitle } from '../js/editor/write/visual-blocks.js';
import { readSystemSource, writeSystemSource } from '../js/editor/write/system-visual.js';
import { readQuestSource, writeQuestSource } from '../js/editor/write/quest-visual.js';
import { readDisasterSource, readCutSource } from '../js/editor/write/cinema-visual.js';
import { writeDisasterSource } from '../js/engine/disaster-alert.js';

const parse = (text) => { const p = parseStory(`# 시작\n${text}`); return { block: Object.values(p.story.scenes)[0].blocks[0], blocks: Object.values(p.story.scenes)[0].blocks, issues: p.issues, story: p.story, parsed: p }; };
const PANEL = '꾸밈: 배경색 #1b2340 | 글자색 하양 | 포인트색 노랑 | 글자 크기 110% | 투명도 30% | 둥근 모서리 16 | 빛 번짐 150%';
const PANEL_PAINT = { bg: '#1b2340', text: '#ffffff', accent: '#f5d061', size: 1.1, alpha: 0.3, corner: 16, glow: 1.5 };
const CASES = [
  ['system', '[시스템: 안내] 문이 열렸어요.', '', PANEL, PANEL_PAINT],
  ['system', '[시스템]', '문이 열렸어요.\n두 번째 줄', PANEL, PANEL_PAINT],
  ['system', '[경고] 물러나세요.', '? 확인\n  알겠다고 했다.', PANEL, PANEL_PAINT],
  ['quest', '[공지: 퀘스트] 물 주기 | 화분 셋', '', PANEL, PANEL_PAINT],
  ['quest', '[공지: 퀘스트 · 홀로그램] 물 주기 | 화분 셋', '  목표: 화분 (0/3)\n? 수락한다', PANEL, PANEL_PAINT],
  ['disaster', '[공지: 재난] 시청 | 비가 와요.', '', '꾸밈: 배경색 하늘 | 글자 크기 120%', { bg: '#7cc4f7', size: 1.2 }],
  ['disaster', '[공지: 재난 · 경보] 시청 | 비가 와요.', '  종류: 위급재난문자', '꾸밈: 포인트색 보라 | 번쩍임 50% | 시간 3.6초', { accent: 'ANY', flash: 0.5, ms: 3600 }],
  ['cut', '[전환: 타이틀] 사흘 뒤 | 3장', '', '꾸밈: 배경색 하양 | 시간 4.0초', { bg: '#ffffff', ms: 4000 }],
];
const join = (...rows) => rows.filter(Boolean).join('\n');

test('알림창·장면의 꾸밈 한 줄이 읽히고 저장돼요. 다른 내용은 그대로예요', () => {
  for (const [kind, head, body, line, paint] of CASES) {
    const { block, blocks, issues, story } = parse(join(head, `  ${line}`, body));
    const plain = parse(join(head, body));
    assert.equal(paintKind(block), kind, head);
    assert.deepEqual(issues, plain.issues, head);
    const want = kind === 'disaster' && paint.accent ? { ...paint, accent: block.paint.accent } : paint;
    assert.deepEqual(block.paint, want, head);
    assert.equal(blocks.length, plain.blocks.length, head);
    const { paint: _, ...rest } = block;
    assert.equal(JSON.stringify(rest), JSON.stringify(plain.block), head);
    const saved = Object.values(prepareStory(JSON.parse(JSON.stringify(story))).story.scenes)[0].blocks[0];
    assert.deepEqual(saved.paint, want, head);
  }
});

test('꾸밈 줄은 같은 블록으로 묶여서 보며 고치기로 열려요', () => {
  for (const [, head, body, line] of CASES) {
    const text = join(head, `  ${line}`, body);
    const unit = boardUnits(parseStory(text), text)[0];
    assert.ok(unit.raw.includes(line), head);
    assert.ok(visualBlockTitle(unit), head);
  }
});

test('보며 고치기로 고쳐 써도 꾸밈이 남고, 지우면 줄도 사라져요', () => {
  for (const [kind, head, body, line] of CASES) {
    const raw = join(head, `  ${line}`, body);
    if (kind === 'system') { const m = readSystemSource(raw); assert.equal(writeSystemSource(m), raw); m.paint = {}; assert.equal(writeSystemSource(m), join(head, body)); }
    if (kind === 'quest') { const m = readQuestSource(raw); assert.equal(writeQuestSource(m), raw); m.paint = {}; assert.equal(writeQuestSource(m), join(head, body)); }
    if (kind === 'disaster') { const m = readDisasterSource(raw); assert.equal(writeDisasterSource({ ...m, deco: paintLine(m.paint) }), raw); assert.equal(writeDisasterSource(m), join(head, body)); }
    if (kind === 'cut') assert.ok(paintLine(readCutSource(raw).paint).includes('시간 4.0초'));
  }
});

test('버튼 반응 글과 지문의 "꾸밈:"은 건드리지 않아요', () => {
  const text = '[시스템] 안내\n? 확인\n  꾸밈: 배경색 하늘 이라고 적혀 있었다.\n  꾸밈: 배경색 하늘';
  const { block, blocks } = parse(text);
  assert.equal(block.paint, undefined);
  assert.equal(blocks.length > 1, true);
  assert.equal(writeSystemSource(readSystemSource(text)), text);
  assert.equal(parse('그냥 지문\n  꾸밈: 배경색 하늘').block.paint, undefined);
  assert.equal(parse('[시스템] 안내\n\n  꾸밈: 배경색 하늘').block.paint, undefined);
});

test('이상한 값은 버리고 숫자는 정해진 범위 안으로', () => {
  assert.deepEqual(cleanPaint('system', { bg: 'red;x', alpha: 9, corner: 999, glow: -3, flash: 1, ms: 5000 }), { alpha: 0.7, corner: 32, glow: 0 });
  assert.deepEqual(cleanPaint('disaster', { ms: 1e9, flash: NaN, corner: 3 }), { ms: 9600 });
  assert.equal(cleanPaint('', { bg: '#ffffff' }), undefined);
  const story = parse('[전환: 문틈]').story;
  Object.values(story.scenes)[0].blocks[0].paint = { bg: '#ffffff' };
  assert.equal(Object.values(prepareStory(story).story.scenes)[0].blocks[0].paint, undefined);
});

test('화면에 넘기는 값: 번쩍임 횟수와 타이틀 빠르기, 막대 범위', () => {
  assert.equal(paintProps('disaster', { ms: 3600 }).vars['--pt-time'], '3');
  assert.equal(paintProps('cut', { ms: 5800 }).vars['--pt-time'], '2.000');
  assert.equal(paintProps('system', { alpha: 0.3 }).vars['--pt-solid'], '70%');
  const keys = (type, look) => paintGroups(type, look).flatMap((g) => g.controls.map((c) => c.key));
  assert.deepEqual(keys('system'), ['bg', 'text', 'accent', 'size', 'corner', 'alpha', 'glow']);
  assert.ok(!keys('quest', 'comic').includes('glow'));
  assert.ok(!keys('disaster', 'basic').includes('flash'));
  assert.deepEqual(keys('cut'), ['bg', 'text', 'accent', 'size', 'ms']);
  assert.deepEqual(readRgb('color(srgb 1 0 0.5 / 0.5)'), [255, 0, 127.5, 0.5]);
  assert.deepEqual(readRgb('rgba(1, 2, 3, 0.5)'), [1, 2, 3, 0.5]);
});
