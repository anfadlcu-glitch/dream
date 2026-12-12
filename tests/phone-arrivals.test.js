import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { cleanPhoneArrivals, phoneArrivalSetting } from '../js/engine/phone-arrivals.js';
import { PHONE_ARRIVAL_EXAMPLE, phoneArrivalLines } from '../js/editor/write/phone-arrivals-editor.js';
import { libraryItems } from '../js/editor/write/effect-library.js';

test('꺼진 폰 원고는 순서·이전 카톡·방 이름을 따로 저장한다',()=>{
  const source=['# 밤',...PHONE_ARRIVAL_EXAMPLE,'','다음 문장'].join('\n');
  const p=parseStory(source);assert.deepEqual(p.issues,[]);
  const ready=prepareStory(p.story);assert.deepEqual(ready.errors,[]);
  const [phone,next]=ready.story.scenes[ready.story.start].blocks;
  assert.equal(phone.chatRoom,'이준');
  assert.deepEqual(phone.arrivals.map(({text,delayMs})=>[text,delayMs]),[['야',550],['자?',850],['자냐고',850]]);
  assert.equal(phone.apps[0].text,'이준: 집 도착하면 말해.\n나: 응, 먼저 자.');
  assert.equal(next.text,'다음 문장');
  assert.ok(libraryItems('conversation','').some(i=>i.id==='device:phone-arrivals'));
});
test('알림 간격과 개수를 제한하고 폴더폰은 기존 방식 그대로다',()=>{
  assert.equal(phoneArrivalSetting('0.1초 | 이준 | 야',1),null);
  assert.equal(phoneArrivalSetting('0초 | 이준 | 야',0).delayMs,0);
  assert.equal(phoneArrivalSetting('13초 | 이준 | 야',0),null);
  const normalized=cleanPhoneArrivals(Array.from({length:15},()=>({from:' 이준 ',text:' 야 ',delayMs:12})));
  assert.equal(normalized.length,10);
  assert.equal(normalized[1].delayMs,300);
  const p=parseStory('# 밤\n[폴더폰]\n  알림도착: 0.8초 | 이준 | 야\n  문자: 이준: 안녕');
  const phone=p.story.scenes[p.story.start].blocks[0];
  assert.equal(phone.arrivals,undefined);
  assert.equal(phone.apps[0].text,'이준: 안녕');
});
test('작성 폼이 원래 메시지 앱 줄과 겹치지 않는 태그를 사용한다',()=>{
  const lines=phoneArrivalLines({room:'동아리',sender:'수현',history:'시간: 그때 말이야\n나: 응.',messages:'야\n자?\n자냐고',interval:1.2});
  const p=parseStory(['# 밤',...lines].join('\n'));
  assert.deepEqual(p.issues,[]);
  const [phone]=p.story.scenes[p.story.start].blocks;
  assert.equal(phone.apps[0].text,'시간: 그때 말이야\n나: 응.');
  assert.equal(phone.arrivals[2].delayMs,1200);
  assert.equal(phoneArrivalLines({sender:'x',messages:'y',interval:0.1}),null);
});
