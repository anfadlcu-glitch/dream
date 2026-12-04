// 3버전에서 새로 생긴 것: 전화(받기/거절), SNS·편지·화면 연출 블록, 글 꾸미기, 테마
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareStory, cleanFormat, THEMES } from '../js/engine/story.js';
import { newGame, step, choose, visibleOptions } from '../js/engine/player.js';
import { checkStory } from '../js/engine/check.js';

const callStory = (decline) => ({
  schemaVersion: 3,
  start: 'a',
  variables: { love: { type: 'number', initial: 0 } },
  characters: { h: { name: '하루' } },
  scenes: {
    a: {
      blocks: [
        { type: 'call', from: 'h', lines: [{ from: 'h', text: '여보세요?' }, { from: 'me', text: '응' }], ...(decline ? { decline } : {}) },
        { type: 'ending', endingId: 'pick' },
      ],
    },
    hurt: { blocks: [{ type: 'ending', endingId: 'no' }] },
  },
  endings: { pick: { title: '받음' }, no: { title: '거절' } },
});

test('전화: 받기 전까지 멈춤, 받으면 다음 블록으로', () => {
  const { story } = prepareStory(callStory());
  const r = step(story, newGame(story));
  assert.equal(r.block.type, 'call');
  assert.equal(r.game.index, 0, '고르기 전에는 넘어가지 않음 (세이브해도 전화가 다시 옴)');
  assert.deepEqual(visibleOptions(r.block, r.game.vars).map((o) => o.option.text), ['받기'], '거절이 없으면 받기만');
  const after = choose(story, r.game, r.index, 0);
  assert.equal(step(story, after.game).block.type, 'ending');
});

test('전화 거절: 효과가 적용되고 정한 장면으로 이동', () => {
  const { story } = prepareStory(callStory({ effects: [{ add: 'love', value: -10 }], goto: 'hurt' }));
  const r = step(story, newGame(story));
  assert.deepEqual(visibleOptions(r.block, r.game.vars).map((o) => o.option.text), ['받기', '거절']);
  const after = choose(story, r.game, r.index, 1);
  assert.equal(after.game.vars.love, -10);
  assert.equal(after.game.sceneId, 'hurt');
  assert.equal(after.moved, true);
});

test('검사: 전화 거절 경로도 따라가서 엔딩을 찾음', () => {
  const r = checkStory(callStory({ goto: 'hurt' }));
  assert.deepEqual(r.stats.reachedEndings.sort(), ['no', 'pick']);
  assert.ok(!r.issues.some((i) => i.kind === 'unlinkedScene'), '거절로 가는 장면은 연결된 것으로 봄');
  const without = checkStory(callStory());
  assert.ok(without.issues.some((i) => i.kind === 'unlinkedScene'));
});

test('글 꾸미기: 정해진 값만 남기고 나머지(임의 CSS 등)는 버림', () => {
  assert.deepEqual(cleanFormat({ bold: true, size: 'large', tone: 'red', align: 'center' }), { bold: true, size: 'large', tone: 'red', align: 'center' });
  assert.deepEqual(cleanFormat({ bold: 'yes', size: '99px', tone: 'url(x)', style: 'color:red', italic: true }), { italic: true });
  assert.equal(cleanFormat({ size: 'huge' }), null);
  assert.equal(cleanFormat('bold'), null);
  const { story } = prepareStory({ ...callStory(), scenes: { a: { blocks: [{ type: 'narration', text: 'x', format: { css: 'evil', bold: true } }, { type: 'narration', text: 'y', format: { css: 1 } }] } } });
  assert.deepEqual(story.scenes.a.blocks[0].format, { bold: true });
  assert.equal(story.scenes.a.blocks[1].format, undefined);
});

test('새 블록 검사: 없는 캐릭터·없는 연출·빈 내용 경고', () => {
  const s = callStory();
  s.scenes.a.blocks.unshift(
    { type: 'sns', from: 'ghost', text: '' },
    { type: 'letter', style: 'diary', text: '' },
    { type: 'effect', effect: 'explode' },
    { type: 'effect', effect: 'bigtext', text: '' },
  );
  const { warnings } = prepareStory(s);
  assert.ok(warnings.some((w) => w.includes('"ghost"')));
  assert.ok(warnings.some((w) => w.includes('"explode"')));
  const kinds = checkStory(s).issues.filter((i) => i.kind === 'emptyText').length;
  assert.equal(kinds, 3, 'SNS·편지·큰 글씨가 비었음');
});

test('테마: 8개, 모르는 테마는 기본으로', () => {
  assert.equal(THEMES.length, 8);
  const { story } = prepareStory({ ...callStory(), meta: { theme: 'ocean' } });
  assert.equal(story.meta.theme, 'ocean');
  assert.equal(prepareStory({ ...callStory(), meta: { theme: 'hack' } }).story.meta.theme, 'default');
});

test('예전(2버전) 작품도 그대로 열림', () => {
  const r = prepareStory({ ...callStory(), schemaVersion: 2 });
  assert.equal(r.story.schemaVersion, 3);
  assert.equal(r.errors.length, 0);
});
