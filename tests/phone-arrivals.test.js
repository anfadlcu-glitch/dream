import { linkedPopupRoom, phonePopupMessages } from '../js/engine/phone-arrivals.js';
import { choose, newGame } from '../js/engine/player.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { cleanPhoneArrivals, phoneArrivalSetting } from '../js/engine/phone-arrivals.js';
import { PHONE_ARRIVAL_EXAMPLE, phoneArrivalLines, patchPhonePopup } from '../js/editor/write/phone-arrivals-editor.js';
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
  assert.ok(libraryItems('conversation','').some(i=>i.id==='device:phone'));
  assert.ok(!libraryItems('conversation','').some(i=>i.id==='device:phone-arrivals'));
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

test('기존 스마트폰 블록에 알림만 얹거나 빼도 암호와 앱 원고가 그대로다', () => {
  const source = '[폰: 1205]\r\n  시간: 02:30\r\n  알림: 기존 알림\r\n  메시지: 이준: 먼저 자.\r\n  메모: 단서';
  const opt = patchPhonePopup(source, { room:'이준', rows:'0.5초 | 이준 | 야\n0.85초 | 이준 | 자?' });
  assert.ok(opt.includes('알림도착: 0.85초 | 이준 | 자?'));
  assert.equal(patchPhonePopup(opt, { room:'이준', rows:'' }), source);
  const parsed=parseStory('# 밤\n'+opt).story;
  const [phone]=parsed.scenes[parsed.start].blocks;
  assert.equal(phone.lock.code,'1205');
  assert.equal(phone.apps[0].text,'이준: 먼저 자.');
  assert.equal(patchPhonePopup('[폴더폰]', {room:'이준',rows:'0.5초 | 이준 | 야'}),null);
});

test('알림 선택은 같은 이름의 바로 다음 카톡에서만 이전·새 메시지를 이어 붙인다', () => {
  const source = ['# 밤', ...PHONE_ARRIVAL_EXAMPLE, '', '[카톡: 이준]', '@나: 안 자.', '', '그 뒤의 이야기'].join('\n');
  const result=parseStory(source);
  assert.deepEqual(result.issues,[]);
  const {story} = prepareStory(result.story);
  const [phone,room,narration] = story.scenes[story.start].blocks;
  assert.equal(linkedPopupRoom(phone,room), true);
  assert.equal(linkedPopupRoom(phone,{...room,room:'다른 방'}), false);
  assert.equal(linkedPopupRoom(phone,narration), false);
  const state=choose(story,newGame(story),0,0,{opened:[],phoneArrived:1}).game;
  assert.equal(state.trail[0].phoneArrived,1);
  assert.deepEqual(phonePopupMessages(phone,state.trail[0].phoneArrived,story.characters).map(r=>[r.text,r.preloaded]), [
    ['집 도착하면 말해.',true], ['응, 먼저 자.',true], ['야',true], ['자?',false], ['자냐고',false],
  ]);
  assert.equal(choose(story,newGame(story),0,0,{opened:[]}).game.trail[0].phoneArrived,undefined);
});
