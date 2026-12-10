import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { checkStory } from '../js/engine/check.js';
import { step, newGame } from '../js/engine/player.js';
import { episodeList } from '../js/engine/summary.js';
import { withInstallmentMode } from '../js/engine/series.js';
import { autoSave, loadAuto } from '../js/engine/saves.js';
import { buildWorkRow } from '../js/platform/validate.js';

const text = '# 우산\n첫 번째 화의 지문입니다.\n\n# 비 오는 날\n두 번째 화의 지문입니다.';
const source = (value = text) => parseStory(value, { title: '우산 아래' }).story;
const serial = (value, mode = 'ongoing') => withInstallmentMode(value, mode);
const readNarration = (story, game = newGame(story)) => {
  const r = step(story, game);
  assert.equal(r.kind, 'block');
  assert.equal(r.block.type, 'narration');
  return r.game;
};

test('serial pauses at automatic scene links, suppresses ending cards, and carries state forward', () => {
  const raw = source();
  const game = { ...newGame(raw), vars: { met: true }, items:[{ name:'우산' }] };
  const story = serial(raw);
  const episodes = episodeList(story);
  assert.deepEqual(episodes.map(e => e.title), ['우산', '비 오는 날']);
  const boundary = step(story, readNarration(story, game));
  assert.equal(boundary.kind, 'episodeEnd');
  assert.equal(boundary.nextGame.sceneId, episodes[1].id);
  assert.equal(boundary.nextGame.vars.met, true);
  assert.deepEqual(boundary.nextGame.items, game.items);
  assert.deepEqual(boundary.nextGame.trail, []);
  const finale = step(story, readNarration(story, boundary.nextGame));
  assert.equal(finale.kind, 'episodeEnd');
  assert.equal(finale.game.endingId, null);
  assert.equal(finale.nextGame, null);
  assert.equal(step(raw, readNarration(raw)).kind, 'scene');
  assert.equal(step(raw, readNarration(raw, boundary.nextGame)).block.type, 'ending');
});

test('finishing the newest episode can resume there once a new episode is published', () => {
  const before = serial(source('# 우산\n첫 번째 화의 지문입니다.'));
  const after = serial(source());
  const position = step(before, readNarration(before)).game;
  const map = new Map();
  const storage = { get: (k, fb) => map.get(k) ?? fb, set: (k,v) => map.set(k,v) };
  autoSave(storage, before.meta.id, { game:position, story: before, names:{ 이름:'봄' } });
  const saved = loadAuto(storage, before.meta.id, after);
  assert.ok(saved);
  assert.equal(saved.names.이름, '봄');
  assert.equal(step(after, saved.game).nextGame.sceneId, episodeList(after)[1].id);
  const changed = serial(source(text.replace('첫 번째 화의 지문입니다.', '이미 읽은 문장을 수정함.')));
  assert.equal(loadAuto(storage, before.meta.id, changed), null);
});

test('publish saves the mode without changing content, and standalone restores the old presentation', () => {
  const raw = source();
  const saved = buildWorkRow(raw, { installmentMode:'complete', format:'interactive' });
  assert.deepEqual(saved.errors, []);
  assert.equal(saved.row.format, 'interactive');
  assert.equal(saved.row.story.meta.installmentMode, 'complete');
  assert.deepEqual(saved.row.story.scenes, raw.scenes);
  assert.equal(raw.meta.installmentMode, undefined);
  assert.equal(buildWorkRow(saved.row.story, {installmentMode:'standalone'}).row.story.meta.installmentMode, undefined);
});

test('unlinked scene ends are valid for series but not for existing standalone stories', () => {
  const raw = source();
  for (const scene of Object.values(raw.scenes)) scene.blocks.pop();
  assert.ok(checkStory(raw).issues.some(i=>i.kind==='deadEnd'));
  assert.deepEqual(checkStory(serial(raw)).issues.filter(i=>i.level==='error'), []);
});

test('publication shows the actual episode list and warns when a route or alternative ending can be exposed', async () => {
  const { serialPublishGuide } = await import('../js/editor/views/serial-guide.js');
  const simple = source();
  const guide = serialPublishGuide(simple, 'ongoing');
  assert.deepEqual(guide.episodes, episodeList(serial(simple)));
  assert.equal(guide.warn, false, 'implicit sequential moves are not branches');
  assert.equal(serialPublishGuide(simple, 'standalone'), null);
  assert.equal(serialPublishGuide({ ...simple, meta: { plainProse: true } }, 'complete'), null);

  const split = structuredClone(simple);
  const [start, next] = episodeList(split).map(e => e.id);
  split.scenes.bad = { title: '숨겨진 결말', blocks: [{ type: 'ending', endingId: 'bad' }] };
  split.scenes[start].blocks = [{ type: 'choice', options: [{ text: '기다리기', goto: next }, { text: '문 열기', goto: 'bad' }] }];
  const snapshot = structuredClone(split);
  assert.deepEqual(serialPublishGuide(split, 'complete').episodes.map(e => e.title), ['우산', '비 오는 날', '숨겨진 결말']);
  assert.equal(serialPublishGuide(split, 'complete').warn, true);
  assert.deepEqual(split, snapshot, 'the guide never rewrites the manuscript');
  split.scenes[start].blocks = [{ type:'narration', text:'시작' }];
  assert.equal(serialPublishGuide(split, 'ongoing').warn, true, 'alternative ending cards are replaced by chapter ends');
  delete split.scenes.bad;
  split.scenes[start].blocks.push({ type:'goto', scene:next, if:{ var:'met', eq: true } });
  assert.equal(serialPublishGuide(split, 'ongoing').warn, true, 'a conditional final goto is not an implicit link');
});
