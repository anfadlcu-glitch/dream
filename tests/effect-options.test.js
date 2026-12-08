// 연출 옵션: 색·길이·크기·이모지를 작가가 정하는 문법과, 저장된 작품에서 이상한 값이 걸러지는지
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFxOptions, readFxColor, readFxMs, readFxSize, readFxGlyph, fxOptionsTail, fxRgba } from '../js/engine/effect-options.js';
import { blackoutTag } from '../js/engine/blackout.js';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { puzzleCopyLines } from '../js/editor/write/puzzle-copy.js';
import { wrapScreenLine } from '../js/editor/write/effect-library.js';

const blocks = (src) => {
  const { story } = prepareStory(JSON.parse(JSON.stringify(parseStory(`# 시작\n${src}`).story)));
  return Object.values(story.scenes)[0].blocks.filter((b) => b.type !== 'ending');
};

test('색·시간·크기·모양 값을 키 없이도 알아봐요', () => {
  assert.equal(readFxColor('노랑'), '#f5d061');
  assert.equal(readFxColor('빨간색'), '#e5484d');
  assert.equal(readFxColor('#F0A'), '#ff00aa');
  assert.equal(readFxColor('무지개'), null);
  assert.equal(readFxMs('2.5초'), 2500);
  assert.equal(readFxMs('800ms'), 800);
  assert.equal(readFxMs('11초'), null);
  assert.equal(readFxSize('아주 크게'), 92);
  assert.equal(readFxSize('80'), 80);
  assert.equal(readFxGlyph('🏀'), '🏀');
  assert.equal(readFxGlyph('공'), null);
  assert.equal(readFxGlyph('<img>'), null);
  assert.deepEqual(readFxOptions(['노랑', '3초'], ['color', 'ms']), { options: { color: '#f5d061', ms: 3000 }, bad: [] });
  assert.deepEqual(readFxOptions(['색: 남색', '시간: 1초', '???'], ['color', 'ms']).bad, ['???']);
  assert.equal(fxOptionsTail({ color: '#f5d061', ms: 2000 }), ' | 노랑 | 2초');
  assert.equal(fxRgba('#ff0000', 0.5), 'rgb(255 0 0 / 0.5)');
  assert.equal(fxRgba('red; x', 0.5), null);
});

test('화면 효과에 색과 길이를 붙여요 (문장 있을 때·없을 때)', () => {
  const [line, alone, cctv] = blocks('[화면: 문틈 빛 | 노랑 | 3초] 닫힌 문 아래로 빛이 새어 들어왔다.\n[화면: 비상등 훑기 | 색: #00ffaa]\n[화면: CCTV 프레임 누락 | 2초]');
  assert.deepEqual([line.screenFx, line.screenColor, line.screenMs], ['door-gap', '#f5d061', 3000]);
  assert.deepEqual([alone.effect, alone.screenColor], ['emergency-sweep', '#00ffaa']);
  assert.deepEqual([cctv.effect, cctv.screenMs, cctv.screenColor], ['cctv-skip', 2000, undefined]);
});

test('암전은 시간과 색을 순서 상관없이', () => {
  const [a, b, c] = blocks('[암전: 2초 | 짙은빨강] 불이 꺼졌다.\n[암전: 파랑]\n[암전: 1초]');
  assert.deepEqual([a.fx, a.blackoutHoldMs, a.blackoutColor], ['blackout', 2000, '#5c0010']);
  assert.deepEqual([b.effect, b.blackoutHoldMs, b.blackoutColor], ['blackout', undefined, '#3e7bfa']);
  assert.deepEqual([c.blackoutHoldMs, c.blackoutColor], [1000, undefined]);
  assert.equal(blackoutTag(2000, '#5c0010'), '[암전: 2초 | 짙은빨강]');
  assert.equal(blackoutTag(null, '#123456'), '[암전: #123456]');
  assert.equal(blackoutTag(null, null), '[암전]');
});

test('타이밍 맞추기: 새 이름, 예전 [리시브], 이모지 공', () => {
  const [fresh, old, catchball] = blocks('[타이밍 맞추기: 1.5초 | 🏀] 받아!\n  완벽: 좋아\n[리시브: 1800] 예전 문법\n[공잡기: 2200 | ⚽] 잡아\n  성공: 잡았다\n  실패: 놓쳤다');
  assert.deepEqual([fresh.type, fresh.speedMs, fresh.ball, fresh.perfect.text], ['receive', 1500, '🏀', '좋아']);
  assert.deepEqual([old.type, old.speedMs, old.ball], ['receive', 1800, undefined]);
  assert.deepEqual([catchball.type, catchball.durationMs, catchball.ball], ['catchball', 2200, '⚽']);
});

test('손전등: 불빛 크기와 빛·어둠 색', () => {
  const [light] = blocks('[손전등]\n  단서: 열쇠\n  크기: 크게\n  빛: 달빛\n  어둠: 남색');
  assert.deepEqual([light.lightSize, light.lightColor, light.darkColor], [66, '#dfe7ff', '#1f2a6b']);
});

test('저장된 작품의 이상한 값은 지우고, 맞는 자리에만 남겨요', () => {
  const raw = parseStory('# 시작\n문장').story;
  raw.scenes[Object.keys(raw.scenes)[0]].blocks.unshift(
    { type: 'narration', text: 'a', screenFx: 'door-gap', screenColor: 'red;background:url(x)', screenMs: 99999 },
    { type: 'narration', text: 'b', blackoutColor: '#ff0000' },
    { type: 'receive', prompt: 'p', speedMs: 1800, ball: '<script>' },
    { type: 'flashlight', clue: 'c', lightSize: 999, lightColor: 'blue', darkColor: '#000000' },
  );
  const [a, b, r, f] = Object.values(prepareStory(raw).story.scenes)[0].blocks;
  assert.deepEqual([a.screenColor, a.screenMs], [undefined, undefined]);
  assert.equal(b.blackoutColor, undefined, '암전이 아닌 문장에는 암전 색이 남지 않아요');
  assert.equal(r.ball, undefined);
  assert.deepEqual([f.lightSize, f.lightColor, f.darkColor], [140, undefined, '#000000']);
});

test('에디터: 색·길이를 고른 화면 효과 태그와 문구 쓰기 양식', () => {
  assert.equal(wrapScreenLine('문이 열렸다.', 0, 0, '문틈 빛', ' | 노랑 | 2초').text, '[화면: 문틈 빛 | 노랑 | 2초] 문이 열렸다.');
  assert.deepEqual(puzzleCopyLines('device:receive', { prompt: '셔터를 눌러요', speed: '1.5', ball: '🌙', perfect: '딱 맞았다' }),
    ['[타이밍 맞추기: 1.5초 | 🌙] 셔터를 눌러요', '  완벽: 딱 맞았다']);
  assert.equal(puzzleCopyLines('device:receive', { prompt: '셔터', ball: '달' }), null);
  assert.deepEqual(puzzleCopyLines('device:catchball', { prompt: '받아', ball: '🎁' }), ['[공잡기: 🎁] 받아']);
  assert.deepEqual(puzzleCopyLines('device:flashlight', { clue: '열쇠', size: '크게', light: '촛불' }),
    ['[손전등]', '단서: 열쇠', '크기: 크게', '빛: 촛불']);
  assert.equal(puzzleCopyLines('device:flashlight', { clue: '열쇠', size: '거대' }), null);
});

test('[효과: …] 날씨 입자·덮개·흔들림을 글쓰기에서', async () => {
  const { wrapEffectLine } = await import('../js/editor/write/effect-library.js');
  const [leaves, flash, quake, buzz, after] = blocks('[효과: 꽃잎 | 🍁 | 많이 | 5초] 단풍이 쏟아졌다.\n[효과: 번쩍 | 파랑 | 1초]\n[효과: 지진]\n[효과: 진동] 휴대폰이 울렸다.');
  assert.deepEqual([leaves.type, leaves.screenFx, leaves.screenGlyph, leaves.screenAmount, leaves.screenMs], ['narration', 'petals', '🍁', 1.7, 5000]);
  assert.deepEqual([flash.effect, flash.screenColor, flash.screenMs], ['flash', '#3e7bfa', 1000]);
  assert.equal(quake.effect, 'quake');
  assert.deepEqual([buzz.type, buzz.effect, after.text], ['effect', 'vibrate', '휴대폰이 울렸다.']);
  const parsed = parseStory('# 시작\n[효과: 지진 | 빨강]\n[효과: 무지개]');
  assert.equal(parsed.issues.length, 2, '받지 않는 옵션과 없는 효과는 알려 줘요');
  assert.equal(wrapEffectLine('비가 왔다.', 0, 0, '비', ' | 3초').text, '[효과: 비 | 3초] 비가 왔다.');
});

test('[효과] 옵션도 맞는 효과에만 남아요', () => {
  const raw = parseStory('# 시작\n문장').story;
  raw.scenes[Object.keys(raw.scenes)[0]].blocks.unshift(
    { type: 'effect', effect: 'quake', screenColor: '#ff0000', screenGlyph: '🍁' },
    { type: 'effect', effect: 'rain', screenAmount: 99, screenGlyph: 'abc' },
  );
  const [quake, rain] = Object.values(prepareStory(raw).story.scenes)[0].blocks;
  assert.deepEqual([quake.screenColor, quake.screenGlyph], [undefined, undefined]);
  assert.deepEqual([rain.screenAmount, rain.screenGlyph], [3, undefined]);
});
