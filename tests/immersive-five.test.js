import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { newGame, step, choose, isPausing } from '../js/engine/player.js';
import { checkStory } from '../js/engine/check.js';
import { prepareStory, compareImagePath } from '../js/engine/story.js';
import { readFileSync } from 'node:fs';

const sample = `# 닫힌 관측소
[배경음: 빗소리]
[소리: 유리 긁기] 문이 긁혔다.
[구겨진종이] 네가 본 사람만 확인해.
@여진: 잠깐만.
[배경음: 끊기] [느림] @여진: 먼저 가.
[여운] 먼저 가.
# 두 장의 기록
[기록비교: 당일과 오늘]
  이전: 당일 | 멀쩡한 안내판
  이후: 오늘 | 모서리가 찌그러진 안내판
  이전사진: assets/dream-compare-before.png
  이후사진: assets/dream-compare-after.png
  단서: 모서리가 달라졌다.
[엔딩: 아직 안 끝났다]`;

test('추천 연출 다섯 종과 말풍선 끊기 규칙을 파싱하고 엔딩까지 검사한다', () => {
  const p = parseStory(sample);
  assert.deepEqual(p.issues, []);
  assert.equal(p.story.meta.hasSound, true);
  const blocks = p.story.scenes.s1.blocks;
  assert.deepEqual(blocks.map(b => b.type), ['ambient', 'narration','crumple','messenger','echo','goto']);
  assert.equal(blocks[1].sfx, 'glass-scratch');
  assert.equal(blocks[3].messages[0].cutAmbience, undefined);
  assert.equal(blocks[3].messages[1].cutAmbience, true);
  assert.equal(blocks[3].messages[1].delay, 2400);
  assert.equal(blocks[4].text, '먼저 가.');
  const {story,errors,warnings} = prepareStory(p.story);
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
  assert.deepEqual(checkStory(story).issues, []);
  assert.equal(story.scenes.s1.blocks[3].messages[1].cutAmbience, true);
  assert.equal(story.scenes.s2.blocks[0].beforeLabel, '당일');
  const game = newGame(story); game.sceneId = 's2';
  const at = step(story, game);
  assert.ok(isPausing(at.block));
  assert.equal(step(story, choose(story, at.game, at.index, 0).game).block.type, 'ending');
});

test('기록의 외부·상위 디렉토리·실행형 이미지 경로를 쓰지 않는다', () => {
  for (const bad of ['https://example.com/photo.png', '//example.com/photo.png','../assets/a.jpg','assets/../x.png','assets/%2e%2e/x.png','assets/a.svg','assets/a.png?remote=1','data:image/png;AA']) assert.equal(compareImagePath(bad), '', bad);
  for (const ok of ['assets/dream-compare-before.png','assets/dream-compare-after.png']) {
    assert.equal(compareImagePath(ok), ok);
    assert.equal(readFileSync(new URL(`../${ok}`, import.meta.url)).subarray(1,4).toString(), 'PNG');
  }
});

test('배경음 끊기를 독립 줄·지문과 함께 쓰고, 원고 오류는 줄별로 알려 준다', () => {
  const p = parseStory('[배경음: 빗소리]\n비가 왔다.\n[배경음: 끊기] 창문이 닫혔다.\n[기록비교]\n  이전: 왼쪽');
  assert.deepEqual(p.story.scenes.s1.blocks.slice(0,4).map(x => x.type), ['ambient','narration','ambient','narration']);
  assert.equal(p.story.scenes.s1.blocks[2].mode,'cut');
  assert.equal(p.story.scenes.s1.blocks[3].text,'창문이 닫혔다.');
  assert.deepEqual(p.issues.map(x => [x.line,x.severity]),[[4,'error']]);
});
