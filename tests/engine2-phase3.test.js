// Interactive Fiction Engine 2.0 — 3단계: 제한 시간(타이머) · 글리치 · 화면변조 · 이름바뀜 · 독자호명 · 시스템
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory, readDuration } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { newGame, step, choose, isPausing, visibleOptions, blockOptions, timerIndex, timerOf, setTimer, timerLeft } from '../js/engine/player.js';
import { checkStory } from '../js/engine/check.js';
import { fillText } from '../js/engine/names.js';

const parse = (src) => {
  const r = parseStory(src);
  const p = prepareStory(r.story);
  assert.deepEqual(p.errors, [], '엔진 검사 통과');
  return { ...r, errors: r.issues.filter((i) => i.severity === 'error'), story: p.story, warnings: p.warnings };
};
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
const sceneTitle = (story, game) => story.scenes[game.sceneId]?.title;

const BOMB = `# 폭탄
[타이머: 폭탄해제]
시간: 30
시간초과: #폭발
완료: #해제성공
경고: 10

? 빨간색 선을 자른다.
-> #빨간선
? 파란색 선을 자른다.
# 빨간선
선을 잘랐다.
# 해제성공
멈췄다.
# 폭발
쾅.
[엔딩: 폭발]`;

test('타이머 문법: 시간·초과·완료·경고·자동 변수', () => {
  const { story, errors } = parse(BOMB);
  assert.deepEqual(errors, []);
  const block = Object.values(story.scenes)[0].blocks[0];
  assert.equal(block.type, 'choice');
  assert.equal(block.timer.ms, 30000);
  assert.equal(block.timer.warn, 10000);
  assert.equal(block.timer.mode, 'real');
  assert.equal(block.timer.start, 'auto');
  assert.equal(story.scenes[block.timer.goto].title, '폭발');
  assert.equal(story.scenes[block.timer.done].title, '해제성공');
  assert.deepEqual(block.timer.effects, [{ set: '타이머_폭탄해제_초과', value: true }]);
  assert.deepEqual(block.timer.doneEffects, [{ set: '타이머_폭탄해제_성공', value: true }]);
});

test('시간 표기 읽기: 30 / 30초 / 1분 30초', () => {
  assert.equal(readDuration('30'), 30000);
  assert.equal(readDuration('30초'), 30000);
  assert.equal(readDuration('1분 30초'), 90000);
  assert.equal(readDuration('2분'), 120000);
});

test('타이머 옵션: 일시정지·직접 시작, 잠금장치로 옮겨감', () => {
  const { story, errors } = parse(`# 금고
[타이머: 금고, 1분 30초]
진행: 일시정지
시작: 직접
[잠금장치: 금고]
정답: 1234
열렸다.`);
  assert.deepEqual(errors, []);
  const blocks = Object.values(story.scenes)[0].blocks;
  assert.equal(blocks[0].type, 'input', '빈 타이머 선택지 대신 잠금장치에 시간이 붙음');
  assert.equal(blocks[0].timer.ms, 90000);
  assert.equal(blocks[0].timer.mode, 'pause');
  assert.equal(blocks[0].timer.start, 'manual');
});

test('타이머 뒤에 선택지가 없으면 오류', () => {
  const r = parseStory(`# 빈
[타이머]
시간: 10
그냥 글.`);
  assert.ok(r.issues.some((i) => i.severity === 'error'));
});

test('시간 초과 선택지는 숨겨지고, 고르면 초과 장면·변수로', () => {
  const { story } = parse(BOMB);
  const r = firstPause(story);
  const block = r.block;
  const ti = timerIndex(block);
  assert.equal(ti, 2);
  assert.equal(blockOptions(block)[ti].timeout, true);
  assert.deepEqual(visibleOptions(block, {}).map((o) => o.index), [0, 1], '독자에게는 두 개만');
  let g = setTimer(r.game, r.index, { at: 1000 });
  assert.deepEqual(timerOf(g, r.index), { at: 1000 });
  g = choose(story, g, r.index, ti).game;
  assert.equal(sceneTitle(story, g), '폭발');
  assert.equal(g.vars['타이머_폭탄해제_초과'], true);
  assert.notEqual(g.vars['타이머_폭탄해제_성공'], true);
  assert.deepEqual(g.timers ?? {}, {}, '고르면 타이머 기록은 지워짐');
});

test('시간 안에 고르면: 선택지 goto가 우선, 없으면 완료 장면 + 성공 변수', () => {
  const { story } = parse(BOMB);
  const r = firstPause(story);
  const red = choose(story, r.game, r.index, 0).game;
  assert.equal(sceneTitle(story, red), '빨간선');
  assert.equal(red.vars['타이머_폭탄해제_성공'], true);
  const blue = choose(story, r.game, r.index, 1).game;
  assert.equal(sceneTitle(story, blue), '해제성공');
  assert.equal(blue.vars['타이머_폭탄해제_성공'], true);
});

test('남은 시간: 실시간은 실제 흐른 시간, 일시정지는 본 시간만', () => {
  const real = { timer: { ms: 30000, mode: 'real' } };
  assert.equal(timerLeft(real, null, 5000), 30000, '시작 전에는 전체 시간');
  assert.equal(timerLeft(real, { at: 1000 }, 11000), 20000);
  assert.equal(timerLeft(real, { at: 1000 }, 999999), 0, '창을 닫아 둔 동안에도 흘러 0');
  const pause = { timer: { ms: 30000, mode: 'pause' } };
  assert.equal(timerLeft(pause, { used: 12000 }, 999999), 18000, '지금 시각과 상관없이 본 시간만');
});

test('타이머 기록은 장면·블록마다 따로, 새 게임에는 없음', () => {
  const { story } = parse(BOMB);
  const r = firstPause(story);
  const g = setTimer(r.game, r.index, { at: 5 });
  assert.equal(timerOf(g, r.index + 1), null);
  assert.equal(timerOf(newGame(story), r.index), null);
  assert.deepEqual(JSON.parse(JSON.stringify(g)).timers, g.timers, '저장(JSON) 가능');
});

test('이야기 검사: 시간 초과 길도 따라가 막힌 곳을 찾음', () => {
  const { story } = parse(BOMB);
  const id = Object.entries(story.scenes).find(([, s]) => s.title === '폭발')[0];
  const { issues } = checkStory(story);
  assert.ok(!issues.some((i) => i.sceneId === id && /unreach|orphan/i.test(i.kind)), '시간 초과로만 가는 폭발 장면도 닿는 장면');
  assert.ok(!issues.some((i) => i.severity === 'error'), JSON.stringify(issues));
});

test('이야기 검사: 정답이 해시로 저장된 잠금장치를 "정답 없음"으로 보지 않음', () => {
  const { story } = parse(`# 금고
[잠금장치: 금고]
정답: 1234
열렸다.`);
  assert.ok(!checkStory(story).issues.some((i) => i.kind === 'noAnswer'));
});

test('글리치·화면변조·이름바뀜·독자호명·시스템 문법', () => {
  const { story, errors } = parse(`# 이상
[글리치]
강도: 강함
시간: 2

[글리치: 약함] 무언가 *잘못* 되었다.
[화면변조]
기존: 해원은 그곳에 없었다.
변경: 너는 처음부터 그곳에 없었다.

[이름바뀜: 해원 | 너, 3초]
[시스템]
접속자가 확인되었습니다.

[독자호명]
{이름}, 아직도 보고 있지?`);
  assert.deepEqual(errors, []);
  const b = Object.values(story.scenes)[0].blocks;
  assert.deepEqual(b[0], { type: 'effect', effect: 'glitch', strength: 'strong', ms: 2000 });
  assert.deepEqual([b[1].fx, b[1].strength, b[1].text], ['glitch', 'weak', '무언가 *잘못* 되었다.']);
  assert.deepEqual([b[2].type, b[2].from, b[2].to], ['rewrite', '해원은 그곳에 없었다.', '너는 처음부터 그곳에 없었다.']);
  assert.deepEqual([b[3].type, b[3].from, b[3].to, b[3].ms], ['rename', '해원', '너', 3000]);
  assert.equal(b[4].type, 'system');
  assert.equal(b[4].text, '접속자가 확인되었습니다.');
  assert.deepEqual([b[5].fx, b[5].text], ['address', '{이름}, 아직도 보고 있지?']);
});

test('화면변조에 기존/변경이 없으면 오류', () => {
  assert.ok(parseStory(`# 이상
[화면변조]
기존: 무엇`).issues.some((i) => i.severity === 'error'));
});

test('안전 장치: 글리치 시간·강도와 이름바뀜 시간은 정해진 범위로', () => {
  const raw = {
    meta: { id: 'x', title: 'x' }, characters: {}, start: 's1',
    scenes: { s1: { title: 's', blocks: [
      { type: 'effect', effect: 'glitch', strength: 'insane', ms: 999999 },
      { type: 'rename', from: 'a', to: 'b', ms: 1 },
      { type: 'narration', text: 't', fx: 'shake', strength: 'strong' },
      { type: 'choice', options: [{ text: 'a' }], timer: { ms: 10, mode: 'warp', start: 'later' } },
    ] } },
  };
  const { story } = prepareStory(raw);
  const [g, rn, n, c] = story.scenes.s1.blocks;
  assert.ok(g.ms <= 5000);
  assert.notEqual(g.strength, 'insane');
  assert.ok(rn.ms >= 800);
  assert.equal(n.strength, undefined, '글리치가 아닌 글에는 강도가 붙지 않음');
  assert.ok(c.timer.ms >= 3000);
  assert.equal(c.timer.mode, 'real');
  assert.equal(c.timer.start, 'auto');
});

test('실제 정보 넣기: {지금시각} 등은 facts로, 표시(mark)되지 않음', () => {
  const facts = { 지금시각: '오후 3:04', 엔딩수: 2 };
  assert.equal(fillText('{지금시각}에 왔네. 엔딩 {엔딩수}개', { facts }), '오후 3:04에 왔네. 엔딩 2개');
  assert.equal(fillText('{이름}', { names: { 이름: '하루' }, facts: { 이름: '가짜' } }), '하루', '이름이 먼저');
  assert.equal(fillText('{모르는것}', { facts }), '{모르는것}');
});

// ---------------------------------------------------------------
// 전체 시나리오 (stories/engine2-full.json): 전화 → 질문 기억 → 사물함 증거 → 추리 보드
// → 비밀번호 → 숨겨진 기록 → 제한 시간 선택 → 침묵 → 앞선 선택에 따라 다른 결말
// ---------------------------------------------------------------
import { readFileSync } from 'node:fs';
import { silenceIndex } from '../js/engine/player.js';

const FULL = prepareStory(JSON.parse(readFileSync(new URL('../stories/engine2-full.json', import.meta.url), 'utf8'))).story;

/** 멈출 때마다 pick(block)이 고른 번호로 진행 → 마지막 game과 엔딩 */
const play = (pick) => {
  let g = newGame(FULL);
  const shown = [];
  for (let i = 0; i < 500; i++) {
    const r = step(FULL, g);
    if (r.kind === 'scene') { g = r.game; continue; }
    if (r.kind !== 'block') return { game: g, shown, end: r };
    g = r.game;
    if (r.block.type === 'ending') return { game: g, shown, ending: FULL.endings?.[r.block.endingId]?.title ?? r.block.endingId };
    if (isPausing(r.block)) {
      try { g = choose(FULL, r.game, r.index, pick(r.block, g)).game; } catch (e) { throw new Error(`${e.message}: ${JSON.stringify(r.block).slice(0, 300)}`); }
    }
    else shown.push(r.block.text ?? '');
  }
  throw new Error('끝나지 않아요');
};
const pickBy = ({ question = 0, deduce = 0, lock = 0, timer = 0, silence = false } = {}) => (block) => {
  if (block.type === 'call' || block.type === 'system') return 0;
  if (block.type === 'deduce') return deduce;
  if (block.type === 'input') return lock;
  if (block.timer) return timer === 'timeout' ? timerIndex(block) : timer;
  if (block.silence) return silence ? silenceIndex(block) : 0;
  return question;
};

test('전체 시나리오: 믿음의 길 → 함께 나간 밤', () => {
  const { game, shown, ending } = play(pickBy({ question: 1 }));
  assert.equal(game.vars['전화_해원_받음'], true);
  assert.equal(game.vars['해원을_걱정'], true);
  assert.equal(game.vars['추리_비밀번호의_단서'], true, '사진+메모 추리 성공');
  assert.ok(shown.some((t) => t.includes('0417. 우리가 처음 만난 날')), '추리하면 비밀번호 힌트가 보임');
  assert.equal(game.vars['사물함_열림'], true);
  assert.equal(game.vars['증거_숨겨진_기록'], true, '비밀번호로 숨겨진 기록');
  assert.equal(game.vars['타이머_비상문_성공'], true);
  assert.ok(game.items.some((it) => it.kind === 'deduction'));
  assert.equal(ending, '함께 나간 밤');
});

test('전체 시나리오: 통화 중 질문이 기억되어 다음 장면 글이 바뀜', () => {
  const asked = play(pickBy({ question: 0 }));
  const worried = play(pickBy({ question: 1 }));
  assert.equal(asked.game.vars['질문_누구'], true);
  assert.ok(asked.shown.some((t) => t.includes('내가 물었던 질문')));
  assert.ok(!worried.shown.some((t) => t.includes('내가 물었던 질문')));
});

test('전체 시나리오: 시간 초과 → 닫힌 문 → 자정의 복도', () => {
  const { game, ending } = play(pickBy({ question: 1, timer: 'timeout' }));
  assert.equal(game.vars['타이머_비상문_초과'], true);
  assert.notEqual(game.vars['타이머_비상문_성공'], true);
  assert.equal(ending, '자정의 복도');
});

test('전체 시나리오: 침묵하면 해원의 반응과 결말이 달라짐', () => {
  const { game, shown, ending } = play(pickBy({ question: 1, silence: true }));
  assert.equal(game.vars['침묵횟수'], 1);
  assert.ok(shown.some((t) => t.includes('또 대답 안 하는구나')));
  assert.equal(ending, '엇갈림');
});

test('전체 시나리오: 추리를 포기하고 자물쇠를 못 열면 숨겨진 기록이 없음', () => {
  const { game, shown, ending } = play(pickBy({ question: 0, deduce: 1, lock: 1 }));
  assert.notEqual(game.vars['추리_비밀번호의_단서'], true);
  assert.ok(!shown.some((t) => t.includes('0417. 우리가 처음 만난 날')));
  assert.notEqual(game.vars['증거_숨겨진_기록'], true);
  assert.notEqual(ending, '함께 나간 밤');
});
