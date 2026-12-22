import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { newGame, step, choose } from '../js/engine/player.js';
import { INK_LIMITS, cleanStrokes, inkCurve, inkTrace, readStrokes, thinPoints, writeStroke } from '../js/engine/ink.js';
import { readInkSource, writeInkSource } from '../js/editor/write/ink-visual.js';
import { visualBlockTitle, openVisualAfterInsert } from '../js/editor/write/visual-blocks.js';
import { boardUnits } from '../js/editor/write/block-board.js';
import { TOOL_GROUPS } from '../js/editor/write/groups.js';

const line = { w: 17, p: [[10, 20], [40, 60], [100, 200.3333], [358, 400]] };

test('선은 짧은 글자로 저장되고 그대로 되살아난다', () => {
  const code = writeStroke(line);
  assert.match(code, /^17-[0-9a-z]{16}$/);
  const { strokes, bad } = readStrokes(code);
  assert.deepEqual(bad, []);
  assert.equal(strokes[0].w, 17);
  strokes[0].p.forEach((q, i) => q.forEach((n, k) => assert.ok(Math.abs(n - line.p[i][k]) < 0.2)));
  assert.equal(writeStroke(strokes[0]), code);
});

test('이상한 선 글자와 범위 밖 숫자는 화면까지 가지 못한다', () => {
  const { strokes, bad } = readStrokes('17-0a1 <script> 99-zzzzzzzz');
  assert.equal(bad.length, 2);
  assert.deepEqual(strokes, [{ w: INK_LIMITS.width[1], p: [[358, 400], [358, 400]] }]);
  assert.deepEqual(cleanStrokes([{ w: 'x', p: [[NaN, 1], ['a', 2]] }, null, 3]), []);
  const many = cleanStrokes(Array.from({ length: 300 }, () => ({ w: 12, p: Array.from({ length: 900 }, () => [1, 1]) })));
  assert.ok(many.length <= INK_LIMITS.strokes);
  assert.ok(many.reduce((n, s) => n + s.p.length, 0) <= INK_LIMITS.total);
});

test('점을 덜어 내도 모서리와 모양이 남는다', () => {
  const p = [];
  for (let i = 0; i <= 50; i++) p.push([50 + i * 3, 100]);
  for (let i = 1; i <= 50; i++) p.push([200, 100 + i * 3]);
  const thin = thinPoints(p);
  assert.ok(thin.length < p.length / 2);
  assert.ok(thin.some(([x, y]) => x === 200 && y === 100));
  for (const [x, y] of p) assert.ok(inkCurve(thin).some((q) => Math.hypot(q[0] - x, q[1] - y) < 4.5));
});

test('점선은 거의 다 따라 그려야 완성되고, 한자리만 문지르면 안 된다', () => {
  const hint = { w: 17, p: [[60, 260], [180, 320], [300, 260]], hint: true };
  const rub = inkTrace([hint]);
  for (let i = 0; i < 80; i++) rub.add([60 + (i % 2) * 20, 262]);
  assert.equal(rub.done(), false);
  const real = inkTrace([hint]);
  for (const q of hint.p) real.add(q);
  assert.equal(real.done(), true);
  const free = inkTrace([]);
  assert.equal(free.done(), false);
  free.add([10, 10]); free.add([100, 10]);
  assert.equal(free.done(), true);
});

const RAW = `[이어그리기: 눈밭] 눈 위에 그려 봐.
  그림: 17-0a1b0c1d2a3b
  이어: 20-3a1b3c1d
  속도: 150%
  성공: 선이 이어졌다.
  성공기억: 기분 +2
  성공이동: #다음`;

test('원고를 읽어 이야기 블록이 되고, 완성하면 기억과 장면이 이어진다', () => {
  const parsed = parseStory(`[기억: 기분 = 0]\n${RAW}\n\n# 다음\n끝.\n[엔딩: 끝]`);
  assert.deepEqual(parsed.issues.filter((x) => x.severity === 'error'), []);
  const { story } = prepareStory(parsed.story);
  const start = step(story, step(story, newGame(story)).game);
  assert.equal(start.block.type, 'inkdraw');
  assert.equal(start.block.surface, 'snow');
  assert.equal(start.block.speed, 150);
  assert.deepEqual(start.block.strokes.map((s) => [s.w, s.p.length, Boolean(s.hint)]), [[17, 3, false], [20, 2, true]]);
  const next = choose(story, start.game, start.index, 0);
  assert.equal(next.game.vars.기분, 2);
  assert.equal(next.game.sceneId, 's2');
  assert.ok(parseStory('[이어그리기: 모래밭]').issues.some((x) => x.severity === 'error'));
});

test('보며 고치기: 바꾸지 않은 줄은 그대로 남는다', () => {
  const m = readInkSource(RAW);
  assert.equal(writeInkSource(m), RAW);
  m.surface = 'window'; m.strokes = []; m.speed = 100; m.prompt = ''; m.success = '# 새 글';
  assert.equal(writeInkSource(m), '[이어그리기: 창문]\n  성공: 새 글\n  성공기억: 기분 +2\n  성공이동: #다음');
  assert.equal(readInkSource('[창문그림: 반쪽 하트]'), null);
});

test('블록 고르기: 창문과 눈밭 양식이 빈 그림으로 들어가고 바로 그리기 창이 열린다', () => {
  const item = TOOL_GROUPS.flatMap((g) => g.items).find((x) => x.id === 'inkdraw');
  assert.equal(item.label, '이어그리기');
  assert.deepEqual(item.forms.map((f) => f.label), ['창문', '눈밭']);
  for (const f of item.forms) {
    const text = f.lines.join('\n'), parsed = parseStory(text), [unit] = boardUnits(parsed, text);
    assert.deepEqual(parsed.issues.filter((x) => x.line === 1), []);
    assert.deepEqual(unit.block.strokes, []);
    assert.equal(visualBlockTitle(unit), '이어그리기 보며 고치기');
  }
  assert.equal(openVisualAfterInsert({ id: 'device:inkdraw' }, 'form', false), true);
});

test('새 파일에는 색을 직접 쓰지 않고, 쓰는 색은 모두 tokens.css에 있다', () => {
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const tokens = read('css/tokens.css');
  for (const f of ['css/ink.css', 'js/engine/ink.js', 'js/reader/ink-surface.js', 'js/reader/blocks/inkdraw.js', 'js/editor/write/ink-pad.js', 'js/editor/write/ink-visual.js']) {
    const text = read(f);
    assert.doesNotMatch(text, /#[0-9a-fA-F]{3,8}\b|\brgba?\(\d/, f);
    for (const [, name] of text.matchAll(/var\((--color-[\w-]+)/g)) assert.ok(tokens.includes(`${name}:`), `${f} ${name}`);
  }
  for (const name of ['sky-1', 'sky-4', 'wall-1', 'road', 'lamp-2', 'glow-4', 'fog-1', 'fog-2', 'light', 'dark', 'dash-window', 'dash-snow', 'snow-shade', 'snow-light']) {
    assert.match(tokens, new RegExp(`--color-ink-${name}: #[0-9a-f]{6};`));
  }
});
