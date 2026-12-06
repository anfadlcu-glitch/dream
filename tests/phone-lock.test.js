import test from 'node:test';
import assert from 'node:assert/strict';
import { phoneHintForAttempt, phoneAttemptLimit } from '../js/engine/phone-lock.js';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { blockOptions, choose, newGame, recordTry, triesOf, visibleOptions } from '../js/engine/player.js';
import { checkStory } from '../js/engine/check.js';

const source = `# 도입
[폰: 1205]
  힌트: 달력을 확인해.
  오답 1회: 책상 메모.
  힌트2: 월과 일.
  최대 시도 횟수: 3
  실패: #들켰다
  메모: 숨겨진 단서
  기억: 발견
[엔딩: 성공]

# 들켰다
[엔딩: 실패]`;

test('phone parser saves ordered attempts and the optional branch, leaving the public narrative alone', () => {
  const { story, issues } = parseStory(source);
  assert.deepEqual(issues, []);
  const block = story.scenes[story.start].blocks[0];
  assert.deepEqual(block.lock, { code: '1205', hint: '달력을 확인해.', hints: ['책상 메모.', '월과 일.'], maxTries: 3, failGoto: Object.keys(story.scenes)[1] });
  assert.equal(block.apps[0].text, '숨겨진 단서');
  const report = checkStory(story);
  assert.equal(report.issues.length, 0);
  assert.equal(report.stats.reachedEndings.length, 2);
});

test('new hints follow each wrong attempt and fall back without touching older stories', () => {
  const lock = { hint:'공통', hints:['', '둘째', '', '넷째'] };
  assert.deepEqual([0,1,2,3,4,20].map((n) => phoneHintForAttempt(lock, n)), ['', '공통', '둘째', '둘째', '넷째', '넷째']);
  assert.equal(phoneAttemptLimit('0'), null);
  assert.equal(phoneAttemptLimit('10'), 10);
  assert.equal(phoneAttemptLimit('1.5'), null);
});

test('lockout follows the original branch without awarding inaccessible app contents', () => {
  const parsed = parseStory(source);
  const { story } = prepareStory(parsed.story);
  const block = story.scenes[story.start].blocks[0];
  let game = newGame(story);
  game = recordTry(game, 0);
  game = recordTry(game, 0);
  game = recordTry(game, 0);
  assert.equal(triesOf(JSON.parse(JSON.stringify(game)), 0), 3);
  assert.equal(blockOptions(block).length, 2);
  assert.equal(visibleOptions(block, game.vars).length, 1);
  const success = choose(story, game, 0, 0, {opened:[0]}).game;
  assert.equal(success.items[0].name, '발견');
  assert.equal(triesOf(success, 0), 0);
  const fail = choose(story, game, 0, 1, {opened:[0]}).game;
  assert.deepEqual(fail.items, []);
  assert.deepEqual(fail.vars, newGame(story).vars);
  assert.equal(fail.sceneId, block.lock.failGoto);
  assert.equal(triesOf(fail, 0), 0);
});

test('a limit without a valid destination continues in the same scene; no limit preserves one option', () => {
  const {story} = parseStory(source);
  const block = story.scenes[story.start].blocks[0];
  for (const value of [undefined,'missing','toString']) {
    block.lock.failGoto = value;
    const result = choose(story, newGame(story), 0, 1);
    assert.equal(result.moved, false);
    assert.equal(result.game.index, 1);
  }
  delete block.lock.maxTries;
  assert.equal(blockOptions(block).length, 1);
  assert.equal(phoneHintForAttempt({hint:'기존 힌트'}, 20),'기존 힌트');
});
