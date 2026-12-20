import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EFFECTS, effectResults, LIBRARY_SHELVES, libraryItems, wrapCutLine } from '../js/editor/write/effect-library.js';
import { applyTool } from '../js/editor/write/doc.js';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';

test('통합 보관함에서 전체 검색, 최근 사용, 새 연출, 기존 8종 공지와 카톡 알림에 접근할 수 있다', () => {
  assert.equal(EFFECTS.length, new Set(EFFECTS.map((effect) => effect.id)).size);
  assert.equal(effectResults('home', '독백')[0].id, 'fx:type');
  assert.equal(effectResults('talk', '전등 꺼짐')[0].id, 'sound:electrical-fade');
  assert.equal(effectResults('talk', '풀벌레')[0].id, 'sound:night-insects');
  assert.equal(effectResults('home', '눈 뜨기')[0].id, 'cut:eyelids');
  assert.equal(effectResults('home', '', ['paper:crumple'])[0].id, 'paper:crumple');
  assert.equal(effectResults('notice', '').filter((item) => item.id.startsWith('notice:') && item.id !== 'notice:카톡').length, 8);
  assert.equal(EFFECTS.filter(({ fresh }) => fresh).length, 26);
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

test('경기장 소리 6종을 보관함 검색에서 찾아 원고에 태그로 쓸 수 있다', () => {
  const courtSounds = [
    ['호루라기', 'court-whistle'],
    ['관중 함성', 'crowd-cheer'],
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

test('경기·로맨스는 기본 여섯 도구를 앞에 두고 예전 연출 ID를 유지한다', () => {
  const sports = effectResults('court', '');
  assert.deepEqual(sports.filter(({ more }) => !more).map(({ id }) => id),
    ['device:scoreboard', 'device:receive', 'device:highfive', 'device:cheer', 'device:courtTaping', 'device:courtCall']);
  assert.equal(effectResults('home', '', ['paper:managerNote'])[0].category, 'court');
  assert.ok(!effectResults('device', '').some(({ id }) => id === 'device:scoreboard'));
  assert.ok(effectResults('court', '').some(({ id }) => id === 'flow:matchclock'));
});

test('시스템창과 경고는 공지와 연출에서 같은 카드로 나오며 검색 결과에 중복되지 않는다', () => {
  const notice = effectResults('notice', '');
  for (const [id, oldId, query] of [['notice:기본', 'fx:system', '시스템창'], ['notice:경고', 'fx:warning', '경고창']]) {
    const card = notice.find((item) => item.id === id);
    assert.ok(card.alternatives.length);
    assert.equal(effectResults('fx', '').find((item) => item.id === id), card);
    assert.equal(effectResults('home', '', [oldId])[0], card);
    assert.deepEqual(effectResults('home', query).map((item) => item.id), [id]);
  }
});

test('보관함은 9개 탭과 각 연출의 실제 용도에 맞는 분류를 제공한다', () => {
  assert.deepEqual(LIBRARY_SHELVES.map(([, label]) => label),
    ['추천', '메신저', '알림', '방송·커뮤니티', '소품', '상호작용', '화면연출', '소리', '분기점']);
  const examples = {
    messenger: ['talk:kakao', 'talk:dm', 'talk:call', 'talk:teamChat'],
    notification: ['notice:카톡', 'notice:푸시', 'notice:기본', 'notice:경고'],
    community: ['talk:live', 'talk:anon', 'talk:story', 'talk:fictionForum'],
    props: ['paper:journal', 'paper:album', 'device:phone', 'notice:시계'],
    interaction: ['device:lock', 'paper:wipeFog', 'device:scoreboard', 'device:tapscore'],
    visual: ['fx:teary', 'effect:meteor', 'fx:spoiler'],
    sound: ['sound:knock', 'fx:rainStart', 'fx:ambienceCut'],
    branch: ['flow:choice', 'flow:memory', 'flow:courtLook'],
  };
  for (const [tab, ids] of Object.entries(examples)) {
    const actual = new Set(libraryItems(tab, '').map(({ id }) => id));
    for (const id of ids) assert.ok(actual.has(id), `${id} → ${tab}`);
  }
  assert.equal(libraryItems('home', '', ['talk:anon'])[0].id, 'talk:anon');
  assert.deepEqual(libraryItems('notice', ''), libraryItems('notification', ''));
  assert.ok(libraryItems('messenger', '게임 방송').some(({ id }) => id === 'talk:live'));
});
