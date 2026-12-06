import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EFFECTS, effectResults, wrapCutLine } from '../js/editor/write/effect-library.js';
import { applyTool } from '../js/editor/write/doc.js';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';

test('통합 보관함에서 전체 검색, 최근 사용, 새 연출, 기존 8종 공지에 접근할 수 있다', () => {
  assert.equal(EFFECTS.length, new Set(EFFECTS.map((effect) => effect.id)).size);
  assert.equal(effectResults('home', '독백')[0].id, 'fx:type');
  assert.equal(effectResults('talk', '전등 꺼짐')[0].id, 'sound:electrical-fade');
  assert.equal(effectResults('home', '눈 뜨기')[0].id, 'cut:eyelids');
  assert.equal(effectResults('home', '', ['paper:crumple'])[0].id, 'paper:crumple');
  assert.equal(effectResults('notice', '').filter((item) => item.id.startsWith('notice:')).length, 8);
  assert.equal(EFFECTS.filter(({ fresh }) => fresh).length, 11);
});

test('새 화면 전환 2종과 소리 3종이 텍스트에서 리더 블록까지 유지된다', () => {
  const draft = '# 복도\n[전환: 눈뜨기] 복도다.\n\n[소리: 물방울]\n\n[전환: 잔상] 꿈이었다.\n\n[소리: 열쇠 꾸러미]\n\n[소리: 전등 꺼짐] 어두워졌다.\n\n[엔딩: 귀가]';
  const parsed = parseStory(draft);
  assert.equal(parsed.issues.length, 0);
  const { story } = prepareStory(parsed.story);
  const blocks = story.scenes[story.start].blocks;
  assert.deepEqual(blocks.filter(({ type }) => type === 'cut').map(({ style }) => style), ['eyelids', 'dissolve']);
  assert.deepEqual(blocks.map(({ sfx }) => sfx).filter(Boolean), ['water-drop', 'key-jingle', 'electrical-fade']);
});

test('현재 문장 앞에 전환을 두거나 타자를 적용해도 원고 줄과 선택지의 들여쓰기를 유지한다', () => {
  const text = '# 입구\n? 문을 연다\n  한 발을 디뎠다.\n? 돌아간다\n  밖으로 나왔다.';
  const start = text.indexOf('한 발');
  assert.equal(wrapCutLine(text, start, start, '잔상').text,
    text.replace('  한 발', '  [전환: 잔상]\n  한 발'));
  assert.equal(wrapCutLine(text, text.indexOf('?'), text.indexOf('?'), '눈뜨기').text, text);
  assert.equal(applyTool(text, start, start + 2, 'type').text, text.replace('  한 발', '  [타자] 한 발'));
});

test('경기장 소리 5종을 보관함 검색에서 찾아 원고에 태그로 쓸 수 있다', () => {
  const courtSounds = [
    ['호루라기', 'court-whistle'],
    ['타임아웃 휘슬', 'court-timeout'],
    ['경기 종료 휘슬', 'court-match-end'],
    ['배구공 탕 탕', 'volleyball-bounce'],
    ['배구화 끼긱 끼긱', 'court-shoe-squeak'],
  ];
  for (const [label, id] of courtSounds) {
    assert.equal(effectResults('sound', label)[0].id, `sound:${id}`);
    const parsed = parseStory(`# 체육관\n[소리: ${label}] 코트가 술렁였다.\n\n[엔딩: 경기 시작]`);
    assert.equal(parsed.issues.length, 0);
    const { story } = prepareStory(parsed.story);
    assert.equal(story.scenes[story.start].blocks[0].sfx, id);
  }
});

test('경기·로맨스와 공포·연출의 기본·접힌 도구 및 기존 바로가기를 유지한다', () => {
  const court = effectResults('court', '');
  assert.deepEqual(court.filter(({ more }) => !more).map(({ label }) => label), [
    '점수판 넘기기', '리시브 타이밍', '하이파이브', '응원 함성', '테이핑 해주기', '타임아웃·시합 종료',
  ]);
  assert.deepEqual(court.filter(({ more }) => more).map(({ label }) => label), [
    '이어폰 나눠 끼기', '창문 김 닦기', '매니저 노트', '관중석 시선 선택', '눈맞춤', '창문에 이어 그리기',
    '작전타임 보급', '날아오는 공 잡기', 'MVP 수첩',
  ]);
  assert.ok(court.every((item) => !effectResults('device', '').includes(item)));
  assert.ok(effectResults('home', '반쪽 하트').some(({ id, more }) => id === 'device:windowdraw' && more));
  assert.equal(effectResults('home', '', ['device:scoreboard'])[0].category, 'court');
  assert.deepEqual(effectResults('fx', '').filter(({ more }) => !more).map(({ id }) => id),
    ['system', 'warning', 'sound', 'type', 'blood', 'blackout', 'shake', 'spoiler'].map((id) => `fx:${id}`));
  assert.ok(effectResults('fx', '').find(({ id }) => id === 'fx:sceneCut').more);
  assert.ok(effectResults('notice', '').some(({ id }) => id === 'fx:warning'));
  assert.ok(effectResults('paper', '').some(({ id }) => id === 'paper:wipeFog'));
});
