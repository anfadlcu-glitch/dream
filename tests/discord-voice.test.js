import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultDiscordVoice, normalizeDiscordVoice, writeDiscordVoiceSource } from '../js/engine/discord-voice.js';
import { parseStory } from '../js/editor/parser.js';
import { boardUnits } from '../js/editor/write/block-board.js';
import { prepareStory } from '../js/engine/story.js';
import { hasReaderSound } from '../js/reader/entry-preferences.js';
import { isPausing } from '../js/engine/player.js';
import { drawDiscordVoice } from '../js/reader/blocks/discord-voice.js';

test('Explicit Discord call round-trips in writer and retains prose, cue, mute, timing and work-sound choice',()=>{
 const b=defaultDiscordVoice();
 b.lines[0].cue='아주 작게';
 b.lines[0].cueAfter='가나다\n'.repeat(330);
 b.lines[0].pauseWork=true;
 b.lines[0].cueSound='heartbeat';
 b.members[1].muted=true;
 b.workSounds=false;
 const source=writeDiscordVoiceSource(b);
 const parsed=parseStory(source+'\n\n다음 장면');
 assert.deepEqual(parsed.issues,[]);
 assert.deepEqual(parsed.story.scenes.s1.blocks[0],b);
 assert.deepEqual(boardUnits(parsed,source+'\n\n다음 장면').map(x=>x.type),['discord_voice','narration']);
 assert.equal(boardUnits(parsed,source)[0].blocked,false);
 assert.deepEqual(prepareStory(parsed.story).story.scenes.s1.blocks[0],b);
 assert.equal(hasReaderSound(parsed.story),true);
 assert.equal(isPausing(b),true);
});
test('Direct voice syntax and Discord chat are separate',()=>{
 const result=parseStory('[디코통화: 밤 | 개인서버]\n  시작시간: 02:14\n  재생: 탭\n  참가자: 켄마 | 🐈 | #08090a | 음소거\n  켄마: 안녕 (4초)\n\n[디코: 개인서버 | 메시지]\n  켄마: 읽었어');
 const [call,chat]=result.story.scenes.s1.blocks;
 assert.equal(call.type,'discord_voice');
 assert.equal(call.initialSeconds,134);
 assert.equal(call.playMode,'tap');
 assert.equal(call.members[0].muted,true);
 assert.equal(call.lines[0].delay,4);
 assert.equal(chat.type,'guild');
});
test('Member IDs are stable, invalid speakers get reassigned, input is bounded and sanitized',()=>{
 const b=normalizeDiscordVoice({type:'discord_voice',members:[{id:1,name:'켄마',color:'url(evil)'},{id:'1',name:'나'}, {},{},{}],lines:[{id:1,memberId:'missing',text:'한 줄',delay:-3,cueSound:'madeup',extra:true}]});
 assert.equal(b.members.length,4);
 assert.equal(new Set(b.members.map(m=>m.id)).size,4);
 assert.equal(b.members[0].color,'#08090a');
 assert.equal(b.lines[0].memberId,'1');
 assert.equal(b.lines[0].delay,0);
 assert.equal(b.lines[0].cueSound,undefined);
 assert.equal(b.lines[0].extra,undefined);
});
class Node {
 constructor(){this.children=[];this.attr={};this.handlers={};this.style={};this.classList={toggle(){}};}
 append(...v){this.children.push(...v);}
 replaceChildren(...v){this.children=v;}
 setAttribute(k,v){this.attr[k]=v;}
 getAttribute(k){return this.attr[k];}
 addEventListener(k,v){this.handlers[k]=v;}
 all(cls){return [...(this.className?.split(' ').includes(cls)?[this]:[]),...this.children.flatMap(n=>n instanceof Node?n.all(cls):[])];}
 click(){this.handlers.click?.({stopPropagation(){}});}
}
test('Reader grows one transcript in tap mode and completes with all lines preserved without microphone access',()=>{
 const prev=globalThis.document;let root,done=0,dispose,cleanup=0;
 globalThis.document={createElement:()=>new Node,createElementNS:()=>new Node,createTextNode:t=>t,hidden:false,addEventListener(){},removeEventListener(){cleanup++;}};
 try {
  const b=defaultDiscordVoice();b.playMode='tap';b.lines.push({id:'2',memberId:'me',text:'둘째',delay:2.2},{id:'3',memberId:'kenma',text:'셋째',delay:2.2});
  const ctx={text:v=>v,append:n=>{root=n;},onDispose:fn=>{dispose=fn;},onChoose:()=>{done++;},reduceMotion:true};
  assert.equal(drawDiscordVoice(b,ctx),1);
  assert.equal(root.all('dvc-line').length,1);
  root.all('dvc-control')[0].click();assert.equal(root.all('dvc-control')[0].attr['aria-pressed'],'true');
  root.all('dvc-next')[0].click(); assert.equal(root.all('dvc-line').length,2);
  root.all('dvc-leave')[0].click();assert.equal(root.all('dvc-line').length,3);assert.equal(done,1);
  dispose();assert.equal(cleanup,1);
  assert.equal(drawDiscordVoice(b,{...ctx,instant:true}),0);
  assert.equal(root.all('dvc-line').length,3);
 } finally {globalThis.document=prev;}
});
