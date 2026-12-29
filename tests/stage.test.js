import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareStory } from '../js/engine/story.js';
import { newGame, step } from '../js/engine/player.js';
import { canStack, cleanStage, nextStage, stageView } from '../js/engine/stage.js';
import { isSpoken, styleSpeech } from '../js/engine/speech.js';
import { usedImageIds } from '../js/engine/image-assets.js';
import { parseStory } from '../js/editor/parser.js';

const make = (blocks, meta = {}) => prepareStory({ schemaVersion: 25, meta: { id: 't', title: 't', ...meta }, start: 'a',
  scenes: { a: { blocks: [...blocks, { type: 'goto', scene: 'b' }] }, b: { blocks: [{ type: 'narration', text: '끝' }] } } }).story;

test('한 화면 설정이 없는 작품은 그대로 스크롤', () => {
  assert.equal(make([]).meta.stage, undefined);
  assert.equal(make([], { stage: 'x', speech: 'constructor' }).meta.stage, undefined);
  assert.equal(make([], { speech: 'constructor' }).meta.speech, undefined);
});
test('이상한 값은 기본값으로 다듬는다', () => {
  assert.deepEqual(cleanStage({ y: '9', stack: 3, lines: 999, opacity: -5, radius: NaN, color: { h: 1, s: 'red;' }, ink: '__proto__', image: 'https://x', place: 'gym' }),
    { y: 100, lines: 14, opacity: 0, radius: 16, pace: 0, dim: 0, blur: 0, align: 'left', ink: 'auto', stack: 'one', place: 'gym' });
  const [block] = make([{ type: 'stage', y: 'left', image: 'javascript:1', place: 'nope' }]).scenes.a.blocks;
  assert.deepEqual({ y: block.y, image: block.image, place: block.place }, { y: undefined, image: undefined, place: undefined });
});
test('배경과 자리는 장면이 바뀌어도 세이브에 남는다', () => {
  const story = make([{ type: 'stage', image: 'img-one' }, { type: 'stage', y: 0 }], { stage: { place: 'night' } });
  let game = newGame(story);
  for (let i = 0; i < 3; i++) game = step(story, game).game;
  assert.equal(game.sceneId, 'b');
  assert.deepEqual(game.stage, { image: 'img-one', y: 0 });
  assert.deepEqual(stageView(story.meta.stage, game.stage), { y: 0, image: 'img-one' });
});
test('사진은 연한 장소 그림보다 먼저고, 기본으로 되돌릴 수 있다', () => {
  const blocks = [{ type: 'mood', mood: 'gym' }, { type: 'stage', image: 'img-one', y: 0 }, { type: 'mood', mood: 'rain' }, { type: 'mood', mood: 'paper' }];
  const run = (base) => {
    const story = make(blocks, { stage: base });
    let game = newGame(story);
    return blocks.map(() => { game = step(story, game).game; const v = stageView(story.meta.stage, game.stage, game.place); return v.image ?? v.place; });
  };
  assert.deepEqual(run({ place: 'night' }), ['gym', 'img-one', 'img-one', 'night']);
  assert.deepEqual(run({ image: 'img-base' }), ['img-base', 'img-one', 'img-one', 'img-base']);
  assert.deepEqual(run({ place: 'castle' }), ['castle', 'img-one', 'img-one', 'castle']);
  assert.deepEqual(run({ place: 'photo-hall' }), ['photo-hall', 'img-one', 'img-one', 'photo-hall']);
  assert.equal(nextStage({ image: 'img-a', y: 0 }, { reset: true, home: true }), undefined);
});
test('배경으로 쓴 사진은 발행할 때 빠지지 않는다', () => {
  assert.deepEqual([...usedImageIds(make([{ type: 'stage', image: 'img-mid' }], { stage: { image: 'img-first' } }))].sort(), ['img-first', 'img-mid']);
});
test('지문만 쌓고 대사·문서·연출 문장은 따로 보여 준다', () => {
  const n = (text, more) => ({ type: 'narration', text, ...more });
  assert.equal(canStack(n('독백')), true);
  assert.equal(canStack(n('"대사"')), false);
  assert.equal(canStack(n('쾅', { screenFx: 'shake' })), false);
  assert.equal(canStack(n('공문', { format: { layout: 'official' } })), false);
  assert.equal(canStack({ type: 'messenger' }), false);
});
test('대사 꾸미기는 직접 꾸민 값을 덮지 않고 원고도 바꾸지 않는다', () => {
  const block = { type: 'narration', text: '"야."', format: { tone: 'red' } };
  assert.equal(styleSpeech(block, 'gold').format.tone, 'red');
  assert.deepEqual(block.format, { tone: 'red' });
  assert.equal(styleSpeech({ text: '"야."' }, 'gold').format.tone, 'gold');
  assert.equal(isSpoken('그가 "야" 했다'), false);
});
test('원고 문법', () => {
  const { story, issues } = parseStory('# 하나\n[배경: 사진] img-abc\n[글상자: 가운데]\n[글상자: 30%]\n[배경: 체육관]\n안녕');
  assert.equal(issues.filter((i) => i.level === 'error').length, 0);
  const blocks = Object.values(story.scenes)[0].blocks;
  assert.deepEqual(blocks.slice(0, 4).map(({ type, image, y, mood }) => [type, image ?? y ?? mood]), [
    ['stage', 'img-abc'], ['stage', 50], ['stage', 30], ['mood', 'gym']]);
});
test('배경이 비치면 글씨가 안 읽히는 블록에는 뒤판을 깐다', async () => {
  const { stageKind } = await import('../js/engine/stage.js');
  assert.equal(stageKind({ type: 'narration', text: '글' }), 'text');
  assert.equal(stageKind({ type: 'messenger' }), 'card');
  assert.equal(stageKind({ type: 'flashlight' }), 'panel');
  assert.equal(stageKind({ type: '앞으로 생길 블록' }), 'panel');
});
test('상자 색 밝기에 맞춰 글씨를 고르고, 비치는 상자에는 그림자를 두른다', async () => {
  const { boxLook } = await import('../js/engine/stage.js');
  const look = (v) => boxLook(cleanStage(v));
  assert.equal(look({}).ink, 'theme');
  assert.equal(look({ color: { h: 230, s: 30, l: 10 } }).ink, 'light');
  assert.equal(look({ color: { h: 60, s: 90, l: 55 } }).ink, 'dark');
  assert.equal(look({ color: { h: 240, s: 100, l: 50 } }).ink, 'light');
  assert.equal(look({ color: { h: 0, s: 0, l: 100 }, ink: 'light' }).ink, 'light');
  assert.equal(look({ opacity: 30 }).halo, true);
  assert.equal(look({}).halo, false);
});
test('넘치는 문단은 문장 끝에서 자르고 글자 수는 그대로', async () => {
  const { paginate } = await import('../js/engine/stage.js');
  const fits = (n) => (s) => s.length <= n;
  assert.equal(paginate('하나다. 둘이다. 셋이다.', fits(9)), '하나다. 둘이다.\n셋이다.');
  assert.equal(paginate('끝없이 이어지는 긴 문장', fits(8)), '끝없이 이어지는\n긴 문장');
  const text = '"아니." 그가 말했다. 봉고레 회사는 정말 이상한 곳이었다.\n짧다.';
  const cut = paginate(text, fits(14));
  assert.equal(cut.length, text.length);
  assert.equal(cut.replace(/\n/g, ' '), text.replace(/\n/g, ' '));
  assert.ok(cut.split('\n').every((s) => s.length <= 14));
  assert.equal(paginate('띄어쓰기없이아주긴글', fits(3)), '띄어쓰기없이아주긴글');
});
test('이름표 문법과 말풍선 대사', async () => {
  const { stageSpeech, cleanSpeaker } = await import('../js/engine/speech.js');
  const { story, issues } = parseStory('# 하나\n[이름표: 고쿠데라] [글꾸미기: 굵게] [흔들림] "야!"\n[이름표: 나] "네?"\n"누구지"\n[이름표: ] "빈"');
  const blocks = Object.values(story.scenes)[0].blocks;
  assert.deepEqual(blocks.slice(0, 3).map((b) => b.who), ['고쿠데라', 'me', undefined]);
  assert.equal(blocks[0].fx, 'shake');
  assert.equal(issues.length, 1);
  assert.equal(cleanSpeaker({}), '');
  assert.deepEqual(stageSpeech({ type: 'dialogue', character: 'c1', text: '안녕' }, () => '츠나'), { type: 'narration', text: '안녕', who: '츠나' });
  assert.equal(stageSpeech({ type: 'dialogue', character: 'c1', kind: 'shout', text: '안녕' }, () => '츠나').type, 'dialogue');
});
test('말줄임과 문장 끝에서 뜸을 들인다', async () => {
  const { beatAfter, paceMs } = await import('../js/reader/type-out.js');
  const at = (text, i) => beatAfter([...text], i);
  assert.equal(at('가나', 0), 1);
  assert.equal(at('..복합기', 0), 3);
  assert.equal(at('..복합기', 1), 14);
  assert.equal(at('끝. 다음', 1), 8);
  assert.equal(at('네?!', 1), 1);
  assert.equal(at('3.5', 1), 1);
  assert.ok(paceMs(1) > paceMs(10) && paceMs(10) > 0);
});

test('기본 배경 사진: 이름으로 부르고 파일이 다 있음', async () => {
  const { existsSync } = await import('node:fs');
  const { STAGE_PHOTOS, photoNamed, photoUrl } = await import('../js/engine/stage.js');
  for (const [key, name] of Object.entries(STAGE_PHOTOS)) {
    assert.equal(photoNamed(name.replaceAll(' ', '')), key);
    assert.ok(existsSync(new URL(`../${photoUrl(key)}`, import.meta.url)), key);
  }
  assert.equal(photoUrl('gym'), '');
  assert.equal(photoNamed('constructor'), undefined);
  assert.equal(cleanStage({ dim: 200, blur: -1 }).dim, 90);
});

test('배경 하나만 따로 정한 어둡기는 그 배경에서만', () => {
  let now = nextStage(undefined, { type: 'stage', place: 'photo-hall', dim: 20, blur: 99 });
  assert.deepEqual(now, { place: 'photo-hall', dim: 20, blur: 12 });
  now = nextStage(now, { type: 'stage', y: 0 });
  assert.deepEqual(stageView({ dim: 50 }, now), { y: 0, place: 'photo-hall', dim: 20, blur: 12 });
  assert.deepEqual(nextStage(now, { type: 'stage', image: 'img-a' }), { image: 'img-a', y: 0 });
  assert.deepEqual(nextStage(undefined, { type: 'stage', reset: true, dim: 10 }), { dim: 10 });
  const [block] = make([{ type: 'stage', place: 'photo-hall', dim: 'x', blur: 3 }]).scenes.a.blocks;
  assert.deepEqual([block.dim, block.blur], [undefined, 3]);
});

test('배경 관리: 카드로 고치는 작품', async () => {
  const e = await import('../js/editor/backdrops.js');
  const n = (text, more) => ({ type: 'narration', text, ...more });
  const story = { meta: {}, endings: {}, characters: {}, scenes: { a: { title: '하나', blocks: [n('가'), { type: 'stage', y: 0 }, n('나'), n('같이', { withPrevious: true }), n('다')] }, b: { blocks: [n('가')] } } };
  const list = () => e.listBackdrops({ story });
  const shape = () => story.scenes.a.blocks.map((b) => b.text ?? b.place ?? b.image ?? (b.reset ? 'reset' : 'spot'));
  assert.deepEqual(list().spots.map((s) => s.text), ['가', '나', '다', '가']);
  e.addBlockBackdrop(story, list().spots[2], { place: 'photo-hall', dim: 10 });
  assert.deepEqual(shape(), ['가', 'spot', '나', '같이', 'photo-hall', '다']);
  assert.equal(list().cues[0].text, '다');
  e.addBlockBackdrop(story, list().spots[2], { image: 'img-a' }); // 같은 자리에 넣으면 바꾸기
  assert.deepEqual(story.scenes.a.blocks[4], { type: 'stage', image: 'img-a' });
  e.moveBlockBackdrop(story, list().cues[0], list().spots[0]);
  assert.deepEqual(shape(), ['img-a', '가', 'spot', '나', '같이', '다']);
  e.moveBlockBackdrop(story, list().cues[0], list().spots[0]);
  assert.equal(list().cues.length, 1);
  e.removeBlockBackdrop(story, list().cues[0]);
  assert.deepEqual(shape(), ['가', 'spot', '나', '같이', '다']);
});

test('배경 관리: 글로 쓴 원고', async () => {
  const e = await import('../js/editor/backdrops.js');
  const start = '# 하나\n첫 문단\n\n둘째 문단\n\n@나: 안녕\n\n셋째 문단\n\n# 둘\n넷째 문단';
  const read = (text) => { const parsed = parseStory(text); assert.deepEqual(parsed.issues.filter((i) => i.severity === 'error'), []); return e.listBackdrops(parsed, text); };
  const words = (text) => Object.values(parseStory(text).story.scenes).flatMap((s) => s.blocks).filter((b) => b.type === 'narration').map((b) => b.text);
  let text = e.addSourceBackdrop(start, read(start).spots[1], { place: 'photo-hall', dim: 20 });
  assert.match(text, /첫 문단\n\n\[배경: 사진\] 성 복도 \| 어둡게 20\n둘째 문단/);
  assert.deepEqual(read(text).cues.map((c) => [c.text, c.value]), [['둘째 문단', { place: 'photo-hall', dim: 20 }]]);
  text = e.addSourceBackdrop(text, read(text).spots.at(-1), { reset: true });
  assert.deepEqual(read(text).cues.map((c) => [c.text, c.value]).at(-1), ['넷째 문단', { reset: true }]);
  text = e.setSourceBackdrop(text, read(text).cues[0], { image: 'img-a', blur: 2 });
  assert.deepEqual(read(text).cues[0].value, { image: 'img-a', blur: 2 });
  for (const to of [3, 0, 1]) { // 앞뒤로 옮겨도 글은 그대로
    text = e.moveSourceBackdrop(text, read(text).cues[0], read(text).spots[to]);
    assert.equal(read(text).cues[0].text, read(text).spots[to].text);
    assert.deepEqual(words(text), words(start));
  }
  while (read(text).cues.length) text = e.removeSourceBackdrop(text, read(text).cues[0]);
  assert.equal(text, start);
  const tight = '# 하나\n가\n[배경: 사진] 교실\n나';
  assert.deepEqual(words(e.removeSourceBackdrop(tight, read(tight).cues[0])), ['가', '나']);
});

test('서류 위: 앞 서류를 띄워 둔 채 지나가는 글', async () => {
  const { canStack } = await import('../js/engine/stage.js');
  const { prepareStory } = await import('../js/engine/story.js');
  const { story, issues } = parseStory('# 하나\n[서류 위] 첫 글\n\n[서류 위] [이름표: 나] "대사"\n\n그냥 글');
  assert.deepEqual(issues.filter((i) => i.severity === 'error'), []);
  const blocks = Object.values(story.scenes)[0].blocks;
  assert.deepEqual(blocks.slice(0, 3).map((b) => [b.text, b.over, b.who]), [['첫 글', true, undefined], ['"대사"', true, 'me'], ['그냥 글', undefined, undefined]]);
  assert.equal(canStack(blocks[0]), false);
  assert.equal(canStack(blocks[2]), true);
  const raw = structuredClone(story);
  Object.values(raw.scenes)[0].blocks[2].over = 'x';
  const clean = prepareStory(raw).story ?? raw;
  assert.equal(Object.values(clean.scenes)[0].blocks[2].over, undefined);
});
