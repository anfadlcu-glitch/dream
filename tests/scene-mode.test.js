import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory, INLINE_SCREEN_EFFECTS } from '../js/engine/story.js';
import { newGame, step } from '../js/engine/player.js';
import { sceneDarkFromTrail, showSceneDark } from '../js/engine/scene-mode.js';
import { EFFECTS, shelfFor } from '../js/editor/write/effect-library.js';

const isDark = (story, game) => sceneDarkFromTrail(story.scenes[game.sceneId].blocks, game.trail);

test('장면 다크와 원래 모드로: 메뉴에 노출, 단독 블록으로 삽입되며 원고는 그대로', () => {
  const draft = '# 복도\n[장면 다크]\n복도에 섰다.\n\n[화면: 원래 모드로] 밖으로 나왔다.\n[엔딩: 귀가]';
  const parsed = parseStory(draft);
  assert.deepEqual(parsed.issues, []);
  const { story, errors } = prepareStory(parsed.story);
  assert.deepEqual(errors, []);
  const blocks = story.scenes[story.start].blocks;
  assert.deepEqual(blocks.map(b => b.effect ?? b.text ?? b.type), ['scene-dark', '복도에 섰다.', 'scene-mode-reset', '밖으로 나왔다.', 'ending']);
  for (const [id, label] of [['scene-dark','장면 다크'], ['scene-mode-reset','원래 모드로']]) {
    const card = EFFECTS.find(item => item.id === 'screen:' + id);
    assert.equal(shelfFor(card), 'visual');
    assert.deepEqual(card.forms[0].lines, ['[' + label + ']']);
    assert.equal(INLINE_SCREEN_EFFECTS.includes(id), false);
  }
});

test('이어 읽기는 실제로 지나온 블록만 복원하고 다른 장면에 넘어가면 해제한다', () => {
  const { story } = prepareStory(parseStory('# 복도\n[장면 다크]\n복도에 섰다.\n\n# 밖\n밖이다.\n[엔딩: 귀가]').story);
  let game = newGame(story);
  assert.equal(isDark(story, game), false);
  game = step(story, game).game;
  assert.equal(isDark(story, game), true);
  game = step(story, game).game;
  assert.equal(isDark(story, JSON.parse(JSON.stringify(game))), true);
  const moved = step(story, game);
  assert.equal(moved.kind, 'scene');
  assert.equal(isDark(story, moved.game), false);
});

test('원래 모드로 이후의 저장은 다크를 복원하지 않고 효과 끄기와 한번에 보기를 존중', () => {
  const blocks = [{type:'effect',effect:'scene-dark'}, {type:'effect',effect:'scene-mode-reset'}];
  assert.equal(sceneDarkFromTrail(blocks, [{index:0},{index:1}]), false);
  assert.equal(sceneDarkFromTrail(blocks, [{index:1}]), false);
  assert.equal(showSceneDark(true, {reduceMotion:true}), false);
  assert.equal(showSceneDark(true, {readAll:true}), false);
  assert.equal(showSceneDark(true, {dark:false}), true);
});
