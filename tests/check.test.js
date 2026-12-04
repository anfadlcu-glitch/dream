import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkStory } from '../js/engine/check.js';

const kinds = (r) => r.issues.map((i) => i.kind).sort();

const base = () => ({
  schemaVersion: 2,
  meta: { id: 't' },
  start: 'a',
  variables: { love: { type: 'number', initial: 0 }, saw: { type: 'flag', initial: false } },
  characters: { h: { name: '하루' } },
  scenes: {
    a: {
      title: '시작',
      blocks: [
        { type: 'narration', text: '안녕' },
        { type: 'choice', options: [
          { text: '좋아', goto: 'b', effects: [{ add: 'love', value: 10 }] },
          { text: '싫어', goto: 'c' },
        ] },
      ],
    },
    b: { blocks: [{ type: 'ending', endingId: 'good' }] },
    c: { blocks: [{ type: 'ending', endingId: 'bad' }] },
  },
  endings: { good: { title: '굿' }, bad: { title: '배드' } },
});

test('문제없는 작품은 이슈 없음', () => {
  const r = checkStory(base());
  assert.deepEqual(r.issues, []);
  assert.deepEqual(r.stats.reachedEndings.sort(), ['bad', 'good']);
});

test('막다른 길을 찾는다', () => {
  const s = base();
  s.scenes.c.blocks = [{ type: 'narration', text: '끝?' }];
  const r = checkStory(s);
  assert.ok(kinds(r).includes('deadEnd'));
  assert.equal(r.issues.find((i) => i.kind === 'deadEnd').sceneId, 'c');
  assert.ok(kinds(r).includes('unusedEnding'), '배드 엔딩을 쓰는 곳이 사라짐');
});

test('연결 안 된 장면을 찾는다', () => {
  const s = base();
  s.scenes.lonely = { title: '외톨이', blocks: [{ type: 'ending', endingId: 'good' }] };
  const r = checkStory(s);
  const issue = r.issues.find((i) => i.kind === 'unlinkedScene');
  assert.equal(issue.sceneId, 'lonely');
});

test('조건 때문에 도달 불가능한 엔딩·장면을 찾는다', () => {
  const s = base();
  s.scenes.a.blocks[1].options.push({ text: '비밀', goto: 'd', if: { var: 'love', op: '>=', value: 999 } });
  s.scenes.d = { title: '비밀', blocks: [{ type: 'ending', endingId: 'secret' }] };
  s.endings.secret = { title: '비밀 엔딩' };
  const r = checkStory(s);
  assert.ok(kinds(r).includes('unreachableScene'));
  assert.ok(kinds(r).includes('unreachableEnding'));
});

test('고를 선택지가 없는 경우를 찾는다', () => {
  const s = base();
  s.scenes.a.blocks[1].options = [{ text: '비밀', goto: 'b', if: { flag: 'saw' } }];
  const r = checkStory(s);
  assert.ok(kinds(r).includes('noChoice'));
});

test('빈칸(말하는 사람 없음, 빈 글, 빈 선택지)', () => {
  const s = base();
  s.scenes.a.blocks.unshift({ type: 'dialogue', character: '', text: '' }, { type: 'choice', options: [] });
  const k = kinds(checkStory(s));
  assert.ok(k.includes('noSpeaker'));
  assert.ok(k.includes('emptyText'));
  assert.ok(k.includes('emptyChoice'));
});

test('장면 이동 블록과 반복(루프)이 있어도 끝난다', () => {
  const s = base();
  // c에서 다시 a로 돌아가는 루프
  s.scenes.c.blocks = [
    { type: 'goto', scene: 'b', if: { var: 'love', op: '>=', value: 10 } },
    { type: 'choice', options: [{ text: '다시', goto: 'a', effects: [{ add: 'love', value: 5 }] }] },
  ];
  delete s.endings.bad;
  const r = checkStory(s);
  assert.deepEqual(r.issues, []);
  assert.equal(r.stats.truncated, false);
});

test('작품을 열 수 없으면 fatal', () => {
  const r = checkStory({ scenes: {} });
  assert.equal(r.issues[0].level, 'error');
  assert.equal(r.stats, null);
});

test('샘플 작품은 깨끗하다', () => {
  const raw = JSON.parse(readFileSync(new URL('../stories/sample.json', import.meta.url), 'utf8'));
  const r = checkStory(raw);
  assert.deepEqual(r.issues, []);
  assert.equal(r.stats.reachedEndings.length, 5);
});
