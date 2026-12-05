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
