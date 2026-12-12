import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { newGame, step, choose, isPausing } from '../js/engine/player.js';
import { walkieChannel, walkieFragment } from '../js/engine/walkie.js';
import { effectResults, shelfFor } from '../js/editor/write/effect-library.js';
import { puzzleCopyLines } from '../js/editor/write/puzzle-copy.js';

test('무전기는 FM 라디오와 다른 채널, 기억, 분기를 사용한다', () => {
  const { story, issues } = parseStory('# 시작\n[무전기: 04]\n성공대사: 세 번째 문은 열지 마.\n성공: #다음\n\n# 다음\n[주파수: 98.5]\n성공대사: 라디오 대사\n\n[엔딩: 끝]');
  assert.deepEqual(issues, []);
  const ready = prepareStory(story);
  assert.deepEqual(ready.errors, []);
  const r = step(ready.story, newGame(ready.story));
  assert.equal(r.block.variant, 'walkie');
  assert.equal(r.block.target, 4);
  assert.equal(r.block.tolerance, 0);
  assert.ok(isPausing(r.block));
  const chosen = choose(ready.story, r.game, r.index, 0).game;
  assert.equal(chosen.vars['무전기_4'], true);
  const [radio] = ready.story.scenes[chosen.sceneId].blocks;
  assert.equal(radio.target, 98.5);
  assert.equal(radio.tolerance, 0.3);
  assert.equal(radio.variant, undefined);
});
test('정답 채널·작가 입력을 제한하고 교신 힌트에 전체 정답을 노출하지 않는다', () => {
  assert.deepEqual([0, 1, 16, 17, 2.5, '4.0', '03'].map(walkieChannel), [null, 1, 16, null, null, null, 3]);
  const { issues } = parseStory('# 시작\n[무전기: 17]\n성공대사: 테스트');
  assert.ok(issues.some(i => i.severity === 'error'));
  assert.equal(walkieFragment('경고'), '');
  assert.notEqual(walkieFragment('세 번째 문은 열지 마.'), '세 번째 문은 열지 마.');
  assert.equal(puzzleCopyLines('device:walkie', { target: ' 05 ', line: '돌아가.' })[0], '[무전기: 5]');
  assert.equal(puzzleCopyLines('device:walkie', { target: '0', line: '돌아가.' }), null);
  assert.equal(shelfFor(effectResults('home', '무전기').find(item => item.id === 'device:walkie')), 'conversation');
});
