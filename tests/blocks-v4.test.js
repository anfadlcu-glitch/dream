// 4버전에서 새로 생긴 것: 장르, 단서·아이템(수첩), 조사하기, 주사위, 연타(QTE), 게이지 등
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareStory, GENRES, BLOCK_TYPES, EFFECTS, MOODS, CURRENT_SCHEMA_VERSION } from '../js/engine/story.js';
import { newGame, step, choose, visibleOptions, rollDice, PAUSING_BLOCKS } from '../js/engine/player.js';
import { checkStory } from '../js/engine/check.js';
import { loadSlot } from '../js/engine/saves.js';
import { createStorage } from '../js/engine/storage.js';

const base = (blocks, extra = {}) => ({
  schemaVersion: 4,
  meta: { id: 't', genre: 'thriller' },
  start: 'a',
  variables: { found: { type: 'flag', initial: false }, hp: { type: 'number', initial: 10 } },
  characters: { h: { name: '하루' } },
  scenes: { a: { blocks: [...blocks, { type: 'ending', endingId: 'e' }] }, ...extra },
  endings: { e: { title: '끝' }, bad: { title: '배드' } },
});

test('장르: 정해진 값만, 모르면 자유(free)', () => {
  assert.equal(prepareStory(base([])).story.meta.genre, 'thriller');
  const s = base([]);
  s.meta.genre = 'hack';
  assert.equal(prepareStory(s).story.meta.genre, 'free');
  assert.ok(GENRES.includes('romance') && GENRES.includes('horror'));
});

test('예전(3버전) 작품도 4버전으로 그대로 열린다', () => {
  const s = base([]);
  s.schemaVersion = 3;
  delete s.meta.genre;
  const r = prepareStory(s);
  assert.equal(r.story.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(r.story.meta.genre, 'free');
  assert.deepEqual(r.warnings, []);
});

test('단서 블록: 수첩에 들어가고, 변수 바꾸기가 적용되고, 같은 이름은 한 번만', () => {
  const { story } = prepareStory(base([
    { type: 'item', kind: 'clue', name: '피 묻은 손수건', effects: [{ set: 'found', value: true }] },
    { type: 'item', kind: 'clue', name: '피 묻은 손수건' },
  ]));
  const r1 = step(story, newGame(story));
  assert.deepEqual(r1.game.items, [{ kind: 'clue', name: '피 묻은 손수건' }]);
  assert.equal(r1.game.vars.found, true);
  assert.equal(r1.changes.length, 1);
  const r2 = step(story, r1.game);
  assert.equal(r2.game.items.length, 1);
});

test('예전 세이브에 수첩이 없어도 빈 수첩으로 불러온다', () => {
  const storage = createStorage({ backend: null });
  storage.set('save:t:0', { format: 1, game: { sceneId: 'a', index: 0, vars: {}, trail: [] } });
  assert.deepEqual(loadSlot(storage, 't', 0).game.items, []);
});

test('조사하기: 다 조사하기 전에는 멈춰 있고, 끝내면 조사한 곳의 변수 바꾸기가 한꺼번에 적용', () => {
  const { story } = prepareStory(base([{ type: 'investigate', prompt: '방을 조사하자', spots: [
    { name: '책상', text: '서랍이 잠겨 있다.' },
    { name: '침대 밑', text: '열쇠!', effects: [{ set: 'found', value: true }] },
  ] }]));
  const r = step(story, newGame(story));
  assert.equal(r.block.type, 'investigate');
  assert.equal(step(story, r.game).index, r.index, '멈춰 있음');
  const after = choose(story, r.game, r.index, 0);
  assert.equal(after.game.vars.found, true);
  assert.equal(step(story, after.game).block.type, 'ending');
});

test('주사위: 확률대로 성공/실패, 범위 밖 확률은 1~99로', () => {
  assert.equal(rollDice({ chance: 30 }, () => 0.1), 0);
  assert.equal(rollDice({ chance: 30 }, () => 0.5), 1);
  const s = base([{ type: 'dice', chance: 500, success: {}, fail: { goto: 'b' } }], { b: { blocks: [{ type: 'ending', endingId: 'bad' }] } });
  const { story } = prepareStory(s);
  assert.equal(story.scenes.a.blocks[0].chance, 99);
});

test('주사위·연타: 성공(0)/실패(1) 두 갈래를 검사기가 모두 따라간다', () => {
  for (const type of ['dice', 'qte']) {
    const s = base([{ type, success: { effects: [{ add: 'hp', value: 5 }] }, fail: { goto: 'b', effects: [{ add: 'hp', value: -5 }] } }],
      { b: { blocks: [{ type: 'ending', endingId: 'bad' }] } });
    const { story } = prepareStory(s);
    const r = step(story, newGame(story));
    assert.deepEqual(visibleOptions(r.block, r.game.vars).map((o) => o.option.text), ['성공', '실패']);
    assert.equal(choose(story, r.game, 0, 0).game.vars.hp, 15);
    const fail = choose(story, r.game, 0, 1);
    assert.equal(fail.game.sceneId, 'b');
    const check = checkStory(s);
    assert.deepEqual(check.issues, [], type);
    assert.deepEqual(check.stats.reachedEndings.sort(), ['bad', 'e']);
  }
});

test('연타 횟수·시간은 정해진 범위로', () => {
  const { story } = prepareStory(base([{ type: 'qte', taps: 999, time: 0.1 }]));
  const b = story.scenes.a.blocks[0];
  assert.equal(b.taps, 30);
  assert.equal(b.time, 2);
});

test('빈칸 검사: 이름 없는 단서, 조사할 곳 없음, 게이지 변수 없음', () => {
  const r = checkStory(base([
    { type: 'item', name: '' },
    { type: 'investigate', spots: [] },
    { type: 'gauge' },
  ]));
  const kinds = r.issues.map((i) => i.kind);
  assert.ok(kinds.includes('emptyChoice'));
  assert.ok(kinds.filter((k) => k === 'emptyText').length >= 2);
});

test('없는 변수를 쓰는 게이지·단서는 경고', () => {
  const w = prepareStory(base([{ type: 'gauge', var: 'nope' }, { type: 'item', name: 'x', effects: [{ add: 'ghost', value: 1 }] }])).warnings.join('\n');
  assert.match(w, /nope/);
  assert.match(w, /ghost/);
});

test('목록: 새 블록·연출·분위기가 들어 있다', () => {
  for (const t of ['item', 'investigate', 'document', 'cctv', 'countdown', 'profile', 'gauge', 'calendar', 'location', 'search', 'dice', 'qte']) assert.ok(BLOCK_TYPES.includes(t), t);
  for (const e of ['static', 'siren', 'drip', 'blush', 'confetti']) assert.ok(EFFECTS.includes(e), e);
  for (const m of ['cold', 'fog', 'warm']) assert.ok(MOODS.includes(m), m);
  for (const t of ['investigate', 'dice', 'qte']) assert.ok(PAUSING_BLOCKS.includes(t));
});

test('스릴러 견본 작품은 깨끗하고 두 엔딩 모두 갈 수 있다', async () => {
  const { readFileSync } = await import('node:fs');
  const raw = JSON.parse(readFileSync(new URL('../stories/thriller.json', import.meta.url), 'utf8'));
  const r = checkStory(raw);
  assert.deepEqual(r.issues, []);
  assert.deepEqual(r.stats.reachedEndings.sort(), ['dark', 'truth']);
});

// ── 5버전 ──
test('운명 뽑기: 무게에 비례해서 뽑고, 조건이 안 맞는 결과는 빼고, 검사기는 모든 결과를 따라간다', async () => {
  const { drawRandom } = await import('../js/engine/player.js');
  const block = { type: 'random', options: [{ text: 'A', weight: 1 }, { text: 'B', weight: 3 }, { text: 'C', weight: 1, if: { flag: 'found' } }] };
  assert.equal(drawRandom(block, { found: false }, () => 0.1), 0);
  assert.equal(drawRandom(block, { found: false }, () => 0.5), 1);
  assert.equal(drawRandom(block, { found: false }, () => 0.99), 1, 'C는 조건이 안 맞아서 못 나옴');
  assert.equal(drawRandom(block, { found: true }, () => 0.99), 2);
  const s = base([{ type: 'random', options: [{ text: '길', weight: 2 }, { text: '흉', goto: 'b' }] }], { b: { blocks: [{ type: 'ending', endingId: 'bad' }] } });
  const r = checkStory(s);
  assert.deepEqual(r.issues, []);
  assert.deepEqual(r.stats.reachedEndings.sort(), ['bad', 'e']);
  assert.ok(PAUSING_BLOCKS.includes('random'));
});

test('선택지 모양·키패드·무게·퍼센트는 정해진 값만', () => {
  const { story } = prepareStory(base([
    { type: 'choice', style: 'hack', options: [{ text: 'x' }] },
    { type: 'choice', style: 'grid', options: [{ text: 'x' }] },
    { type: 'input', style: 'keypad', answers: ['1'] },
    { type: 'input', style: '<b>', answers: ['1'] },
    { type: 'random', options: [{ text: 'a', weight: 999 }, { text: 'b', weight: -3 }] },
    { type: 'poll', options: [{ text: 'a', percent: 150 }] },
  ]));
  const b = story.scenes.a.blocks;
  assert.equal(b[0].style, undefined);
  assert.equal(b[1].style, 'grid');
  assert.equal(b[2].style, 'keypad');
  assert.equal(b[3].style, undefined);
  assert.deepEqual(b[4].options.map((o) => o.weight), [100, 1]);
  assert.equal(b[5].options[0].percent, 100);
});

test('5버전 목록', () => {
  for (const t of ['random', 'email', 'voice', 'music', 'photo', 'receipt', 'timeline', 'poll', 'quote']) assert.ok(BLOCK_TYPES.includes(t), t);
  for (const e of ['stars', 'bubbles', 'flicker', 'quake', 'rewind']) assert.ok(EFFECTS.includes(e), e);
  for (const m of ['neon', 'snowy', 'deep']) assert.ok(MOODS.includes(m), m);
});

test('로맨스 견본 작품은 깨끗하고 두 엔딩 모두 갈 수 있다', async () => {
  const { readFileSync } = await import('node:fs');
  const raw = JSON.parse(readFileSync(new URL('../stories/romance.json', import.meta.url), 'utf8'));
  const r = checkStory(raw);
  assert.deepEqual(r.issues, []);
  assert.deepEqual(r.stats.reachedEndings.sort(), ['love', 'wait']);
});

test('시스템창 모양·색: 정해진 이름만 남고 모르는 값(임의 CSS 등)은 버림', async () => {
  const { prepareStory, SYSTEM_SKINS, SYSTEM_TINTS } = await import('../js/engine/story.js');
  assert.ok(SYSTEM_SKINS.includes('memo') && SYSTEM_SKINS.includes('game') && SYSTEM_SKINS.length >= 8);
  assert.ok(SYSTEM_TINTS.includes('pink') && SYSTEM_TINTS.length >= 8);
  const raw = {
    schemaVersion: 5, meta: { id: 't', title: 't' }, start: 's',
    scenes: { s: { blocks: [
      { type: 'system', text: 'a', skin: 'memo', tint: 'pink' },
      { type: 'system', text: 'b', skin: 'red; background:url(x)', tint: '#ff0000' },
    ] } },
  };
  const { story } = prepareStory(raw);
  const [a, b] = story.scenes.s.blocks;
  assert.equal(a.skin, 'memo');
  assert.equal(a.tint, 'pink');
  assert.equal(b.skin, undefined);
  assert.equal(b.tint, undefined);
});
