// 호러·방탈출 기믹 (16버전): 검열 긁기 · 주파수 · 손전등 · 조각 퍼즐 · 과호흡
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory, CURRENT_SCHEMA_VERSION } from '../js/engine/story.js';
import { newGame, step, choose, isPausing, visibleOptions, blockOptions } from '../js/engine/player.js';
import { checkStory } from '../js/engine/check.js';
import { tuneCloseness, noisy, jitter, flashSpots, scrambleTurns, isSolved, REDACT_CLEAR, TABOO_MS, BREATH_HOLD_MS, BREATH_PERIODS } from '../js/reader/blocks/horror.js';

const parse = (src) => {
  const r = parseStory(src);
  const p = prepareStory(r.story);
  assert.deepEqual(p.errors, [], '엔진 검사 통과');
  return { ...r, errors: r.issues.filter((i) => i.severity === 'error'), story: p.story, warnings: p.warnings };
};
const blocksOf = (story, i = 0) => Object.values(story.scenes)[i].blocks;
const firstPause = (story, game = newGame(story)) => {
  let g = game;
  for (let i = 0; i < 100; i++) {
    const r = step(story, g);
    if (r.kind === 'scene') { g = r.game; continue; }
    if (r.kind !== 'block') return null;
    if (isPausing(r.block)) return r;
    g = r.game;
  }
  return null;
};
const titleOf = (story, game) => story.scenes[game.sceneId]?.title;

test('스키마 16: 다섯 기믹은 모두 멈춤 블록', () => {
  assert.ok(CURRENT_SCHEMA_VERSION >= 16);
  for (const type of ['redact', 'tune', 'flashlight', 'jigsaw', 'breath']) assert.ok(isPausing({ type }), type);
});

test('검열삭제: 겉 글 | 비밀 글, 이름이 있으면 기억', () => {
  const { story, issues } = parse('# 기밀\n[검열삭제: 사건보고서] 목격자는 | 3학년 2반 담임이었다');
  assert.deepEqual(issues, []);
  const [b] = blocksOf(story);
  assert.deepEqual(b.parts, [{ text: '목격자는 ' }, { secret: '3학년 2반 담임이었다' }]);
  assert.deepEqual(b.effects, [{ set: '검열_사건보고서', value: true }]);
});

test('문장 속 [[검열: …]] 여러 개', () => {
  const { story } = parse('# 기밀\n보고서에는 [[검열: 지하 2층]]에서 [[검열: 세 명]]이 사라졌다.');
  const [b] = blocksOf(story);
  assert.deepEqual(b.parts, [{ text: '보고서에는 ' }, { secret: '지하 2층' }, { text: '에서 ' }, { secret: '세 명' }, { text: '이 사라졌다.' }]);
});

test('검열: 다 지운(revealed) 독자만 기억이 저장됨', () => {
  const { story } = parse('# 기밀\n[검열삭제: 보고서] 범인은 | 담임');
  const r = firstPause(story);
  assert.equal(choose(story, r.game, r.index, 0, { revealed: true }).game.vars['검열_보고서'], true);
  assert.notEqual(choose(story, r.game, r.index, 0).game.vars['검열_보고서'], true);
});

test('주파수: 범위·성공대사·성공 장면·자동 기억', () => {
  const { story, issues } = parse(`# 라디오
[주파수: 98.5]
범위: 88.0 ~ 108.0
성공대사: 도망쳐. 3층 계단은 막혔어.
성공: #다음
# 다음
끝`);
  assert.deepEqual(issues, []);
  const [b] = blocksOf(story);
  assert.deepEqual([b.target, b.min, b.max, b.tolerance, b.line], [98.5, 88, 108, 0.3, '도망쳐. 3층 계단은 막혔어.']);
  const r = firstPause(story);
  const g = choose(story, r.game, r.index, 0).game;
  assert.equal(g.vars['주파수_98_5'], true);
  assert.equal(titleOf(story, g), '다음');
});

test('주파수가 범위 밖이면 오류', () => {
  const r = parseStory('# 라디오\n[주파수: 150]\n범위: 88 ~ 108');
  assert.ok(r.issues.some((i) => i.severity === 'error'));
});

test('주파수 가까움: 오차 안은 1, 멀수록 0', () => {
  const b = { target: 98.5, min: 88, max: 108, tolerance: 0.3 };
  assert.equal(tuneCloseness(b, 98.5), 1);
  assert.equal(tuneCloseness(b, 98.8), 1);
  assert.equal(tuneCloseness(b, 88), 0);
  const mid = tuneCloseness(b, 97.5);
  assert.ok(mid > 0 && mid < 1);
  assert.equal(noisy('도망쳐', 1), '도망쳐', '맞으면 글자 그대로');
  assert.match(noisy('도망쳐', 0, () => 0.9), /^[█▓▒░]{3}$/, '멀면 잡음만');
});

test('손글씨: 글자마다 -2~2도, -1~1px', () => {
  for (let i = 0; i < 50; i++) {
    const { r, y } = jitter();
    assert.ok(Math.abs(Number(r)) <= 2 && Math.abs(Number(y)) <= 1);
  }
});

test('손전등: 단서·금기·금기이동, 금기는 단추로 안 보임', () => {
  const { story, issues } = parse(`# 방
[손전등]
단서: 책상 아래 떨어진 열쇠
금기: 거울 속 붉은 눈 (비추면 경고)
금기이동: #거울

열쇠를 주웠다.
# 거울
눈이 마주쳤다.`);
  assert.deepEqual(issues, []);
  const [b] = blocksOf(story);
  assert.equal(b.taboo, '거울 속 붉은 눈', '(괄호 메모)는 빠짐');
  const r = firstPause(story);
  assert.deepEqual(visibleOptions(r.block, {}).map((o) => o.index), [0]);
  assert.equal(blockOptions(r.block)[1].taboo, true);
  const found = choose(story, r.game, r.index, 0).game;
  assert.equal(found.vars['단서_책상_아래_떨어진_열쇠'], true);
  assert.equal(titleOf(story, found), '방');
  const tripped = choose(story, r.game, r.index, 1).game;
  assert.equal(tripped.vars['금기_거울_속_붉은_눈'], true);
  assert.equal(titleOf(story, tripped), '거울');
  const s = flashSpots(b);
  assert.notDeepEqual(s.clue, s.taboo, '단서와 금기는 다른 자리');
});

test('손전등에 단서가 없으면 오류', () => {
  assert.ok(parseStory('# 방\n[손전등]\n금기: 거울').issues.some((i) => i.severity === 'error'));
});

test('이야기 검사: 금기이동으로만 가는 장면도 닿음', () => {
  const { story } = parse(`# 방
[손전등]
단서: 열쇠
금기: 거울
금기이동: #거울
[엔딩: 나감]
# 거울
[엔딩: 거울]`);
  const { stats, issues } = checkStory(story);
  assert.equal(stats.reachedEndings.length, 2, JSON.stringify(issues));
});

test('조각퍼즐: 내용·성공, 섞을 때 적어도 3조각은 돌아가 있음', () => {
  const { story, issues } = parse('# 약도\n[조각퍼즐: 찢어진 약도]\n내용: 비상구는 2층 구관 왼쪽 끝에 있다.\n성공: #완성\n# 완성\n끝');
  assert.deepEqual(issues, []);
  const r = firstPause(story);
  const g = choose(story, r.game, r.index, 0).game;
  assert.equal(g.vars['퍼즐_찢어진_약도'], true);
  assert.equal(titleOf(story, g), '완성');
  for (let i = 0; i < 100; i++) {
    const t = scrambleTurns();
    assert.ok(t.filter((x) => x % 4 !== 0).length >= 3);
    assert.ok(!isSolved(t));
  }
  assert.ok(isSolved([4, 0, 8, 4]), '한 바퀴 돌면 바로 선 것');
});

test('조각퍼즐에 내용이 없으면 오류', () => {
  assert.ok(parseStory('# 약도\n[조각퍼즐: 약도]').issues.some((i) => i.severity === 'error'));
});

test('과호흡: 보통·강함, 길게 눌러야 넘어감', () => {
  const { story } = parse('# 복도\n[과호흡] 숨이 *막힌다*.\n[과호흡: 강함] 발소리.');
  const [a, b] = blocksOf(story);
  assert.deepEqual([a.type, a.strength, a.text], ['breath', 'normal', '숨이 *막힌다*.']);
  assert.equal(b.strength, 'strong');
  assert.deepEqual(BREATH_PERIODS, [2.5, 1.2, 0.6]);
  assert.equal(BREATH_HOLD_MS, 1500);
});

test('정한 값: 60% 지우기, 금기 0.8초', () => {
  assert.equal(REDACT_CLEAR, 0.6);
  assert.equal(TABOO_MS, 800);
});

test('안전 장치: 숫자는 범위 안으로, 모르는 세기는 보통', () => {
  const raw = {
    meta: { id: 'x', title: 'x' }, characters: {}, start: 's1',
    scenes: { s1: { title: 's', blocks: [
      { type: 'tune', target: 5000, min: 108, max: 88, tolerance: 99 },
      { type: 'breath', text: 'a', strength: 'insane' },
      { type: 'redact', parts: [{ secret: 'x', onclick: 'y' }, 'bad', { text: '' }] },
    ] } },
  };
  const { story } = prepareStory(raw);
  const [t, br, rd] = story.scenes.s1.blocks;
  assert.deepEqual([t.min, t.max], [88, 108]);
  assert.ok(t.target <= t.max && t.tolerance <= 2);
  assert.equal(br.strength, 'normal');
  assert.deepEqual(rd.parts, [{ secret: 'x' }]);
});

test('예제 작품(horror-demo)은 오류 없이 모든 엔딩에 닿음', () => {
  const story = JSON.parse(readFileSync(new URL('../stories/horror-demo.json', import.meta.url), 'utf8'));
  const { issues, stats } = checkStory(story);
  assert.deepEqual(issues.filter((i) => i.level === 'error'), []);
  assert.equal(stats.reachedEndings.length, stats.totalEndings);
});
