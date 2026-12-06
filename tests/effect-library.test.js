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
