import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLOCK_TYPES } from '../js/engine/story.js';
import {
  createEmptyStory, newBlock, BLOCK_LABELS, moveItem, addScene, removeScene, sceneUsage, uniqueId,
  addCharacter, removeCharacter, characterUsage, addAffection, variableUsage, addEnding, endingUsage,
} from '../js/editor/model.js';
import { prepareStory } from '../js/engine/story.js';

test('새 작품은 바로 열 수 있는 올바른 작품', () => {
  const { story, errors } = prepareStory(createEmptyStory('w1'));
  assert.deepEqual(errors, []);
  assert.equal(story.meta.id, 'w1');
});

test('uniqueId는 겹치지 않는 번호를 준다', () => {
  assert.equal(uniqueId('scene', { scene1: 1, scene2: 1 }), 'scene3');
  assert.equal(uniqueId('scene', { scene2: 1 }), 'scene1');
});

test('모든 블록 종류를 만들 수 있다', () => {
  const s = createEmptyStory();
  for (const t of Object.keys(BLOCK_LABELS)) {
    assert.equal(newBlock(t, s).type, t);
  }
  assert.deepEqual(Object.keys(BLOCK_LABELS).sort(), [...BLOCK_TYPES].sort(), '엔진이 아는 블록은 모두 에디터에서 만들 수 있다');
  assert.throws(() => newBlock('zzz', s));
});

test('순서 바꾸기', () => {
  const list = ['a', 'b', 'c'];
  assert.equal(moveItem(list, 0, 1), true);
  assert.deepEqual(list, ['b', 'a', 'c']);
  assert.equal(moveItem(list, 0, -1), false, '맨 위에서 더 위로는 못 감');
  assert.equal(moveItem(list, 2, 3), false);
});

test('장면 삭제 시 그 장면으로 가던 연결을 비운다', () => {
  const s = createEmptyStory();
  const b = addScene(s, '두 번째');
  s.scenes.scene1.next = b;
  s.scenes.scene1.blocks.push({ type: 'choice', options: [{ text: 'x', goto: b }] }, { type: 'goto', scene: b });
  assert.equal(sceneUsage(s, b).length, 3);
  removeScene(s, b);
  assert.equal(s.scenes[b], undefined);
  assert.equal(s.scenes.scene1.next, undefined);
  assert.equal(s.scenes.scene1.blocks[1].options[0].goto, '');
  assert.equal(s.scenes.scene1.blocks[2].scene, '');
});

test('전화 거절·정답 입력의 갈림길도 장면 사용처로 세고, 장면을 지우면 비운다', () => {
  const s = createEmptyStory();
  const b = addScene(s, '두 번째');
  s.scenes.scene1.blocks.push(
    { type: 'call', from: 'h', lines: [], decline: { goto: b } },
    { type: 'input', answers: ['a'], correct: { goto: b }, wrong: { goto: b, effects: [] } },
  );
  assert.equal(sceneUsage(s, b).length, 3);
  removeScene(s, b);
  assert.equal(s.scenes.scene1.blocks[1].decline.goto, undefined);
  assert.equal(s.scenes.scene1.blocks[2].correct.goto, undefined);
  assert.deepEqual(s.scenes.scene1.blocks[2].wrong, { effects: [] });
});

test('마지막 남은 장면은 지울 수 없고, 시작 장면을 지우면 다른 장면이 시작이 된다', () => {
  const s = createEmptyStory();
  assert.equal(removeScene(s, 'scene1'), false);
  const b = addScene(s);
  removeScene(s, 'scene1');
  assert.equal(s.start, b);
});

test('캐릭터 추가·사용처·삭제', () => {
  const s = createEmptyStory();
  const id = addCharacter(s, '하루');
  s.scenes.scene1.blocks.push({ type: 'dialogue', character: id, text: '안녕' });
  addAffection(s, id);
  assert.equal(characterUsage(s, id), 2);
  removeCharacter(s, id);
  assert.equal(s.scenes.scene1.blocks[1].character, '');
  assert.equal(Object.values(s.variables)[0].character, undefined);
});

test('변수 사용처 세기 (조건, 효과, {$변수})', () => {
  const s = createEmptyStory();
  s.variables.var1 = { type: 'number', initial: 0 };
  s.scenes.scene1.blocks.push(
    { type: 'narration', text: '{$var1}', if: { var: 'var1', op: '>=', value: 1 } },
    { type: 'choice', options: [{ text: 'a', effects: [{ add: 'var1', value: 1 }] }] },
  );
  assert.equal(variableUsage(s, 'var1'), 3);
  assert.equal(variableUsage(s, 'var2'), 0);
});

test('엔딩 추가와 사용처', () => {
  const s = createEmptyStory();
  const e = addEnding(s, '해피');
  s.scenes.scene1.blocks.push({ type: 'ending', endingId: e });
  assert.equal(endingUsage(s, e), 1);
});

test('장르를 고르면 추천 블록이 먼저, 나머지는 「모두 보기」에 (빠지거나 겹치는 블록 없음)', async () => {
  const { blockMenu, GENRE_INFO, BASIC_BLOCKS } = await import('../js/editor/model.js');
  const { GENRES } = await import('../js/engine/story.js');
  assert.deepEqual(Object.keys(GENRE_INFO).sort(), [...GENRES].sort());
  for (const genre of GENRES) {
    const m = blockMenu(genre);
    const all = [...m.basic, ...m.recommended, ...m.others];
    assert.equal(new Set(all).size, all.length, genre);
    assert.deepEqual([...all].sort(), Object.keys(BLOCK_LABELS).sort(), genre);
  }
  assert.ok(blockMenu('thriller').recommended.includes('investigate'));
  assert.deepEqual(blockMenu('free').recommended, []);
  assert.ok(BASIC_BLOCKS.includes('narration'));
});

test('새 작품: 장르와 추천 테마가 들어가고, 단서 블록 종류가 장르를 따른다', () => {
  const s = createEmptyStory('x', 'horror');
  assert.equal(s.meta.genre, 'horror');
  assert.equal(s.meta.theme, 'horror');
  assert.equal(newBlock('item', s).kind, 'clue');
  assert.equal(createEmptyStory('y', 'zzz').meta.genre, 'free');
  assert.deepEqual(prepareStory(s).errors, []);
});

test('주사위·연타의 성공/실패 갈래도 장면 사용처로 세고, 장면을 지우면 비운다', () => {
  const s = createEmptyStory();
  const b = addScene(s, '두 번째');
  s.scenes.scene1.blocks.push({ type: 'dice', success: { goto: b }, fail: {} }, { type: 'qte', success: {}, fail: { goto: b } });
  assert.equal(sceneUsage(s, b).length, 2);
  removeScene(s, b);
  assert.equal(s.scenes.scene1.blocks[1].success.goto, undefined);
  assert.equal(s.scenes.scene1.blocks[2].fail.goto, undefined);
});

test('감정과 경기 블록의 결과·MVP 후보를 지우기 전에 연결을 알려 준다', () => {
  const work = createEmptyStory();
  const target = addScene(work, '기록실');
  const blocks = ['eyecontact', 'windowdraw', 'bench', 'catchball', 'mvpnote'].map((type) => newBlock(type, work));
  for (const block of blocks) {
    if (block.success) block.success.goto = target;
    if (block.fail) block.fail.goto = target;
    if (block.options) block.options.push({ text:'후보', goto:target });
  }
  work.scenes[work.start].blocks = blocks;
  assert.equal(sceneUsage(work, target).length, 8);
  assert.ok(sceneUsage(work, target).some((item) => item.includes('MVP 후보')));
  assert.equal(removeScene(work, target), true);
  for (const block of blocks) {
    assert.ok(!block.success?.goto);
    assert.ok(!block.fail?.goto);
    assert.ok(!block.options?.[0].goto);
  }
});

test('고급 편집에서 앱 화면 블록(중고거래·DM·스토리·배달·안내문)도 직접 고칠 수 있다', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../js/editor/views/blocks.js', import.meta.url), 'utf8');
  const registry = source.match(/const editors = \{([\s\S]*?)\n  \};/)?.[1] ?? '';
  for (const type of ['market', 'dm', 'story', 'delivery', 'poster']) {
    assert.match(registry, new RegExp(`\\b${type}:`), `${type} 편집칸`);
  }
  assert.doesNotMatch(source, /추가 도구에서 고쳐요/);
});
