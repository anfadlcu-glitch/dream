// Interactive Fiction Engine 2.0 — 1단계: 기억(Memory) · 조건 · 잠금장치 · 침묵 · 이어 읽기
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { parseCondition } from '../js/editor/condexpr.js';
import { prepareStory } from '../js/engine/story.js';
import { evaluate } from '../js/engine/conditions.js';
import { newGame, step, choose, blockOptions, visibleOptions, timeoutOption, silenceIndex, triesOf, recordTry, isCorrectAnswer, hashAnswer } from '../js/engine/player.js';
import { createStorage } from '../js/engine/storage.js';
import { autoSave, loadAuto, clearAuto } from '../js/engine/saves.js';

const parse = (src) => {
  const r = parseStory(src);
  const p = prepareStory(r.story);
  assert.deepEqual(p.errors, [], '엔진 검사 통과');
  return { ...r, story: p.story };
};
const blocksOf = (story, title) => Object.values(story.scenes).find((s) => s.title === title).blocks;

/* ---------- 조건 문법 ---------- */
test('조건 글 → 조건 객체 (NOT > AND > OR, 괄호, 한글 낱말)', () => {
  assert.deepEqual(parseCondition('일기').cond, { flag: '일기' });
  assert.deepEqual(parseCondition('NOT 일기').cond, { not: { flag: '일기' } });
  assert.deepEqual(parseCondition('일기 아님').cond, { not: { flag: '일기' } });
  assert.deepEqual(parseCondition('일기 그리고 사진').cond, { all: [{ flag: '일기' }, { flag: '사진' }] });
  assert.deepEqual(parseCondition('a OR b AND c').cond, { any: [{ flag: 'a' }, { all: [{ flag: 'b' }, { flag: 'c' }] }] });
  assert.deepEqual(parseCondition('(a 또는 b) && !c').cond, { all: [{ any: [{ flag: 'a' }, { flag: 'b' }] }, { not: { flag: 'c' } }] });
  assert.deepEqual(parseCondition('신뢰 >= 3').cond, { var: '신뢰', op: '>=', value: 3 });
  assert.deepEqual(parseCondition('침묵횟수 = 0').cond, { var: '침묵횟수', op: '==', value: 0 });
});

test('잘못된 조건은 코드로 실행하지 않고 오류 글만', () => {
  for (const bad of ['', 'a AND', '(a', 'a b', '신뢰 >= 많이', 'alert(1); x', '1abc']) {
    const r = parseCondition(bad);
    assert.equal(r.cond, null, bad);
    assert.ok(r.error, bad);
  }
});

/* ---------- [기억] ---------- */
test('[기억: …] → 기억 블록, 변수 자동 선언', () => {
  const { story, issues } = parse('# 1\n[기억: 해원을_믿음, 신뢰 +2, 의심 = 0, 거짓말 = 아니오]\n끝');
  const [mem] = blocksOf(story, '1');
  assert.equal(mem.type, 'memory');
  assert.deepEqual(mem.effects, [
    { set: '해원을_믿음', value: true }, { add: '신뢰', value: 2 }, { set: '의심', value: 0 }, { set: '거짓말', value: false },
  ]);
  assert.equal(story.variables.해원을_믿음.type, 'flag');
  assert.equal(story.variables.신뢰.type, 'number');
  assert.deepEqual(issues.filter((i) => i.level === 'error'), []);
});

test('기억 블록은 화면에 아무것도 안 그리고 상태만 바꿈', () => {
  const { story } = parse('# 1\n[기억: 신뢰 +2]\n다음 문장');
  let g = newGame(story);
  const r = step(story, g);
  assert.equal(r.block.type, 'memory');
  assert.equal(r.game.vars.신뢰, 2);
  const r2 = step(story, r.game);
  assert.equal(r2.block.text, '다음 문장');
});

test('선택지 아래 [기억] → 그 선택지를 고르면 저장', () => {
  const { story } = parse('# 1\n? 믿는다\n  [기억: 해원을_믿음, 신뢰 +2]\n? 의심한다\n  [기억: 의심 +1]\n\n끝');
  // 고른 선택지 바로 뒤에 기억 블록이 이어지고, 고른 쪽 것만 실행됨
  let g = choose(story, newGame(story), 0, 1).game;
  for (let r = step(story, g); r.kind === 'block'; r = step(story, r.game)) g = r.game;
  assert.equal(g.vars.의심, 1);
  assert.equal(g.vars.해원을_믿음, false);
  assert.equal(g.vars.신뢰, 0);
});

test('위험한 이름(__proto__ 등)과 자동 이름(c1)은 기억 이름으로 못 씀', () => {
  const r = parseStory('# 1\n[기억: __proto__]\n[기억: c1]\n끝');
  assert.ok(r.issues.filter((i) => i.message.includes('이름')).length >= 2);
  assert.equal(Object.hasOwn(r.story.variables, '__proto__'), false);
  assert.equal(Object.hasOwn(r.story.variables, 'c1'), false);
});

/* ---------- [조건] / [아니면] ---------- */
const BRANCH = `# 1
? 믿는다
  [기억: 해원을_믿음, 신뢰 +2]
? 의심한다

[조건: 해원을_믿음]
믿어줘서 고마워.

[아니면]
믿기 어렵겠지.

[조건: 신뢰 >= 2 AND NOT 의심] 너만 믿어.
끝`;

test('[조건] 구역은 빈 줄까지, [아니면]은 반대 조건', () => {
  const { story } = parse(BRANCH);
  const b = blocksOf(story, '1');
  const yes = b.find((x) => x.text === '믿어줘서 고마워.');
  const no = b.find((x) => x.text === '믿기 어렵겠지.');
  const line = b.find((x) => x.text === '너만 믿어.');
  const after = b.find((x) => x.text === '끝');
  assert.deepEqual(yes.if, { flag: '해원을_믿음' });
  assert.deepEqual(no.if, { not: { flag: '해원을_믿음' } });
  assert.deepEqual(line.if, { all: [{ var: '신뢰', op: '>=', value: 2 }, { not: { flag: '의심' } }] });
  assert.equal(after.if, undefined, '줄 하나짜리 조건은 그 줄에만');
});

test('조건 분기 끝까지 읽기: 고른 선택에 따라 보이는 문장이 달라짐', () => {
  const { story } = parse(BRANCH);
  const read = (option) => {
    let g = choose(story, newGame(story), 0, option).game;
    const seen = [];
    for (let r = step(story, g); r.kind === 'block'; r = step(story, r.game)) if (r.block.text) seen.push(r.block.text);
    return seen;
  };
  assert.deepEqual(read(0), ['믿어줘서 고마워.', '너만 믿어.', '끝']);
  assert.deepEqual(read(1), ['믿기 어렵겠지.', '끝']);
});

test('저장한 적 없는 기억을 조건에 쓰면 경고', () => {
  const r = parseStory('# 1\n[조건: 없는기억] 보이나?');
  assert.ok(r.issues.some((i) => i.message.includes('없는기억')));
});

/* ---------- [잠금장치] ---------- */
const LOCK = `# 1
[잠금장치: 사물함]
설명: 사물함에 자물쇠가 걸려 있다.
힌트: 우리가 처음 만난 날.
힌트: 4월이었어.
정답: 0417
성공: #열림
실패: #실패
최대시도: 3
획득: 해원의 일기장

# 열림
열렸다.
# 실패
안 열린다.`;

test('잠금장치: 정답은 글자 그대로 저장하지 않음 (해시만)', () => {
  const { story } = parse(LOCK);
  const [lock] = blocksOf(story, '1');
  assert.equal(lock.type, 'input');
  assert.equal(lock.style, 'lock');
  assert.equal(JSON.stringify(story).includes('0417'), false);
  assert.deepEqual(lock.answerHashes, [hashAnswer('0417')]);
  assert.equal(lock.digits, 4);
  assert.equal(lock.keypad, true);
  assert.equal(lock.maxTries, 3);
  assert.equal(lock.hints.length, 2);
  assert.equal(lock.correct.item, '해원의 일기장');
  assert.ok(isCorrectAnswer(lock, ' 0417 '));
  assert.ok(!isCorrectAnswer(lock, '0418'));
});

test('잠금장치: 열림 기억·틀린 횟수 자동 저장, 아이템 획득', () => {
  const { story } = parse(LOCK);
  let g = newGame(story);
  g = recordTry(g, 0);
  assert.equal(triesOf(g, 0), 1);
  const r = choose(story, g, 0, 0);
  assert.equal(r.game.vars.사물함_열림, true);
  assert.equal(r.game.vars.사물함_오답, 1);
  assert.ok(r.game.items.some((it) => it.kind === 'item' && it.name === '해원의 일기장'));
  assert.equal(story.scenes[r.game.sceneId].title, '열림');
  assert.equal(triesOf(r.game, 0), 0, '푼 뒤에는 횟수 기록을 지움');
});

test('잠금장치: 기회를 다 쓰면 실패 장면 (실패 선택지가 있음)', () => {
  const { story } = parse(LOCK);
  const [lock] = blocksOf(story, '1');
  assert.equal(blockOptions(lock).length, 2);
  const r = choose(story, newGame(story), 0, 1);
  assert.equal(story.scenes[r.game.sceneId].title, '실패');
  assert.equal(r.game.vars.사물함_열림, false);
});

test('엔진은 잠금장치의 이상한 값을 버림', () => {
  const raw = {
    meta: { id: 'x', title: 't' }, schemaVersion: 13, start: 's', characters: {}, variables: {}, endings: {},
    scenes: { s: { title: 's', blocks: [{ type: 'input', style: 'lock', answerHashes: ['ok1', '<script>', 5], digits: 999, maxTries: -3, mask: 'yes' }] } },
  };
  const { story } = prepareStory(raw);
  const b = story.scenes.s.blocks[0];
  assert.deepEqual(b.answerHashes, ['ok1']);
  assert.ok(b.digits <= 12);
  assert.ok(!b.maxTries || b.maxTries >= 1);
  assert.equal(b.mask, undefined);
});

/* ---------- [침묵] ---------- */
const SILENCE = `# 1
[침묵: 8초, 해원]
재촉: 4초 | 해원이 대답을 기다린다.
시간초과: #반응
? 응, 알고 있어.
? 아니, 몰라.

[침묵했다면] 해원이 고개를 돌렸다.
끝
# 반응
@해원: 왜 아무 말도 안 해?`;

test('침묵: 보이지 않는 "침묵" 선택지 + 시간 초과 때 고름', () => {
  const { story } = parse(SILENCE);
  const [choice] = blocksOf(story, '1');
  assert.equal(choice.silence.ms, 8000);
  assert.deepEqual(choice.silence.nudges, [{ at: 4000, text: '해원이 대답을 기다린다.' }]);
  const idx = silenceIndex(choice);
  assert.equal(idx, 2);
  assert.equal(visibleOptions(choice, {}).length, 2, '침묵은 단추로 안 보임');
  assert.equal(timeoutOption(choice, {}), idx);
  const r = choose(story, newGame(story), 0, idx);
  assert.equal(story.scenes[r.game.sceneId].title, '반응');
  assert.equal(r.game.vars.s1, true);
  assert.equal(r.game.vars.침묵횟수, 1);
  assert.equal(r.game.vars.침묵_해원, 1);
});

test('[침묵했다면]: 침묵했을 때만 보임', () => {
  const src = SILENCE.replace('시간초과: #반응\n', '');
  const { story } = parse(src);
  const b = blocksOf(story, '1');
  const line = b.find((x) => x.text === '해원이 고개를 돌렸다.');
  assert.deepEqual(line.if, { flag: 's1' });
  const silent = choose(story, newGame(story), 0, silenceIndex(b[0])).game;
  assert.equal(step(story, silent).block.text, '해원이 고개를 돌렸다.');
  const spoke = choose(story, newGame(story), 0, 0).game;
  assert.equal(step(story, spoke).block.text, '끝');
});

/* ---------- 이어 읽기 (자동 저장) ---------- */
test('자동 저장: 새로고침 뒤 이어 읽기, 작품마다 따로, 처음부터면 지움', () => {
  const { story } = parse(LOCK);
  const s = createStorage({ backend: null });
  const g = recordTry(newGame(story), 0);
  autoSave(s, 'A', { game: g, names: { 이름: '여름' } });
  const back = loadAuto(s, 'A', story);
  assert.equal(triesOf(back.game, 0), 1, '틀린 횟수도 이어짐');
  assert.deepEqual(back.names, { 이름: '여름' });
  assert.equal(loadAuto(s, 'B', story), null);
  clearAuto(s, 'A');
  assert.equal(loadAuto(s, 'A', story), null);
});

test('자동 저장: 작품이 바뀌어 장면이 사라졌으면 이어 읽기 안 함', () => {
  const { story } = parse(LOCK);
  const s = createStorage({ backend: null });
  autoSave(s, 'A', { game: { ...newGame(story), sceneId: '없는장면' }, names: {} });
  assert.equal(loadAuto(s, 'A', story), null);
});

test('예전 작품(기억·잠금장치 없음)도 그대로 열림', () => {
  const raw = {
    meta: { id: 'x', title: 't' }, schemaVersion: 5, start: 's', characters: {}, variables: { v: { type: 'flag', initial: false } }, endings: {},
    scenes: { s: { title: 's', blocks: [{ type: 'input', prompt: '?', answers: ['a'], correct: { goto: 's' } }, { type: 'choice', options: [{ text: 'x' }] }] } },
  };
  const { story, errors } = prepareStory(raw);
  assert.deepEqual(errors, []);
  assert.ok(isCorrectAnswer(story.scenes.s.blocks[0], 'A'));
  assert.equal(silenceIndex(story.scenes.s.blocks[1]), -1);
  assert.equal(evaluate(undefined, {}), true);
});
