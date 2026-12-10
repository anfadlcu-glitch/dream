// 가상 컴퓨터(바탕화면) 블록
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { desktopIcon, cleanDesktop } from '../js/engine/desktop.js';
import { blockOptions, choose, newGame } from '../js/engine/player.js';

const SRC = `# 서재
[컴퓨터: dy0612]
  사용자: 김도윤
  힌트: 동생 생일
  배경: 바다
  메모 일기.txt: 3월 2일
  오늘도 그 사람이 왔다.
  아이콘: 일기장
  기억: 일기 속 그 사람
  폴더 업무자료: 계약서.pdf | 서명이 이상하다
  녹음 통화.m4a: 3주 전 | 덮어
  암호: 0417
  암호힌트: 사건 날짜
  휴지통: 유서.hwp | 미안하다
끝.`;

const desktopOf = (r) => Object.values(r.story.scenes).flatMap((s) => s.blocks).find((b) => b.type === 'desktop');

test('[컴퓨터] 원고를 바탕화면 파일로 읽어요', () => {
  const r = parseStory(SRC);
  assert.deepEqual(r.issues, []);
  const d = desktopOf(r);
  assert.equal(d.user, '김도윤');
  assert.deepEqual(d.lock, { code: 'dy0612', hint: '동생 생일' });
  assert.equal(d.wallpaper, 'ocean');
  assert.deepEqual(d.files.map((f) => [f.kind, f.name]), [['text', '일기.txt'], ['folder', '업무자료'], ['audio', '통화.m4a'], ['trash', '휴지통']]);
  assert.equal(d.files[0].text, '3월 2일\n오늘도 그 사람이 왔다.');
  assert.equal(d.files[0].icon, '📔');
  assert.equal(d.files[0].memory, '일기 속 그 사람');
  assert.deepEqual(d.files[2].lock, { code: '0417', hint: '사건 날짜' });
});

test('아이콘은 그림 이름이나 이모지 하나만', () => {
  assert.equal(desktopIcon('자물쇠'), '🔒');
  assert.equal(desktopIcon('📷'), '📷');
  assert.equal(desktopIcon('❤️'), '❤️');
  for (const bad of ['<img src=x>', 'abc', '📷📷📷📷📷📷📷📷📷', '', 'url(javascript:1)']) assert.equal(desktopIcon(bad), null, bad);
  const b = { type: 'desktop', files: [{ kind: 'text', name: 'a', icon: '<b>', text: 'x' }, { kind: 'evil', name: 'b' }], wallpaper: 'x', lock: { code: '1 2' } };
  cleanDesktop(b);
  assert.equal(b.files.length, 1);
  assert.equal(b.files[0].icon, undefined);
  assert.equal(b.wallpaper, 'night');
  assert.equal(b.lock, undefined);
});

test('연 파일의 기억만 저장돼요', () => {
  const { story } = parseStory(SRC);
  const prepared = prepareStory(JSON.parse(JSON.stringify(story)));
  const fixed = prepared.story ?? prepared;
  const scene = fixed.scenes[fixed.start];
  const index = scene.blocks.findIndex((b) => b.type === 'desktop');
  assert.equal(blockOptions(scene.blocks[index]).length, 1);
  let game = newGame(fixed);
  game = { ...game, sceneId: fixed.start };
  const skip = choose(fixed, game, index, 0, { opened: [1] });
  assert.ok(!(skip.game.items ?? []).some((it) => it.name === '일기 속 그 사람'));
  const got = choose(fixed, game, index, 0, { opened: [0, 1] });
  assert.ok(got.game.items.some((it) => it.kind === 'memory' && it.name === '일기 속 그 사람'));
});
