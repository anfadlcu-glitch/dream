import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { checkStory } from '../js/engine/check.js';
import { choose, isPausing, newGame, step } from '../js/engine/player.js';

test('새 공지 8종을 원고에서 각각 올바른 블록으로 읽는다', () => {
  const { story, issues } = parseStory([
    '[공지: 기본] 임무가 도착했습니다.',
    '[공지: 푸시] 메시지 | 문을 열지 마.',
    '[공지: 경고] 출입 금지.',
    '[공지: 토스트] 기억이 저장됐습니다.',
    '[공지: 위젯] 01:02 | 부재중 1건',
    '[공지: 시계] 01:14 | 12월 5일 토요일 | 배터리 3%',
    '[공지: 재난] 관리사무소 | B동 출입 통제',
    '[공지: 퀘스트] 출구 찾기 | 보상: 열쇠 | 추가 보상: 지도',
  ].join('\n'));
  assert.deepEqual(issues, []);
  assert.deepEqual(story.scenes.s1.blocks.slice(0,8), [
    {type:'system', style:'alert', display:'popup', notice:'basic', text:'임무가 도착했습니다.'},
    {type:'notice', style:'push', label:'메시지', text:'문을 열지 마.'},
    {type:'system', style:'warning', display:'popup', notice:'warning', text:'출입 금지.'},
    {type:'notice', style:'toast', text:'기억이 저장됐습니다.'},
    {type:'notice', style:'widget', label:'01:02', text:'부재중 1건'},
    {type:'clock', time:'01:14', date:'12월 5일 토요일', status:'배터리 3%'},
    {type:'notice', style:'disaster', label:'관리사무소', text:'B동 출입 통제'},
    {type:'notice', style:'quest', label:'출구 찾기', text:'보상: 열쇠 | 추가 보상: 지도'},
  ]);
  assert.deepEqual(story.scenes.s1.blocks.slice(0,8).map(isPausing), [true,false,true,false,false,true,false,false]);
  assert.deepEqual(checkStory(story).issues, []);
});

test('기존 시스템/경고의 제목·멀티라인·선택지 분기와 낡은 종이 공지 호환', () => {
  const legacy = parseStory([
    '# 처음','[시스템: 안내]','목표를 골라요.',
    '? 계속 -> # 안내판', '? 나가기 -> # 경고',
    '# 안내판','[공지: 낡은]','  통행금지', '[엔딩: 안내판]',
    '# 경고','[경고: 금지] 발밑을 보세요.','? 확인', '[엔딩: 경고]',
  ].join('\n'));
  assert.deepEqual(legacy.issues, []);
  const { story, warnings } = prepareStory(legacy.story);
  assert.deepEqual(warnings, []);
  assert.equal(story.scenes.s1.blocks[0].title, '안내');
  assert.equal(story.scenes.s1.blocks[0].text, '목표를 골라요.');
  assert.equal(story.scenes.s2.blocks[0].type, 'poster');
  assert.equal(story.scenes.s2.blocks[0].style, 'old');
  assert.equal(story.scenes.s3.blocks[0].notice, 'warning');
  assert.equal(story.scenes.s3.blocks[0].title, '금지');
  const start = step(story, newGame(story));
  assert.equal(choose(story, start.game, start.index, 0).game.sceneId, 's2');
  assert.equal(choose(story, start.game, start.index, 1).game.sceneId, 's3');
  assert.equal([...checkStory(story).stats.reachedEndings].length, 2);
});

test('저장된 옛 기본 팝업을 연결하지만, 고른 스킨과 인라인 연출은 유지한다', () => {
  const { story: old } = parseStory('원고');
  old.schemaVersion = 17;
  old.scenes.s1.blocks = [
    { type:'system', style:'alert', display:'popup', text:'기존' },
    { type:'system', style:'warning', display:'popup', text:'기존' },
    { type:'system', skin:'memo', tint:'pink', style:'alert', display:'popup', text:'꾸민 팝업' },
    { type:'system', style:'warning', display:'inline', text:'인라인' },
  ];
  const { story } = prepareStory(old);
  assert.deepEqual(story.scenes.s1.blocks.map((b) => b.notice), ['basic','warning',undefined,undefined]);
  assert.equal(story.scenes.s1.blocks[2].skin, 'memo');
  assert.equal(story.scenes.s1.blocks[2].tint, 'pink');
});

test('공지에 | 또는 시간이 빠지면 원고에서 고칠 줄 번호를 알려 준다', () => {
  const parsed = parseStory('[공지: 푸시] 문을 열지 마.\n[공지: 위젯] 31:22 | 연결 실패\n[공지: 퀘스트] 목표 |');
  assert.deepEqual(parsed.issues.map((i) => [i.line, i.severity]), [[1,'error'],[2,'error'],[3,'error']]);
});
