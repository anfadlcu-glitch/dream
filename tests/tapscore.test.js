import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { newGame, step } from '../js/engine/player.js';
import { advanceTapScore, parseTapScore, readTapScore, tapScoreBefore } from '../js/engine/tapscore.js';
import { needsReadingBeat } from '../js/engine/reading-beat.js';

test('상단 점수판 시작·종료는 별도 읽기 탭을 요구하지 않는 작가 큐', () => {
  const source = '# 경기\n[상단 점수판: 17:24 -> 25 | 4세트] 첫 문단.\n\n다음 문단.\n\n[상단 점수판: 종료]\n\n[엔딩: 끝]';
  const parsed = parseStory(source);
  assert.deepEqual(parsed.issues, []);
  const { story, errors } = prepareStory(parsed.story);
  assert.deepEqual(errors, []);
  const first = step(story, newGame(story));
  assert.equal(first.block.type, 'tapscore');
  assert.equal(needsReadingBeat(first.block), false);
  assert.deepEqual(first.game.tapScore, { home: 17, away: 24, target: 25, label: '4세트' });
  assert.deepEqual(tapScoreBefore(story.scenes[story.start].blocks, 2, {}), first.game.tapScore);
  let game = first.game;
  for (let i = 0; i < 3; i++) game = step(story, game).game;
  assert.equal(game.tapScore, undefined);
});

test('8번 넘기면 17 → 25이고 상대 점수는 그대로, 완료 값은 재시작하지 않음', () => {
  let cue = parseTapScore('17:24 → 25');
  for (let i = 0; i < 8; i++) cue = advanceTapScore(cue);
  assert.deepEqual(cue, { home: 25, away: 24, target: 25, label: '경기 점수' });
  assert.equal(readTapScore(cue), null);
  for (const bad of ['24:24 -> 24','1:100 -> 25','24:24 -> 23','24:24 -> 25 | a | b','a']) {
    assert.equal(parseTapScore(bad), null);
  }
});

test('장면을 벗어날 때 진행 중인 상단 점수판만 정리', () => {
  const story = { meta: {}, scenes: { a: { blocks: [], next: 'b' }, b: { blocks: [] } } };
  const result = step(story, { sceneId: 'a', index: 0, vars: {}, trail: [], tapScore: parseTapScore('17:24 -> 25'), place: 'gym' });
  assert.deepEqual([result.kind, result.game.tapScore, result.game.place], ['scene', undefined, 'gym']);
});
