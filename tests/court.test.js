import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { choose, newGame, step } from '../js/engine/player.js';
import { effectResults } from '../js/editor/write/effect-library.js';
import { storyChars } from '../js/engine/summary.js';

test('코트 문법은 점수·노트 장·함께 재생할 소리 정보를 보존한다', () => {
  const p = parseStory('# 시작\n[소리: 배구공 탕 탕] [매니저 노트: 일지] 처음 | 다음\n[점수판: 우리 | 상대] 24-23 | 25:23\n[엔딩: 경기 끝]');
  assert.deepEqual(p.issues, []);
  const { story, errors } = prepareStory(p.story);
  assert.deepEqual(errors, []);
  const { blocks } = story.scenes[story.start];
  assert.deepEqual(blocks[0], { type: 'managerNote', title: '일지', pages: ['처음', '다음'], sfx: 'volleyball-bounce' });
  assert.equal(story.meta.hasSound, true);
  assert.deepEqual(blocks[1], { type: 'scoreboard', home: '우리', away: '상대', scores: ['24:23', '25:23'] });
  assert.equal(storyChars(story), 4);
});

test('잘못된 점수와 장을 알리고, 정확한 줄을 수정하도록 안내한다', () => {
  for (const line of ['[점수판: 팀 하나] 0:0', '[점수판] 100:23', '[매니저 노트: 일지] 첫 장 |',
    '[매니저 노트] 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9']) {
    const { issues } = parseStory('# 시작\n' + line + '\n[엔딩: 끝]');
    assert.equal(issues[0].line, 2, line);
  }
});

test('두 카드에서 각각 계속해야 다음 블록으로 가며 저장 경로가 남는다', () => {
  const { story } = prepareStory(parseStory('# 시작\n[매니저노트] 오늘의 기록\n[점수판] 23:23 | 24:23\n[엔딩: 끝]').story);
  let game = newGame(story);
  for (const [index, type] of ['managerNote', 'scoreboard'].entries()) {
    const r = step(story, game);
    assert.equal(r.block.type, type);
    assert.equal(r.game.index, index);
    game = choose(story, r.game, index, 0).game;
    assert.deepEqual(game.trail.at(-1), { index, option: 0 });
  }
  assert.equal(step(story, game).block.type, 'ending');
});

test('보관함에서 배구를 검색하면 네 가지 경기 양식을 찾고, 단톡과 개인톡을 별개 방으로 읽는다', () => {
  const effects = effectResults('home', '배구');
  for (const id of ['paper:managerNote', 'device:scoreboard', 'flow:courtLook', 'talk:teamChat']) {
    assert.ok(effects.some((row) => row.id === id), id);
  }
  const form = effects.find(({ id }) => id === 'talk:teamChat').forms[0];
  const parsed = parseStory(['# 시작', ...form.lines].join('\n'));
  const blocks = Object.values(parsed.story.scenes).flatMap((scene) => scene.blocks);
  assert.deepEqual(blocks.filter(({ type }) => type === 'messenger').map(({ room }) => room), ['배구부 단톡', '동급생']);
  const choice = blocks.find(({ type }) => type === 'choice');
  assert.equal(choice.options.length, 2);
});

test('타임아웃과 시합 종료는 서로 다른 휘슬, 테이핑은 고른 부위와 마지막 문구를 사용한다', () => {
  const p = parseStory('# 시작\n[타임아웃] 벤치로\n[테이핑: 검지] 괜찮아?\n[시합 종료]\n[엔딩: 끝]');
  assert.deepEqual(p.issues, []);
  const { story, errors } = prepareStory(p.story);
  assert.deepEqual(errors, []);
  const blocks = story.scenes[story.start].blocks;
  assert.deepEqual(blocks.slice(0, 3), [
    { type: 'courtCall', style: 'timeout', text: '벤치로', sfx: 'court-timeout' },
    { type: 'courtTaping', target: 'index', text: '괜찮아?' },
    { type: 'courtCall', style: 'end', text: '', sfx: 'court-match-end' },
  ]);
  assert.equal(story.meta.hasSound, true);
  const cue = step(story, newGame(story));
  const tape = step(story, cue.game);
  assert.equal(tape.game.index, 1);
  const finishTape = choose(story, tape.game, 1, 0).game;
  assert.equal(step(story, finishTape).block.style, 'end');
  assert.equal(parseStory('# 시작\n[테이핑: 무릎]').issues[0].line, 2);
});

test('직접 점수 올리기 문법은 시작 점수와 목표를 JSON 형식 그대로 보존한다', () => {
  const p = parseStory('# 시작\n[점수판: 카라스노 | 아오바죠사이] 24:24 -> 25\n[엔딩: 경기 끝]');
  assert.deepEqual(p.issues, []);
  const { story, errors } = prepareStory(p.story);
  assert.deepEqual(errors, []);
  assert.equal(story.meta.hasSound, true);
  assert.deepEqual(story.scenes[story.start].blocks[0], {
    type: 'scoreboard', homeName: '카라스노', awayName: '아오바죠사이', home: 24, away: 24, targetHome: 25,
  });
  assert.equal(parseStory('# 시작\n[점수판] 24:24 → 24').issues[0].line, 2);
});

test('[점수판: 우리 | 상대 | 자동]은 점수가 저절로 넘어가는 실시간 점수판이 된다', async () => {
  const { parseStory } = await import('../js/editor/parser.js');
  const { prepareStory } = await import('../js/engine/story.js');
  const p = parseStory(`# 경기
[점수판: 네코마 | 카라스노 | 자동] 21:23 | 21:24 | 21:25
[점수판: 네코마 | 카라스노 | 자동 2.5초] 0:0 | 1:0
[점수판: 네코마 | 카라스노 | 자동 9초] 0:0 | 1:0
[점수판: 네코마 | 카라스노] 0:0 | 1:0
[엔딩: 끝]`);
  const [a, b, c, d] = p.story.scenes[Object.keys(p.story.scenes)[0]].blocks;
  assert.deepEqual([a.home, a.away, a.scores, a.auto], ['네코마', '카라스노', ['21:23', '21:24', '21:25'], 1600]);
  assert.equal(b.auto, 2500);
  assert.equal(c.auto, 1600, '범위를 넘으면 기본값');
  assert.ok(p.issues.some((i) => /0.6초~5초/.test(i.message)));
  assert.equal(d.auto, undefined);
  const raw = { ...p.story, scenes: { s: { blocks: [{ type: 'scoreboard', home: 'a', away: 'b', scores: ['1:0'], auto: 99999 }, { type: 'ending', endingId: Object.keys(p.story.endings)[0] }] } }, start: 's' };
  assert.equal(prepareStory(raw).story.scenes.s.blocks[0].auto, 5000);
  const { puzzleCopyLines } = await import('../js/editor/write/puzzle-copy.js');
  assert.deepEqual(puzzleCopyLines('device:scoreboard', { home: '네코마', away: '카라스노', scores: '24:24\n24:25', auto: true }),
    ['[점수판: 네코마 | 카라스노 | 자동] 24:24 | 24:25']);
});
