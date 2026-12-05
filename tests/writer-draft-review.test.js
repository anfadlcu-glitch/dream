import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { newGame } from '../js/engine/player.js';
import { applyPreviewRoute } from '../js/editor/write/preview-start.js';
import { lineRange, draftScenes, sceneAtCaret, sceneCards, reviewDraft } from '../js/editor/write/draft-review.js';

const draft = [
  '# 입구',
  '@해원: 아주 오래 기다렸어.',
  '@나: 혼자 왔어?',
  '@해원: 아니.',
  '? 문을 연다 -> #밖',
  '? 문을 닫는다 -> #안',
  '# 밖',
  '조명이 켜진다. '.repeat(32),
  '[엔딩: 도착]',
  '# 안',
  '조명이 꺼진다.',
  '[엔딩: 기다림]',
  '# 가지 못한 방',
  '비어 있는 방이었다.',
  '[엔딩: 단절]',
].join('\n');

test('원고를 펼치지 않아도 커서의 장면과 각 선택지의 실제 줄을 찾음', () => {
  const parsed = parseStory(draft);
  const scenes = draftScenes(parsed, draft);
  assert.deepEqual(scenes.map(({ name, line }) => [name, line]), [['입구', 1], ['밖', 7], ['안', 10], ['가지 못한 방', 13]]);
  assert.equal(sceneAtCaret(scenes, draft, lineRange(draft, 7).start).name, '밖');
  const cards = sceneCards(parsed, scenes[0].id);
  assert.equal(cards[0].label, '메신저 3개');
  assert.equal(cards[0].line, 2);
  assert.equal(cards[1].label, '선택지 2갈래');
  assert.deepEqual(cards[1].routes.map(({ line, name, dest }) => [line, name, dest]),
    [[5, '문을 연다', '밖'], [6, '문을 닫는다', '안']]);
  const source = '(머리말)\r\n😀 등불\r둘째';
  const { start, end } = lineRange(source, 2);
  assert.equal(source.slice(start, end), '😀 등불');
});

test('읽기 밀도·도달하지 못한 엔딩은 안내이고 엔진 오류만 차단 수에 포함', () => {
  const recommendation = reviewDraft(parseStory(draft), draft);
  assert.equal(recommendation.blocking, 0);
  assert.equal(recommendation.density[0].line, 8);
  assert.equal(recommendation.density[0].level, 'suggestion');
  assert.ok(recommendation.branching.some((item) => item.kind === 'unlinkedScene' && item.line === 13));
  assert.ok(recommendation.branching.some((item) => item.kind === 'unreachableEnding' && item.line === 15));
  const withError = parseStory(draft);
  withError.story.scenes[withError.story.start].blocks.push({ type: 'input', answer: '' });
  const review = reviewDraft(withError, draft);
  assert.equal(review.blocking, 1);
  assert.ok(review.syntax.some((item) => item.kind === 'noAnswer' && item.level === 'blocking'));
});

test('고른 갈래는 실제 분기 기억을 반영하되 원고와 발행 데이터를 바꾸지 않음', () => {
  const parsed = parseStory(draft);
  const sceneId = parsed.story.start;
  const card = sceneCards(parsed, sceneId).find((c) => c.routes.length);
  const block = parsed.story.scenes[sceneId].blocks[card.index];
  block.options[1].if = { flag: '이전_기억' };
  const before = structuredClone(parsed.story);
  const game = applyPreviewRoute(parsed.story, newGame(parsed.story), { ...card, optionIndex: 1 });
  assert.equal(parsed.story.scenes[game.sceneId].title, '안');
  assert.equal(game.vars[parsed.choices[1].flag], true);
  assert.equal(game.vars[parsed.choices[0].flag], false);
  assert.deepEqual(parsed.story, before);
  assert.equal(applyPreviewRoute(parsed.story, newGame(parsed.story), { ...card, optionIndex: 20 }), null);
});
