import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { checkStory } from '../js/engine/check.js';
import { blockOptions, choose, newGame, step } from '../js/engine/player.js';

test('리시브 문법과 흐름 검사에서 완벽·좋음·놓침이 세 장면으로 연결된다', () => {
  const p = parseStory(`# 경기
[리시브: 1800] 공이 떨어져 온다.
  완벽: 팔에 정확하게 맞았다.
  완벽기억: 자신감 +2
  완벽이동: #완벽한 공
  좋음: 한 템포 늦었지만 살았다.
  좋음기억: 자신감 +1
  좋음이동: #이어 가기
  놓침: 공이 코트 뒤로 넘어갔다.
  놓침이동: #다음 기회
[엔딩: 도달 불가]
# 완벽한 공
[엔딩: 첫 득점]
# 이어 가기
[엔딩: 긴 랠리]
# 다음 기회
[엔딩: 재정비]`);
  assert.deepEqual(p.issues, []);
  const { story, warnings, errors } = prepareStory(p.story);
  assert.deepEqual([...warnings,...errors], []);
  assert.equal(story.meta.hasSound, true);
  const result = step(story, newGame(story));
  assert.equal(result.block.speedMs, 1800);
  assert.deepEqual(blockOptions(result.block).map((option) => option.goto), ['s2','s3','s4']);
  for (const [index,value] of [2,1,0].entries()) assert.equal(choose(story, result.game, result.index, index).game.vars.자신감, value);
  assert.equal(checkStory(p.story).stats.reachedEndings.length, 3);
});

test('하이파이브는 작가 대사와 기억을 보존하고 다음 문장으로 진행한다', () => {
  const p = parseStory('# 경기\n[하이파이브: 준] 손을 위로 쓸어 올려요.\n  대사: 나이스!\n  기억: 동료 +1\n[엔딩: 끝]');
  assert.deepEqual(p.issues, []);
  const { story } = prepareStory(p.story);
  const result = step(story, newGame(story));
  assert.equal(result.block.character, '준');
  assert.equal(result.block.text, '나이스!');
  assert.equal(choose(story, result.game, result.index, 0).game.vars.동료, 1);
});

test('응원 타이머 성공과 실패가 서로 다른 장면으로 연결된다', () => {
  const p = parseStory(`# 코트
[응원게이지: 6 | 15] 듀스에서 응원해요.
  성공기억: 응원_성공
  성공이동: #역전
  실패이동: #다음 세트
# 역전
[엔딩: 한 점]
# 다음 세트
[엔딩: 다시 출발]`);
  assert.deepEqual(p.issues, []);
  const { story } = prepareStory(p.story);
  const r = step(story, newGame(story));
  assert.deepEqual([r.block.seconds,r.block.targetTaps], [6,15]);
  assert.equal(choose(story,r.game,r.index,0).game.vars.응원_성공,true);
  assert.equal(choose(story,r.game,r.index,1).game.sceneId,'s3');
  assert.equal(checkStory(p.story).stats.reachedEndings.length, 2);
});

test('직접 JSON에 없는 장면을 넣으면 검사에서 알리고 미리보기는 다음으로 진행한다', () => {
  const { story: raw } = parseStory('# 시작\n[리시브]\n[엔딩: 끝]');
  raw.scenes.s1.blocks[0].good.goto = '없는 장면';
  assert.ok(checkStory(raw).issues.some(({ kind,message }) => kind==='schema' && message.includes('없는 장면')));
  const { story } = prepareStory(raw);
  const first = step(story, newGame(story));
  assert.equal(step(story, choose(story, first.game, first.index, 1).game).block.type, 'ending');
  assert.ok(parseStory('# 시작\n[응원게이지: 6 | 0]').issues.some(({ severity }) => severity === 'error'));
});
