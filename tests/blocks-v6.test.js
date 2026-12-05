// 6버전: 화면 가운데 팝업 시스템창(버튼), 가상 휴대폰(기억 저장), 이름 밑줄 표식
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepareStory, CURRENT_SCHEMA_VERSION } from '../js/engine/story.js';
import { newGame, step, choose, isPausing, phoneMemoryApps, blockOptions } from '../js/engine/player.js';
import { checkStory } from '../js/engine/check.js';
import { fillText, NAME_MARK_START, NAME_MARK_END } from '../js/engine/names.js';

const base = (blocks, extra = {}) => prepareStory({
  schemaVersion: 6, meta: { id: 't', title: 't' }, start: 's',
  variables: {
    ok: { type: 'flag', initial: false },
    key: { type: 'flag', initial: false },
    voice: { type: 'flag', initial: false },
  },
  scenes: { s: { blocks: [...blocks, { type: 'ending', endingId: 'e' }] }, other: { blocks: [{ type: 'ending', endingId: 'e' }] } },
  endings: { e: { title: 'e' } },
  ...extra,
});

test('6버전 이상으로 올라감', () => {
  assert.ok(CURRENT_SCHEMA_VERSION >= 6);
});

test('팝업 시스템창: 버튼을 누르기 전까지 멈추고, 누르면 그 버튼의 효과·이동이 적용', () => {
  const { story } = base([{ type: 'system', display: 'popup', text: '의뢰', buttons: [{ text: '수락', effects: [{ set: 'ok', value: true }] }, { text: '거절', goto: 'other' }] }]);
  let game = newGame(story);
  const r = step(story, game);
  assert.equal(r.block.type, 'system');
  assert.ok(isPausing(r.block));
  assert.equal(step(story, r.game).index, 0, '안 누르면 계속 그 자리');
  const accepted = choose(story, r.game, r.index, 0).game;
  assert.equal(accepted.vars.ok, true);
  assert.equal(accepted.sceneId, 's');
  const refused = choose(story, r.game, r.index, 1);
  assert.equal(refused.moved, true);
  assert.equal(refused.game.sceneId, 'other');
});

test('팝업 버튼이 없으면 [확인] 하나, 글 사이 시스템창은 멈추지 않음', () => {
  assert.deepEqual(blockOptions({ type: 'system', display: 'popup' }).map((o) => o.text), ['확인']);
  assert.equal(isPausing({ type: 'system' }), false);
  const { story } = base([{ type: 'system', text: '그냥 알림' }]);
  const r = step(story, newGame(story));
  assert.equal(r.game.index, 1, '바로 다음으로');
});

test('가상 휴대폰: 연 앱의 기억만 저장되고 수첩에 들어감', () => {
  const { story } = base([{
    type: 'phone', lock: { code: '1205' },
    apps: [
      { app: 'messages', text: '누구: 안녕' },
      { app: 'notes', text: '기록', memory: '열쇠 위치', effects: [{ set: 'key', value: true }] },
      { app: 'voice', text: '녹음', memory: '목소리', effects: [{ set: 'voice', value: true }] },
    ],
  }]);
  const r = step(story, newGame(story));
  assert.equal(r.block.type, 'phone');
  assert.deepEqual(phoneMemoryApps(r.block), [1, 2]);

  const onlyNotes = choose(story, r.game, r.index, 0, { opened: [0, 1] }).game;
  assert.equal(onlyNotes.vars.key, true);
  assert.equal(onlyNotes.vars.voice, false, '안 연 앱의 기억은 저장 안 됨');
  assert.deepEqual(onlyNotes.items, [{ kind: 'memory', name: '열쇠 위치' }]);
  assert.deepEqual(onlyNotes.trail.at(-1), { index: 0, option: 0, opened: [1] }, '불러오기 때 다시 그릴 정보');

  const nothing = choose(story, r.game, r.index, 0, { opened: [] }).game;
  assert.equal(nothing.vars.key, false);
  assert.deepEqual(nothing.items, []);
});

test('가상 휴대폰: 모르는 앱·배경화면은 버리고 빨간 숫자는 0~99', () => {
  const { story } = base([{ type: 'phone', wallpaper: 'url(x)', apps: [{ app: 'hack', text: 'x' }, { app: 'notes', badge: 500 }] }]);
  const b = story.scenes.s.blocks[0];
  assert.equal(b.wallpaper, undefined);
  assert.deepEqual(b.apps.map((a) => a.app), ['notes']);
  assert.equal(b.apps[0].badge, 99);
});

test('팝업 띄우는 방식도 정해진 값만', () => {
  const { story } = base([{ type: 'system', display: 'fullscreen; x', text: 'a' }]);
  assert.equal(story.scenes.s.blocks[0].display, undefined);
});

test('검사기: 팝업 버튼의 이동도 연결로 보고, 앱 없는 휴대폰은 경고', () => {
  const { story } = base([{ type: 'system', display: 'popup', text: 'a', buttons: [{ text: '가기', goto: 'other' }] }, { type: 'phone', apps: [] }]);
  const { issues } = checkStory(story);
  assert.ok(!issues.some((i) => i.code === 'orphanScene' || /연결/.test(i.message) && /other/.test(i.message)));
  assert.ok(issues.some((i) => /앱이 하나도/.test(i.message)));
});

test('이름 밑줄 표식: 드림주 이름 자리만 감싸고 변수 값은 그대로', () => {
  const out = fillText('{이름:은} 웃었다. 호감도 {$v}', { names: { 이름: '하루' }, vars: { v: 3 }, mark: true });
  assert.equal(out, `${NAME_MARK_START}하루는${NAME_MARK_END} 웃었다. 호감도 3`);
  assert.equal(fillText('{이름}', { names: { 이름: '하루' } }), '하루', '표식은 원할 때만');
  // 작가 글에 표식 글자를 몰래 넣어도 지워짐
  assert.equal(fillText(`${NAME_MARK_START}가짜${NAME_MARK_END}`, { mark: true }), '가짜');
});

test('휴대폰 견본 작품은 깨끗하고 두 엔딩 모두 갈 수 있다', () => {
  const raw = JSON.parse(readFileSync(new URL('../stories/phone.json', import.meta.url), 'utf8'));
  const { story, errors, warnings } = prepareStory(raw);
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
  const { issues, stats } = checkStory(story);
  assert.deepEqual(issues, []);
  assert.deepEqual([...stats.reachedEndings].sort(), ['door', 'wait']);
});
