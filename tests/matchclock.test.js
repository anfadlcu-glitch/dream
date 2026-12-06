import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { checkStory } from '../js/engine/check.js';
import { choose, newGame, setTimer, step, timerIndex } from '../js/engine/player.js';
import { readMatchClock, matchClockMs, formatMatchClock, matchClockBefore, linkMatchClock } from '../js/engine/matchclock.js';
import { captureReplayCheckpoint, restoreReplayCheckpoint } from '../js/engine/replay.js';

const ready = (source) => {
  const parsed = parseStory(source);
  assert.deepEqual(parsed.issues, []);
  const { story, errors } = prepareStory(parsed.story);
  assert.deepEqual(errors, []);
  return story;
};

test('경기시계는 문단 단위로 바뀌고, 장면을 넘기거나 저장해도 이어지며 종료하면 지워진다', () => {
  const story = ready(`# 체육관
[경기시계: 시작 | 4Q | 00:18.4] 관중석이 술렁인다.
-> # 마지막공
# 마지막공
[경기시계: 갱신 | 00:07.2]
공이 손끝에서 떨어졌다.

[경기시계: 종료]
[엔딩: 시합 끝]`);
  const start = step(story, newGame(story));
  assert.deepEqual(start.block, { type:'matchclock', action:'start', label:'4Q', time:'00:18.4' });
  assert.deepEqual(start.game.matchClock, { label:'4Q', ms:18400 });
  const line = step(story, start.game);
  assert.equal(line.block.text, '관중석이 술렁인다.');
  const jump = step(story, line.game);
  assert.equal(jump.kind, 'scene');
  assert.deepEqual(jump.game.matchClock, start.game.matchClock);
  const set = step(story, JSON.parse(JSON.stringify(jump.game)));
  assert.equal(set.game.matchClock.ms, 7200);
  assert.equal(matchClockBefore(story.scenes[story.start].blocks, 1, {}).ms, 18400);
  const end = step(story, step(story, set.game).game);
  assert.equal(end.block.action, 'end');
  assert.equal(end.game.matchClock, null);
});

test('시간 형식과 소수 첫째 자리, 비정상 JSON을 검증한다', () => {
  assert.equal(matchClockMs('00:07.2'), 7200);
  assert.equal(matchClockMs('01:00'), 60000);
  assert.equal(matchClockMs('00:60.0'), null);
  assert.equal(matchClockMs('00:05.99'), null);
  assert.equal(formatMatchClock(5001), '00:05.1');
  assert.equal(formatMatchClock(4999), '00:05.0');
  assert.equal(formatMatchClock(0), '00:00.0');
  assert.equal(readMatchClock({ label:'4Q', ms:-1 }), null);
  const malformed = parseStory('# 시작\n[경기시계: 시작 | 4Q | 00:60.0]\n[엔딩: 끝]');
  assert.ok(malformed.issues.some(({ message }) => /경기시계/.test(message)));
  const raw = ready('# 시작\n[경기시계: 시작 | 4Q | 00:18.4]\n[엔딩: 끝]');
  raw.scenes[raw.start].blocks[0].action = 'unknown';
  assert.ok(prepareStory(raw).errors.some((msg) => /경기시계/.test(msg)));
});

test('선택 타이머와 버저비터 QTE의 기존 분기, 저장 복원, 3~10초 범위를 유지한다', () => {
  const story = ready(`# 체육관
[경기시계: 시작 | 4Q | 00:05.0]
[타이머: 마지막 슛, 5초]
  경기시계: 예
  시간초과: # 놓침
? 슛한다 -> # 버저
? 패스한다 -> # 패스

# 버저
[버저비터: 4 | 3] 공을 올려요.
  성공이동: # 성공
  실패이동: # 놓침

# 성공
[엔딩: 성공]
# 놓침
[엔딩: 놓침]
# 패스
[엔딩: 패스]`);
  const selection = step(story, step(story, newGame(story)).game);
  assert.equal(linkMatchClock(selection.block), true);
  assert.equal(selection.block.timer.ms, 5000);
  const state = setTimer(selection.game, selection.index, { at: 100 });
  const checkpoint = captureReplayCheckpoint(story, state, selection.index, 200);
  const replay = restoreReplayCheckpoint(story, checkpoint, 400);
  assert.equal(replay.matchClock.ms, 5000);
  assert.deepEqual(replay.timers, {});
  const expired = choose(story, selection.game, selection.index, timerIndex(selection.block), { matchClockMs:0 });
  assert.equal(expired.game.matchClock.ms, 0);
  assert.equal(expired.game.sceneId, selection.block.timer.goto);
  const chosen = choose(story, selection.game, selection.index, 0, { matchClockMs:3200 });
  const qte = step(story, chosen.game);
  assert.equal(qte.game.matchClock.ms, 3200);
  assert.equal(linkMatchClock(qte.block), true);
  assert.equal(qte.block.time, 4);
  const tapped = setTimer(qte.game, qte.index, { at: 110, taps: 2 });
  const win = choose(story, tapped, qte.index, 0, { matchClockMs: 1800 });
  assert.equal(win.game.sceneId, qte.block.success.goto);
  assert.equal(win.game.matchClock.ms, 1800);
  assert.deepEqual(win.game.timers, {});
  assert.ok(checkStory(story).issues.every((issue) => !['deadEnd','unknownBlock','unreachableEnding'].includes(issue.code)));
  const malformed = parseStory('# 시작\n[타이머: 마지막 슛, 12초]\n  경기시계: 예\n? 슛한다\n\n[엔딩: 끝]');
  assert.ok(malformed.issues.some(({ message }) => /3~10초/.test(message)));
});
