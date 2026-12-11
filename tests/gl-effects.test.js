// three.js 화면 연출: 어떤 연출을 WebGL로 그리는지, 작품에 있을 때만 불러오는지, 못 그리면 CSS로 남는지
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { GL_SCREEN, GL_CUTS, GL_PARTICLES, isGlBlock } from '../js/reader/gl/fx.js';
import { SCREEN_FX } from '../js/engine/screen-fx.js';
import { storyWantsGl, glReady, playGl } from '../js/reader/gl/runtime.js';
import { CINEMATIC_EFFECTS } from '../js/engine/screen-effects.js';
import { CUT_PRESETS } from '../js/engine/cut-presets.js';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';

test('three.js 연출은 모두 원고 문법이 있는 연출이다', () => {
  const screens = new Set(CINEMATIC_EFFECTS.map(({ id }) => id));
  const cuts = new Set(CUT_PRESETS.map(({ id }) => id));
  for (const id of Object.keys(GL_SCREEN)) assert.ok(screens.has(id), id);
  for (const id of Object.keys(GL_CUTS)) assert.ok(cuts.has(id), id);
});

test('[전환: 불탐] [전환: 책장] [화면: 빗물 유리창] [화면: 빛과 먼지]가 그대로 리더 블록이 된다', () => {
  const parsed = parseStory('# 1화\n[전환: 불탐] 편지는 재가 되었다.\n\n[전환: 책장] 다음 날 아침.\n\n[화면: 빗물 유리창] 비가 그치지 않았다.\n\n[화면: 빛과 먼지] 문이 열렸다.');
  assert.deepEqual(parsed.issues, []);
  const { story } = prepareStory(parsed.story);
  const blocks = story.scenes[story.start].blocks;
  assert.deepEqual(blocks.filter((b) => b.type === 'cut').map((b) => b.style), ['burn', 'page']);
  assert.deepEqual(blocks.filter((b) => b.screenFx).map((b) => b.screenFx), ['rain-glass', 'dust-light']);
  assert.ok(storyWantsGl(story, isGlBlock));
});

test('three.js 연출이 없는 작품은 three.js를 불러오지 않는다', () => {
  const { story } = prepareStory(parseStory('# 1화\n[전환: 문틈] 문이 열렸다.\n\n[화면: 필름 빛샘] 사진.').story);
  assert.equal(storyWantsGl(story, isGlBlock), false);
});

test('three.js를 못 불러온 상태(WebGL 없음 등)에서는 아무것도 그리지 않고 CSS 연출에 맡긴다', () => {
  assert.equal(glReady(), false);
  assert.equal(playGl(GL_CUTS.burn(), 1000), null);
});

test('three.js 파일은 저장소 안에 있고(외부 서버 X) 라이선스가 함께 있다', () => {
  const file = new URL('../js/vendor/three/three-0.170.0.module.min.js', import.meta.url);
  assert.ok(existsSync(file));
  assert.ok(statSync(file).size < 800_000);
  assert.match(readFileSync(new URL('../js/vendor/three/LICENSE', import.meta.url), 'utf8'), /MIT License/);
  assert.match(readFileSync(new URL('../js/reader/gl/runtime.js', import.meta.url), 'utf8'), /import\(THREE_URL\)/);
});

test('날리는 효과 12종은 모두 three.js 입자로 그리고, 작품에 있으면 미리 불러온다', () => {
  const particles = SCREEN_FX.filter(({ kind }) => kind === 'particle').map(({ id }) => id);
  assert.equal(particles.length, 12);
  assert.deepEqual(Object.keys(GL_PARTICLES).sort(), [...particles].sort());
  const { story } = prepareStory(parseStory('# 1화\n[효과: 꽃잎 | 🍁 | 많이] 단풍이 쏟아졌다.').story);
  assert.ok(storyWantsGl(story, isGlBlock));
});

test('입자 셰이더에 음수에서 깨지는 pow(음수)를 쓰지 않는다 (하트 모양)', () => {
  const src = readFileSync(new URL('../js/reader/gl/particles.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /pow\(q\.x/);
});
