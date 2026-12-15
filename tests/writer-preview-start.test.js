import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { applyPreviewLocation, previewLocation } from '../js/editor/write/preview-start.js';
import { newGame, step } from '../js/engine/player.js';

const sample = (text, needle) => {
  const parsed = parseStory(text);
  const ready = structuredClone(parsed.story);
  const game = newGame(ready);
  const at = previewLocation(parsed, text, text.indexOf(needle));
  assert.ok(applyPreviewLocation(ready, game, at));
  return { ready, game, at, original: parsed.story };
};

test('시작 지점은 장면 첫 줄이 아니라, 원고에서 고른 문장 앞부분', () => {
  const raw = '# 1장\n다른 장면.\n# 2장\n앞 줄.\n첫 문장이다. 잠금장치는 고장 났다. 마지막 문장.\n후속 문장.';
  const { ready, game, original } = sample(raw, '고장');
  assert.equal(game.sceneId, 's2');
  assert.equal(step(ready, game).block.text, '잠금장치는 고장 났다. 마지막 문장.\n후속 문장.');
  assert.equal(original.scenes.s2.blocks[0].text, '앞 줄.\n첫 문장이다. 잠금장치는 고장 났다. 마지막 문장.\n후속 문장.');
  assert.equal(Object.hasOwn(original, 'sourceAnchors'), false);
});

test('선택한 말풍선부터 보여 주되 방 이름은 그대로', () => {
  const raw = '[카톡: 해원]\n@해원: 왔어?\n@나: 지금 도착했어.\n@해원: 들어오지 마.';
  const {ready,game} = sample(raw, '도착');
  const {block} = step(ready, game);
  assert.equal(block.room, '해원');
  assert.deepEqual(block.messages.map(x => x.text), ['지금 도착했어.', '들어오지 마.']);
});

test('선택지 묶음과 애니메이션은 쪼개지 않는다', () => {
  let x = sample('[소리: 노크] 똑. 똑. 똑.\n? 연다\n? 닫는다', '닫는다');
  assert.deepEqual(step(x.ready,x.game).block.options.map(a=>a.text), ['연다','닫는다']);
  x = sample('[소리: 노크] 똑. 똑. 똑.','똑. 똑.');
  assert.equal(step(x.ready,x.game).block.sfx, 'knock');
  assert.equal(step(x.ready,x.game).block.text, '똑. 똑. 똑.');
});

test('조건부 문장도 프리뷰로 열고 원고의 조건은 건드리지 않는다', () => {
  const x = sample('[기억: 열쇠 = 아니오]\n[조건: 열쇠] 닫혀 있다. 열쇠가 보인다.','보인다');
  assert.ok(x.original.scenes.s1.blocks[1].if);
  assert.equal(step(x.ready, x.game).block.text, '열쇠가 보인다.');
  assert.ok(!step(x.ready, x.game).block.if);
});

test('커서 앞에 붙인 화면 전환과 소리 큐부터 같은 순서로 미리보기', () => {
  const raw = '# 복도\n앞 내용.\n\n[전환: 눈뜨기]\n[소리: 물방울]\n낯선 천장이 보였다.';
  const { ready, game, at, original } = sample(raw, '천장이');
  assert.equal(game.index, 1);
  assert.equal(at.index, 3);
  const cut = step(ready, game);
  const sound = step(ready, cut.game);
  const text = step(ready, sound.game);
  assert.equal(cut.block.style, 'eyelids');
  assert.equal(sound.block.sfx, 'water-drop');
  assert.equal(text.block.text, '낯선 천장이 보였다.');
  assert.equal(original.scenes.s1.blocks[0].text, '앞 내용.');
  assert.equal(sample(raw, '물방울').at.index, 2, 'standalone cue is selectable directly');
});

test('다른 갈래의 효과나 이전 장면의 소리는 끌어오지 않음', () => {
  const raw = '# 이전\n[소리: 노크]\n# 목표\n[기억: 허락 = 아니오]\n[조건: 허락] [전환: 잔상]\n그냥 텅 비었다.';
  const {ready, game} = sample(raw, '텅');
  assert.equal(game.sceneId, 's2');
  assert.equal(step(ready, game).block.text, '그냥 텅 비었다.');
});

test('블록부터 미리보기는 말풍선 전체와 이어지는 블록을 유지한다', () => {
  const raw = '이전 블록.\n\n[카톡: 해원]\n@해원: 왔어?\n@나: 지금 도착했어.\n\n이어서 나오는 지문.';
  const { story } = parseStory(raw);
  const ready = structuredClone(story);
  const game = newGame(ready);
  const sceneId = ready.start;
  const index = ready.scenes[sceneId].blocks.findIndex((b) => b.type === 'messenger');
  assert.ok(index > 0);
  assert.ok(applyPreviewLocation(ready, game, { sceneId, index }));
  const open = step(ready, game);
  assert.deepEqual(open.block.messages.map((m) => m.text), ['왔어?', '지금 도착했어.']);
  assert.equal(step(ready, open.game).block.text, '이어서 나오는 지문.');
});
