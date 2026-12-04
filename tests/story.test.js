import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepareStory, CURRENT_SCHEMA_VERSION } from '../js/engine/story.js';

const minimal = () => ({
  schemaVersion: 1,
  meta: { id: 'test', title: '테스트' },
  start: 'a',
  scenes: { a: { blocks: [{ type: 'narration', text: '안녕' }] } },
});

test('최소한의 작품이 열린다', () => {
  const { story, errors } = prepareStory(minimal());
  assert.deepEqual(errors, []);
  assert.equal(story.meta.theme, 'default');
  assert.deepEqual(story.variables, {});
});

test('JSON이 아니거나 시작 장면이 없으면 에러', () => {
  assert.ok(prepareStory(null).errors.length);
  const s = minimal();
  s.start = 'zzz';
  assert.ok(prepareStory(s).errors.length);
});

test('schemaVersion이 없으면 1로 보고 경고', () => {
  const s = minimal();
  delete s.schemaVersion;
  const r = prepareStory(s);
  assert.equal(r.story.schemaVersion, CURRENT_SCHEMA_VERSION, '1로 본 뒤 지금 버전으로 변환');
  assert.ok(r.warnings.some((w) => w.includes('schemaVersion')));
});

test('더 새로운 버전 작품도 일단 열리고 경고만 한다', () => {
  const s = minimal();
  s.schemaVersion = CURRENT_SCHEMA_VERSION + 1;
  s.scenes.a.blocks.push({ type: 'hologram-call', apps: [] }); // 미래 블록
  const r = prepareStory(s);
  assert.ok(r.story);
  assert.ok(r.warnings.some((w) => w.includes('hologram-call')));
});

test('없는 장면·변수·캐릭터·엔딩을 찾아 경고한다', () => {
  const s = minimal();
  s.scenes.a.blocks.push(
    { type: 'dialogue', character: 'ghost', text: '...' },
    { type: 'choice', options: [{ text: 'x', goto: 'nowhere', if: { flag: 'nope' }, effects: [{ add: 'love', value: 1 }] }] },
    { type: 'ending', endingId: 'e404' },
  );
  const w = prepareStory(s).warnings.join('\n');
  assert.match(w, /ghost/);
  assert.match(w, /nowhere/);
  assert.match(w, /nope/);
  assert.match(w, /love/);
  assert.match(w, /e404/);
});

test('잘못된 색·테마는 안전한 기본값으로 바꾼다', () => {
  const s = minimal();
  s.meta.theme = 'hacker';
  s.characters = { a: { name: 'A', color: 'red; background:url(x)' } };
  const { story } = prepareStory(s);
  assert.equal(story.meta.theme, 'default');
  assert.equal(story.characters.a.color, '#8a8a9a');
});

test('작품 id에서 위험한 글자를 지운다', () => {
  const s = minimal();
  s.meta.id = '../evil id';
  assert.equal(prepareStory(s).story.meta.id, 'evilid');
});

test('원본 객체는 바뀌지 않는다', () => {
  const s = minimal();
  prepareStory(s);
  assert.equal(s.meta.theme, undefined);
});

test('1버전 작품은 지금 버전으로 자동 변환된다 (경고 없음)', () => {
  const r = prepareStory(minimal());
  assert.equal(r.story.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.deepEqual(r.warnings, []);
});

test('장면 이동 블록의 가는 곳 검사', () => {
  const s = minimal();
  s.scenes.a.blocks.push({ type: 'goto', scene: '' }, { type: 'goto', scene: 'nowhere' });
  const w = prepareStory(s).warnings.join('\n');
  assert.match(w, /비어 있어요/);
  assert.match(w, /nowhere/);
});

test('메신저 이름이 비어 있으면 캐릭터 이름을 쓴다', () => {
  const s = minimal();
  s.characters = { a: { name: '하루', messengerName: '' } };
  assert.equal(prepareStory(s).story.characters.a.messengerName, '하루');
});
