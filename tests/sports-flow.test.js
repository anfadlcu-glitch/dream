import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { checkStory } from '../js/engine/check.js';
import { blockOptions, choose, newGame, step } from '../js/engine/player.js';

const paths = [
  ['eyecontact', '[눈맞춤: 3] 잠깐만.'],
  ['windowdraw', '[창문그림: 반쪽 하트] 뒤에 이어 그려 봐.'],
  ['bench', '[작전타임: 15 | 움직임]\n  아이템: 수건 | 물병 | 얼음팩'],
  ['catchball', '[공잡기: 2.2초] 공이 날아온다.'],
  ['mvpnote', '[MVP수첩: 경기 기록지]\n  기록: 득점 25 : 23\n  질문: 오늘의 MVP 한 줄'],
];
for (const [type, head] of paths) test(`${type}: 문법, 분기 연결, 변수 반영과 엔딩 도달`, () => {
  const mvp = type === 'mvpnote';
  const hasFail = type !== 'windowdraw';
  const edits = mvp ? ['  후보: 주장 -> #해 질 녘', '  후보 기억: 기분 +2', '  후보: 매니저 -> #연습 뒤', '  후보 기억: 웃음']
    : ['  성공: 해냈다.', '  성공이동: #해 질 녘', '  성공기억: 기분 +2',
      ...(hasFail ? ['  실패: 다음 기회에.', '  실패이동: #연습 뒤', '  실패기억: 웃음'] : [])];
  const source = ['# 체육관', head, ...edits, '[엔딩: 연결 오류]', '# 해 질 녘', '[엔딩: 돌아오는 길]',
    ...(hasFail ? ['# 연습 뒤', '[엔딩: 잘했어]'] : [])].join('\n');
  const { story: raw, issues } = parseStory(source);
  assert.deepEqual(issues, []);
  const { story, errors, warnings } = prepareStory(raw);
  assert.deepEqual([...errors, ...warnings], []);
  const start = step(story, newGame(story));
  assert.equal(start.block.type, type);
  assert.equal(start.game.index, 0);
  if (type === 'eyecontact') assert.equal(start.block.seconds, 3);
  if (type === 'windowdraw') assert.equal(start.block.hint, '반쪽 하트');
  if (type === 'catchball') assert.equal(start.block.durationMs, 2200);
  if (type === 'bench') assert.deepEqual([start.block.mode,start.block.items], ['moving', ['수건', '물병', '얼음팩']]);
  assert.deepEqual(blockOptions(start.block).map((o) => o.goto), hasFail ? ['s2', 's3'] : ['s2']);
  const good = choose(story, start.game, 0, 0);
  assert.equal(good.game.sceneId, 's2');
  assert.equal(good.game.vars.기분, 2);
  if (hasFail) {
    const bad = choose(story, start.game, 0, 1);
    assert.equal(bad.game.sceneId, 's3');
    assert.equal(bad.game.vars.웃음, true);
  }
  const checked = checkStory(raw);
  assert.equal(checked.stats.reachedEndings.length, hasFail ? 2 : 1, JSON.stringify(checked));
  assert.ok(checked.issues.every(({ kind }) => kind === 'unreachableEnding'), JSON.stringify(checked));
});

test('벤치 실패는 숫자를 줄이지 않고, 플래그와 이동은 유지한다', () => {
  const { story } = prepareStory(parseStory(`# 시작
[기억: 호감도 = 5, 집중력 = 9]
[작전타임: 15 | 순서]
  실패기억: 호감도 -3, 집중력 = 2, 다시연습
[엔딩: 계속]`).story);
  const initial = step(story, newGame(story));
  const challenge = step(story, initial.game);
  const { game } = choose(story, challenge.game, challenge.index, 1);
  assert.equal(game.vars.호감도, 5);
  assert.equal(game.vars.집중력, 9);
  assert.equal(game.vars.다시연습, true);
});

test('없는 분기 대상과 누락 후보는 흐름 점검에서 바로 잡힌다', () => {
  const { story } = parseStory('# 시작\n[공잡기]\n[엔딩: 끝]');
  story.scenes.s1.blocks[0].fail.goto = '없는장면';
  assert.ok(checkStory(story).issues.some(({ kind, message }) => kind === 'schema' && message.includes('없는장면')));
  assert.ok(parseStory('# 시작\n[MVP수첩]').issues.some(({ severity, line }) => severity === 'error' && line === 2));
  assert.ok(parseStory('# 시작\n[눈맞춤: 0]').issues.length);
  assert.ok(parseStory('# 시작\n[작전타임: 15 | 아무거나]').issues.length);
});
