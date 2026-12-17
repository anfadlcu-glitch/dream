import { test } from 'node:test';
import assert from 'node:assert/strict';
import { messengerReceipt } from '../js/reader/blocks/messenger.js';
import { prepareStory } from '../js/engine/story.js';

test('안 읽음 고정은 상대 말풍선에도, 빠르게 넘기거나 이어읽기에도 적용', () => {
  assert.deepEqual(messengerReceipt({from:'c2', keepUnread:true}, {instant:true}), {visible:true, held:true, readAfter:null});
  assert.equal(messengerReceipt({from:'c2'}).visible,false);
  assert.equal(messengerReceipt({from:'c2', keepUnread:true}, {show:false}).visible,false);
  assert.equal(messengerReceipt({from:'me', readAfter:1000}, {instant:true}).visible,false);
  assert.equal(messengerReceipt({from:'me', readAfter:1000}).readAfter,1000);
});
test('원고 검증은 안 읽음 고정과 명시적으로 읽는 시점을 보존한다', () => {
  const story={meta:{id:'receipt',title:'Receipt'},start:'s1',characters:{c2:{name:'친구'}},scenes:{s1:{blocks:[{type:'messenger',messages:[
    {from:'c2',text:'메시지',keepUnread:true},
    {readAll:true},
    {from:'c2',text:'일반 메시지',keepUnread:'true'},
  ]}] }},endings:{}};
  const result=prepareStory(story);
  assert.deepEqual(result.errors,[]);
  const messages=result.story.scenes.s1.blocks[0].messages;
  assert.deepEqual(messages.map(m=>[m.keepUnread,m.readAll]),[[true,undefined],[undefined,true],[undefined,undefined]]);
});
