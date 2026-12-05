import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory } from '../js/editor/parser.js';
import { checkStory } from '../js/engine/check.js';
import { newGame, step, choose, isPausing } from '../js/engine/player.js';
import { prepareStory } from '../js/engine/story.js';
import { validateImageAsset, MAX_IMAGE_CHARS, normalizeStoryImages } from '../js/engine/image-assets.js';
import { resolveSoundEffect } from '../js/engine/sound-names.js';

const photoData = 'data:image/png;base64,' + readFileSync(new URL('../assets/dream-compare-after.png', import.meta.url)).toString('base64');
const photo = { data:photoData, alt:'접힌 안내판이 보이는 지하 복도' };

test('남은 전환 5종, 촉각 3종, 읽음 1종과 합성음 별칭이 파싱된다', () => {
  const source = [
    '[전환: 문틈]','[전환: 시야]','[전환: 초점] 다음 글','[전환: 날짜] 사고일 23:40','[전환: 정적]',
    '[종이뒷면] 앞 | 뒤','[눌린글씨] 겉 | 지워진 글','[김닦기] 유리 | 드러난 흔적',
    '[읽음기다림: 3초] 먼저 가.','[엔딩: 닫힘]'
  ].join('\n');
  const parsed = parseStory(source);
  assert.deepEqual(parsed.issues,[]);
  const b = parsed.story.scenes.s1.blocks;
  assert.deepEqual(b.filter(x=>x.type==='cut').map(x=>x.style), ['door','adapt','focus','date','quiet']);
  assert.equal(b.find(x=>x.style==='date').text,'사고일 23:40');
  assert.deepEqual(b.filter(x=>x.type==='tactile').map(x=>x.style), ['flip','impress','glass']);
  assert.equal(b.find(x=>x.type==='receiptWait').ms,3000);
  assert.equal(b.find(x=>x.type==='receiptWait').text,'먼저 가.');
  assert.deepEqual(checkStory(parsed.story).issues,[]);
  for (const x of ['문 너머 목소리','문 안 목소리','멀어지는 발소리','복도 잔향','테이프 떼기','봉투 뜯기','연필 긁기']) assert.ok(resolveSoundEffect(x),x);
});

test('작가 사진 5종에서 같은 파일을 재사용하고, 비교도 업로드한 사진을 쓸 수 있다', () => {
  const source = ['기본','조각','흐림','서리','가림'].map(x=>`[사진: ${x}] img-demo | 같은 사진`).join('\n')
    + '\n[기록비교]\n  이전: 이전 | 둘\n  이후: 이후 | 하나\n  이전사진: img-demo\n  이후사진: img-later\n  단서: 하나가 사라짐\n[엔딩: 확인]';
  const parsed = parseStory(source);
  assert.deepEqual(parsed.issues,[]);
  parsed.story.assets = { 'img-demo':photo, 'img-later':photo, 'img-unused':photo };
  const { story, errors, warnings } = prepareStory(parsed.story);
  assert.deepEqual(errors,[]);
  assert.deepEqual(warnings,[]);
  assert.deepEqual(Object.keys(story.assets).sort(),['img-demo','img-later']);
  const b = story.scenes.s1.blocks;
  assert.deepEqual(b.slice(0,5).map(x=>x.style),['plain','pieces','blur','frost','wipe']);
  assert.deepEqual(b.slice(0,5).map(isPausing),[false,true,true,true,true]);
  assert.deepEqual([b[5].beforeImage,b[5].afterImage],['img-demo','img-later']);
  assert.deepEqual(checkStory(story).issues,[]);
  const before = {...newGame(story), index:1};
  const firstPuzzle = step(story,before);
  assert.equal(step(story,choose(story,firstPuzzle.game,1,0).game).block.style,'blur');
});

test('검증은 유효한 사진만 보존하고 누락 사진을 발견하면 발행을 막는다', () => {
  assert.deepEqual(validateImageAsset(photo),photo);
  for (const data of ['https://example.com/photo.png','data:image/svg+xml;base64,PHN2Zz4=',
    'data:image/png;base64,PHN2Zz4=','data:image/png;base64,'+'A'.repeat(MAX_IMAGE_CHARS)]) assert.equal(validateImageAsset({alt:'잘못된 데이터',data}),null);
  assert.equal(validateImageAsset({data:photoData,alt:' '}),null);
  assert.deepEqual(normalizeStoryImages({scenes:{}},{'img-unused':photo}),{});
  assert.ok(checkStory(parseStory('[사진: 조각] img-missing | 테스트').story).issues.some(i=>i.kind==='missingImage'&&i.level==='error'));
});

test('잘못 쓴 전환 날짜·읽음 대기·촉각·사진 문법은 발행 전 줄 위치를 알려준다', () => {
  const {issues} = parseStory('[전환: 날짜]\n[읽음기다림: 9초] 기다려\n[김닦기] 앞만\n[사진: 흐림] https://example.com/path');
  assert.deepEqual(issues.map(x=>[x.line,x.severity]),[[1,'error'],[2,'error'],[3,'error'],[4,'error']]);
});

test('실제 발행 행에는 사용하지 않은 로컬 사진이 포함되지 않는다', async () => {
  const { buildWorkRow, suggestFormat } = await import('../js/platform/validate.js');
  const { story } = parseStory('[사진: 조각] img-used | 단서');
  story.meta.title = '사진 작품';
  story.assets = { 'img-used':photo, 'img-private':photo };
  const { row, errors } = buildWorkRow(story, {});
  assert.deepEqual(errors,[]);
  assert.equal(suggestFormat(story),'interactive');
  assert.deepEqual(Object.keys(row.story.assets),['img-used']);
  assert.deepEqual(Object.keys(story.assets),['img-used','img-private']);
});
