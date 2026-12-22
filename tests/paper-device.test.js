import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { paintProps } from '../js/engine/block-paint.js';
import { readBreathHead, writeBreathHead, tuneVars } from '../js/engine/device-options.js';
import { readPaperMeta, writePaperMeta } from '../js/engine/paperboard.js';
import { paintGroups } from '../js/editor/write/paint-panel.js';
import { readPaperboardSource, writePaperboardSource } from '../js/editor/write/paperboard-visual.js';
import { readPassportSource, withPaint } from '../js/editor/write/passport-visual.js';
import { readDeviceSource, writeDeviceSource, setDevice, setDeviceText, deviceGroups } from '../js/editor/write/device-visual.js';
import { visualBlockTitle } from '../js/editor/write/visual-blocks.js';

const parse = (text) => { const p = parseStory(`# 시작\n${text}`); return { block: Object.values(p.story.scenes)[0].blocks[0], issues: p.issues.filter((x) => !/장면|이어지/.test(x.message)), story: p.story }; };
const saved = (story) => Object.values(prepareStory(JSON.parse(JSON.stringify(story))).story.scenes)[0].blocks[0];
const BOARD = '[3D 종이: 게시판 | 코르크]\n  꾸밈: 배경색 남색 | 크기 80% | 기울기 -12도 | 그림자 150% | 팔랑임 50%\n  [종이 · 흰 · 종이색 하늘 · 위치 24,24 · 크기 200×130 · 층 1 · 팔랑임]\n  제목: 안내\n  본문: 글';
const PASS = '[여권 도장]\n  꾸밈: 표지색 핏빛 | 종이색 크림 | 도장색 파랑 | 비자색 보라 | 기울기 10도\n  도장: OK | A | B\n  도장색: 빨강';

test('3D 종이·여권: 꾸밈 줄이 읽히고 저장돼요', () => {
  const board = parse(BOARD);
  assert.deepEqual(board.block.paint, { bg: '#1f2a6b', zoom: 0.8, tilt: -12, depth: 1.5, sway: 0.5 });
  assert.equal(board.block.papers[0].tint, '#7cc4f7');
  const pass = parse(PASS);
  assert.deepEqual(pass.block.paint, { cover: '#7a0010', paper: '#fff3d6', stamp: '#3e7bfa', visa: '#8e6cf0', tilt: 10 });
  assert.equal(pass.block.stamp.color, 'red', '원래 있던 도장색 줄도 그대로');
  for (const x of [board, pass]) { assert.deepEqual(x.issues, []); assert.deepEqual(saved(x.story).paint, x.block.paint); }
  assert.equal(saved(board.story).papers[0].tint, '#7cc4f7');
  assert.equal(paintProps('paperboard', { tilt: -12 }).vars['--pt-tilt'], '-12deg');
  assert.deepEqual(paintProps('paperboard', { tilt: 0, zoom: 1, sway: 1, depth: 1 }), { classes: [], vars: {} });
});

test('3D 종이·여권: 보며 고치기로 열어도 그대로, 꾸밈을 지우면 줄도 사라져요', () => {
  const b = readPaperboardSource(BOARD);
  assert.equal(writePaperboardSource(b), BOARD);
  b.paint = {};
  assert.equal(writePaperboardSource(b), BOARD.split('\n').filter((l) => !l.includes('꾸밈')).join('\n'));
  assert.equal(writePaperMeta(readPaperMeta('[종이 · 흰 · 종이색 #123456 · 위치 1,2 · 크기 200×130 · 층 1]').paper), '[종이 · 흰 · 종이색 #123456 · 위치 1,2 · 크기 200×130 · 층 1]');
  assert.deepEqual(readPaperMeta('[종이 · 종이색 url(x)]').bad, ['종이색 url(x)']);
  assert.ok(!('tint' in readPaperMeta('[종이 · 흰]').paper));
  const p = readPassportSource(PASS);
  assert.equal(p.block.paint.tilt, 10);
  assert.equal(withPaint('[여권 도장]\n  도장: OK', '  ', p.block.paint).split('\n')[1], PASS.split('\n')[1]);
  const keys = (look) => paintGroups('paperboard', look).flatMap((g) => g.controls.map((c) => c.key));
  assert.deepEqual(keys('none-still'), ['zoom', 'tilt', 'depth']);
});

test('손전등·주파수·과호흡: 새 값이 읽히고, 없으면 예전 그대로예요', () => {
  const flash = parse('[손전등]\n단서: 열쇠\n크기: 크게\n찾는 시간: 1.5초\n금기 시간: 2초');
  assert.deepEqual([flash.block.clueMs, flash.block.tabooMs, flash.block.lightSize], [1500, 2000, 66]);
  const tune = parse('[주파수: 98.5]\n버티기: 2초\n잡음: 40%\n배경색: 남색\n바늘색: 노랑\n성공대사: 도망쳐');
  assert.deepEqual([tune.block.holdMs, tune.block.noise, tune.block.bgColor, tune.block.needleColor], [2000, 0.4, '#1f2a6b', '#f5d061']);
  assert.equal(tuneVars(tune.block)['--color-tune-voice'], '#ffffff');
  const breath = parse('[과호흡: 강함, 세기 150%, 빠르기 120%, 누르기 2.5초, 어둠 남색] 숨이 *막힌다*.');
  assert.deepEqual(breath.block, { ...breath.block, strength: 'strong', power: 1.5, speed: 1.2, holdMs: 2500, darkColor: '#1f2a6b' });
  for (const x of [flash, tune, breath]) { assert.deepEqual(x.issues, []); assert.deepEqual(saved(x.story).holdMs, x.block.holdMs); }
  assert.deepEqual(Object.keys(parse('[과호흡: 강함] 숨').block).filter((k) => /power|speed|hold|dark/.test(k)), []);
  assert.equal(readBreathHead('강하게').strength, 'strong');
  assert.equal(readBreathHead('세게').strength, 'strong');
  assert.deepEqual(tuneVars({}), {});
});

test('이상한 값은 버리고, 무전기·캐비닛에는 새 값이 없어요', () => {
  assert.equal(parse('[주파수: 98.5]\n버티기: 오래\n성공대사: 아').issues.length, 1);
  assert.equal(parse('[무전기: 4]\n버티기: 2초\n성공대사: 아').block.holdMs, undefined);
  const { story } = parse('[주파수: 98.5]\n성공대사: 아');
  const b = Object.values(story.scenes)[0].blocks[0];
  Object.assign(b, { holdMs: 1e9, noise: NaN, bgColor: 'red;x', needleColor: '#ffffff' });
  const out = saved(story);
  assert.deepEqual([out.holdMs, out.noise, out.bgColor, out.needleColor], [5000, undefined, undefined, '#ffffff']);
  assert.equal(readBreathHead('빠르기 900%').speed, 1.5, '너무 빨리 깜빡이지 않게');
});

test('장치 보며 고치기: 고친 줄만 바뀌고 나머지는 그대로 남아요', () => {
  const raw = '[손전등: 창고]\n단서: 열쇠\n크기: 보통\n금기: 거울 (메모)\n금기이동: #거울\n기억: a = 1';
  const m = readDeviceSource(raw);
  assert.equal(writeDeviceSource(m), raw);
  setDevice(m, 'lightColor', '#f5d061');
  setDevice(m, 'lightSize', 80);
  setDevice(m, 'clueMs', 1200);
  assert.equal(writeDeviceSource(m), '[손전등: 창고]\n찾는 시간: 1.2초\n빛: 노랑\n단서: 열쇠\n크기: 80\n금기: 거울 (메모)\n금기이동: #거울\n기억: a = 1');
  setDevice(m, 'lightColor', null); setDevice(m, 'clueMs', null); setDevice(m, 'lightSize', null);
  setDeviceText(m, 'text', '낡은 창고\n문은 닫혔다');
  assert.equal(writeDeviceSource(m), '[손전등]\n설명: 낡은 창고\n설명: 문은 닫혔다\n단서: 열쇠\n금기: 거울 (메모)\n금기이동: #거울\n기억: a = 1');
  assert.equal(parse(writeDeviceSource(m).replace(/\n금기[^\n]*/g, '').replace(/\n기억[^\n]*/, '')).block.text, '낡은 창고\n문은 닫혔다');

  const t = readDeviceSource('[라디오: 98.5]\n범위: 88.0 ~ 108.0\n대사: 아');
  setDeviceText(t, 'target', 101.3); setDeviceText(t, 'line', '도망쳐'); setDevice(t, 'tolerance', 0.6); setDevice(t, 'noise', 0.5);
  assert.equal(writeDeviceSource(t), '[라디오: 101.3]\n잡음: 50%\n오차: 0.6\n범위: 88.0 ~ 108.0\n성공대사: 도망쳐');
  setDevice(t, 'tolerance', null);
  assert.ok(!writeDeviceSource(t).includes('오차'));

  const h = readDeviceSource('[과호흡: 강함] 숨이 *막힌다*.');
  setDevice(h, 'power', 1.4); setDevice(h, 'holdMs', 3000);
  assert.equal(writeDeviceSource(h), '[과호흡: 강함, 세기 140%, 누르기 3.0초] 숨이 *막힌다*.');
  assert.equal(writeBreathHead({ strength: 'normal' }), '[과호흡]');
  assert.equal(readDeviceSource('[무전기: 4]\n성공대사: 아'), null);
  assert.equal(readDeviceSource('[캐비닛: 어둠]\n7번: 가'), null);
});

test('어떤 블록에 보며 고치기가 뜨는지, 새 CSS에 색을 직접 쓰지 않았는지', () => {
  const title = (raw) => visualBlockTitle({ type: parse(raw).block.type, block: parse(raw).block, raw });
  assert.equal(title('[주파수: 98.5]\n성공대사: 아'), '라디오 주파수 보며 고치기');
  assert.equal(title('[손전등]\n단서: 열쇠'), '손전등 보며 고치기');
  assert.equal(title('[과호흡] 숨'), '과호흡 보며 고치기');
  assert.equal(title('[무전기: 4]\n성공대사: 아'), '');
  assert.equal(title('[캐비닛: 어둠]\n7번: 가\n8번: 나'), '');
  assert.ok(!deviceGroups('flashlight').some((g) => g.controls.some((c) => c.key === 'tabooMs')));
  const css = readFileSync(new URL('../css/device-visual.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b|\brgba?\(/);
});
