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

test('폴더폰 통화 기록은 화자가 바뀔 때 한 줄을 비워서 보여줘요', async () => {
  const { spaceCallTranscript } = await import('../js/reader/blocks/flip-phone.js');
  const turn = '[[담당자]] "안녕하세요."　　[[나]] "확인 부탁드립니다."　　　[[담당자]] "알겠습니다."';
  assert.equal(spaceCallTranscript(turn), '[[담당자]] "안녕하세요."\n\n[[나]] "확인 부탁드립니다."\n\n[[담당자]] "알겠습니다."');
  assert.equal(spaceCallTranscript('부재중　　[[메모]] 내일 전화'), '부재중　　[[메모]] 내일 전화');
  assert.equal(spaceCallTranscript('[[담당자]] "한 문장　[[강조]] 이어서."'), '[[담당자]] "한 문장　[[강조]] 이어서."');
  assert.equal(spaceCallTranscript(''), '');
});
