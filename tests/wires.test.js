import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { newGame, step, choose } from '../js/engine/player.js';
import { WIRE_DEFAULTS, autoClues, checkClues, cleanSeats, normalizeWires, randomSeats, readSeats, writeSeats } from '../js/engine/wires.js';
import { readWireSource, writeWireSource } from '../js/editor/write/wire-visual.js';
import { visualBlockTitle, openVisualAfterInsert } from '../js/editor/write/visual-blocks.js';
import { boardUnits } from '../js/editor/write/block-board.js';
import { TOOL_GROUPS } from '../js/editor/write/groups.js';
import { withPreviewCopy } from '../js/editor/write/preview-copy.js';

const errors = (p) => p.issues.filter((x) => x.severity === 'error');
const RAW = `[전선 끼우기: 우주선 | 어려움] 선이 떠다녔다.
  이름: 보조 전원 07
  자리: 네모 | 비움 | 십자 | 세모 | 동그라미 | 마름모
  쪽지: 세모는 짝수 번호
  쪽지: 할머니는 늘 동그라미를 마름모 위에 두셨다
  빠진 전선: 4개
  기회: 5번
  시간: 90초
  성공: 불이 켜졌다.
  성공이동: #다음
  실패: 퓨즈가 탔다.
  실패기억: 기분 -1`;

test('저절로 만든 쪽지는 늘 정답 하나로만 풀린다', () => {
  for (let n = 0; n < 150; n++) {
    const seats = randomSeats(), clues = autoClues(seats);
    assert.deepEqual(checkClues(clues, seats), { wrong: [], free: [], ways: 1 }, `${seats} ${clues}`);
    assert.ok(clues.length >= 1 && clues.length <= 5);
  }
});

test('작가 단서 살펴보기: 어긋난 줄, 자유로운 글, 여러 답', () => {
  const seats = readSeats('네모 | 비움 | 십자 | 세모 | 동그라미 | 마름모');
  assert.deepEqual(checkClues(['세모는 홀수 번호', '네모는 1번이다.', '달이 뜨는 쪽'], seats), { wrong: [0], free: [2], ways: null });
  assert.deepEqual(checkClues(['세모는 네모보다 아래쪽이에요'], seats).ways, 60);
  assert.deepEqual(checkClues(['십자와 세모는 번호가 이어져요', '세모와 네모의 번호를 더하면 5'], seats).wrong, []);
  assert.deepEqual(checkClues(['세모는 3번이 아니다'], seats).free, [0]);
});

test('자리와 숫자는 안전한 값만', () => {
  assert.equal(readSeats('네모 | 네모 | 십자 | 세모 | 동그라미 | 마름모'), null);
  assert.equal(readSeats('네모 | 없음 | 십자 | 세모 | 동그라미 | 마름모'), null);
  assert.equal(writeSeats(readSeats('네모|x|십자|세모|동그라미|마름모')), '네모 | 비움 | 십자 | 세모 | 동그라미 | 마름모');
  assert.equal(cleanSeats([0, 1, 2, 3, 4, '-1']), null);
  const b = normalizeWires({ look: '__proto__', level: 'x', title: 3, seats: [1], clues: ['a'], missing: 99, tries: -4, seconds: 'z' });
  assert.deepEqual(b, { look: 'box', level: 'easy', title: '', missing: 5, tries: 0, seconds: 0 });
});

test('원고를 읽어 블록이 되고, 성공과 실패가 따로 이어진다', () => {
  const parsed = parseStory(`[기억: 기분 = 0]\n${RAW}\n\n# 다음\n끝.\n[엔딩: 끝]`);
  assert.deepEqual(errors(parsed), []);
  const { story } = prepareStory(parsed.story), start = step(story, step(story, newGame(story)).game), b = start.block;
  assert.deepEqual([b.type, b.look, b.level, b.title, b.missing, b.tries, b.seconds, b.clues.length], ['wires', 'ship', 'hard', '보조 전원 07', 4, 5, 90, 2]);
  assert.equal(choose(story, start.game, start.index, 0).game.sceneId, 's2');
  const lost = choose(story, start.game, start.index, 1).game;
  assert.equal(lost.vars.기분, -1);
  assert.notEqual(lost.sceneId, 's2');
});

test('잘못 쓴 줄은 알려 준다', () => {
  assert.ok(errors(parseStory('[전선 끼우기: 냉장고]')).length);
  assert.ok(errors(parseStory('[전선 끼우기: 쉬움]\n  빠진 전선: 9')).length);
  assert.ok(errors(parseStory('[전선 끼우기: 어려움]\n  쪽지: 세모는 1번')).length);
  const p = parseStory('[전선 끼우기: 어려움]\n  자리: 네모 | 비움 | 십자 | 세모 | 동그라미 | 마름모\n  쪽지: 세모는 1번');
  assert.deepEqual(errors(p), []);
  assert.ok(p.issues.some((x) => x.line === 3 && /어긋나요/.test(x.message)));
  assert.equal(Object.values(parseStory('[전선 끼우기: 보통]\n  기회: 제한 없음').story.scenes)[0].blocks[0].tries, 0);
});

test('보며 고치기: 그대로면 같은 글, 고치면 고친 줄만', () => {
  const m = readWireSource(RAW);
  assert.equal(writeWireSource(m), RAW);
  m.clues[1] = '동그라미는 5번'; m.missing = 5; m.tries = 0; m.seconds = 60; m.fail.goto = '정전';
  assert.equal(writeWireSource(m), RAW.replace('할머니는 늘 동그라미를 마름모 위에 두셨다', '동그라미는 5번').replace('  빠진 전선: 4개\n', '').replace('5번\n  시간: 90초', '제한 없음').replace('퓨즈가 탔다.', '퓨즈가 탔다.\n  실패이동: #정전').replace('기회: 제한 없음', '기회: 제한 없음'));
  m.level = 'easy';
  assert.doesNotMatch(writeWireSource(m), /쪽지:/);
  assert.equal(readWireSource('[이어그리기: 창문]'), null);
});

test('블록 고르기: 세 난이도가 바로 읽히고, 어려움은 답이 하나인 쪽지로 들어간다', () => {
  const item = TOOL_GROUPS.flatMap((g) => g.items).find((x) => x.id === 'wires');
  assert.deepEqual(item.forms.map((f) => f.label), ['쉬움', '보통', '어려움']);
  for (const f of [...item.forms, ...withPreviewCopy({ ...item, id: 'device:wires' }).forms]) {
    const text = f.lines.join('\n'), parsed = parseStory(text), [unit] = boardUnits(parsed, text);
    assert.deepEqual(parsed.issues, []);
    assert.equal(visualBlockTitle(unit), '전선 끼우기 보며 고치기');
    assert.equal(unit.block.missing, WIRE_DEFAULTS[unit.block.level].missing);
    if (unit.block.clues) assert.deepEqual(checkClues(unit.block.clues, unit.block.seats), { wrong: [], free: [], ways: 1 });
  }
  assert.equal(openVisualAfterInsert({ id: 'device:wires' }, 'form', false), true);
});

test('새 파일에는 색을 직접 쓰지 않고, 쓰는 색은 모두 tokens.css에 있다', () => {
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const tokens = read('css/tokens.css');
  for (const f of ['css/wires.css', 'js/engine/wires.js', 'js/reader/wire-board.js', 'js/reader/blocks/wires.js', 'js/editor/write/wire-pad.js', 'js/editor/write/wire-visual.js']) {
    const text = read(f);
    assert.doesNotMatch(text, /#[0-9a-fA-F]{3,8}\b|\brgba?\(\d|innerHTML/, f);
    for (const [, name] of text.matchAll(/var\((--color-[\w-]+)/g)) assert.ok(tokens.includes(`${name}:`), `${f} ${name}`);
  }
});
