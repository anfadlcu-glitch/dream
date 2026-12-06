import test from 'node:test';
import assert from 'node:assert/strict';
import {vaultExample, vaultData, VAULT_PUZZLES} from '../js/engine/vault.js';
import {prepareStory} from '../js/engine/story.js';
import {checkStory} from '../js/engine/check.js';
import {blockOptions,choose,isPausing,newGame,step} from '../js/engine/player.js';
import {parseStory} from '../js/editor/parser.js';
import {TOOL_GROUPS} from '../js/editor/write/groups.js';

const checkFixture = (block) => ({meta:{id:'vault-test',title:'금고'}, start:'intro',reader:{fields:{}},
  variables:{ opened:{type:'flag',initial:false} },
  scenes:{intro:{blocks:[block]},out:{blocks:[{type:'ending',endingId:'success'}]}},
  endings:{success:{title:'성공',kind:'good'}}});

for(const puzzle of VAULT_PUZZLES) test('금고 퍼즐 지원: '+puzzle, () => {
  const b=vaultExample(puzzle); b.success={goto:'out',effects:[{set:'opened',value:true}]};
  const checked=checkFixture(b);
  const prepared=prepareStory(checked);
  assert.deepEqual(prepared.errors,[]);
  const s=prepared.story;
  const entry=step(s,newGame(s));
  assert.ok(isPausing(entry.block));
  assert.equal(blockOptions(entry.block)[0].goto,'out');
  const result=choose(s,entry.game,entry.index,0);
  assert.equal(result.game.sceneId,'out');
  assert.equal(result.game.vars.opened,true);
  assert.deepEqual(checkStory(checked).stats.reachedEndings,['success']);
});
test('조작 퍼즐 잘못된 값은 무음 진행 대신 발행 검사에서 잡는다',()=>{
  assert.equal(vaultData('clockHands',{hour:33,minute:7}),null);
  assert.equal(vaultData('wires',{pairs:[{from:'A',to:'1'},{from:'B',to:'1'}]}),null);
  assert.ok(prepareStory(checkFixture({type:'vaultPuzzle',puzzle:'spot',data:{answer:'oops'}})).errors.length);
  assert.ok(prepareStory(checkFixture({...vaultExample('spot'),success:{goto:'absent'}})).errors.length);
});
test('글쓰기 메뉴의 금고 퍼즐 9종이 원고에서 모두 다른 퍼즐로 읽힌다',()=>{
  const forms=TOOL_GROUPS.find(g=>g.id==='device').items.find(x=>x.id==='vaultPuzzle').forms;
  const parsed=parseStory(['# 금고',...forms.flatMap(x=>x.lines)].join('\n'));
  const blocks=Object.values(parsed.story.scenes)[0].blocks;
  assert.deepEqual(blocks.filter(x=>x.type==='vaultPuzzle').map(x=>x.puzzle),VAULT_PUZZLES);
});
