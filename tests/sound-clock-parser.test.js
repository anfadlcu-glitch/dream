import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { checkStory } from '../js/engine/check.js';
import { newGame, step, choose, visibleOptions } from '../js/engine/player.js';
import { prepareStory } from '../js/engine/story.js';
import { SOUND_EFFECTS } from '../js/engine/sound-names.js';

test('소리 12종과 4종 영문 명칭은 원고와 JSON에서 같은 합성음을 사용한다', () => {
  const all = [...SOUND_EFFECTS.map(({ label, id }) => [label, id]), ['footstep', 'heavy-step'], ['발소리','heavy-step'], ['셔터', 'shutter'], ['shutter','shutter'], ['심장','heartbeat'], ['heartbeat','heartbeat'], ['knock','knock']];
  const parsed = parseStory(all.map(([name]) => `[소리: ${name}]`).join('\n'));
  assert.deepEqual(parsed.issues, []);
  const { story, warnings } = prepareStory(parsed.story);
  assert.deepEqual(warnings, []);
  assert.deepEqual(story.scenes.s1.blocks.slice(0,-1).map(({ type, sfx }) => [type, sfx]), all.map(([, id]) => ['sound', id]));
  assert.equal(story.meta.hasSound, true);
});

test('글자 연출과 소리를 순서 상관없이 같은 문단에 보존한다', () => {
  const parsed = parseStory('발밑이 차가웠다.\n[소리: 노크] 똑. 똑. 똑.\n손을 뻗었다.\n[소리: 심장] [피] 아직 있다.\n[타자] [소리: 철컥] 열렸다.\n[글리치: 강함] [소리: 지직] 화면.');
  assert.deepEqual(parsed.issues, []);
  assert.deepEqual(parsed.story.scenes.s1.blocks.slice(0,-1), [
    { type:'narration', text:'발밑이 차가웠다.' },
    { type:'narration', text:'똑. 똑. 똑.', sfx:'knock' },
    { type:'narration', text:'손을 뻗었다.' },
    { type:'narration', text:'아직 있다.', fx:'blood', sfx:'heartbeat' },
    { type:'narration', text:'열렸다.', fx:'type', sfx:'latch' },
    { type:'narration', text:'화면.', fx:'glitch', strength:'strong', sfx:'static' },
  ]);
});

test('나쁜 소리 이름은 문장을 지우지 않고 알린다', () => {
  const parsed = parseStory('[소리: 우왕] 이 글자는 남긴다.');
  assert.equal(parsed.issues[0].severity, 'warning');
  assert.deepEqual(parsed.story.scenes.s1.blocks[0], { type:'narration', text:'이 글자는 남긴다.' });
});

test('폰 시계 시간/날짜/상태를 보존하며 닫으면 다음 지문으로 진행한다', () => {
  const parsed = parseStory('[시계: 01:14 | 12월 5일 토요일 | 배터리 3%]\n다음 지문\n[시계: 23:59]\n[엔딩: 새벽]');
  assert.deepEqual(parsed.issues, []);
  const { story, errors, warnings } = prepareStory(parsed.story);
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
  assert.equal(story.meta.hasSound, false);
  const game = newGame(story);
  const first = step(story, game);
  assert.deepEqual(first.block, {type:'clock',time:'01:14',date:'12월 5일 토요일',status:'배터리 3%'});
  assert.equal(visibleOptions(first.block, first.game.vars).length, 1);
  const after = step(story, choose(story, first.game, first.index, 0).game);
  assert.equal(after.block.text, '다음 지문');
  assert.deepEqual(step(story, after.game).block, {type:'clock',time:'23:59'});
  assert.deepEqual(checkStory(story).issues, []);
});

test('시간 오류는 발행을 막고 다음 지문은 보존한다', () => {
  const parsed = parseStory('[시계: 24:07]\n[시계: 12:60]\n[시계] 뒤에 남는 본문');
  assert.deepEqual(parsed.issues.map((i) => i.severity), ['error','error','error']);
  assert.equal(parsed.story.scenes.s1.blocks[0].text, '뒤에 남는 본문');
});
