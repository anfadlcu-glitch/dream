// 폴더폰: [폰]과 같은 줄, model: 'flip'
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';

const phoneOf = (story) => Object.values(story.scenes).flatMap((s) => s.blocks).find((b) => b.type === 'phone');

test('[폴더폰: 비밀번호]는 폴더폰 모양 휴대폰이고, 앱 아래 줄은 그 앱 내용에 이어져요', () => {
  const r = parseStory(`# 방
[폴더폰: 0417]
  날짜: 2007.03.02 (금)
  시간: 23:41
  문자: 윤서진: 오늘 밤 열 시
  나: 알았어
  메모: 3월 2일
  [[말하지 마]]
  기억: 그날의 메모
끝.`);
  assert.deepEqual(r.issues, []);
  const p = phoneOf(r.story);
  assert.equal(p.model, 'flip');
  assert.equal(p.lock.code, '0417');
  assert.deepEqual([p.time, p.date], ['23:41', '2007.03.02 (금)']);
  assert.deepEqual(p.apps.map((a) => [a.app, a.text]), [['messages', '윤서진: 오늘 밤 열 시\n나: 알았어'], ['notes', '3월 2일\n[[말하지 마]]']]);
  assert.equal(p.apps[1].memory, '그날의 메모');
});

test('[폰]은 그대로 스마트폰, 모르는 모양 값은 지워져요', () => {
  const raw = parseStory('# 방\n[폰]\n  메모: 안녕\n끝.').story;
  assert.equal(phoneOf(raw).model, undefined);
  phoneOf(raw).model = 'brick';
  assert.equal(phoneOf(prepareStory(raw).story).model, undefined);
});
