import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, step, choose, setTimer } from '../js/engine/player.js';
import { captureReplayCheckpoint, restoreReplayCheckpoint } from '../js/engine/replay.js';

function book() {
  return {
    meta: {id: 'the-locked-door'},
    start: 'hall',
    variables: {
      unlocked: {type: 'flag', initial: true}, trust: {type: 'number', initial: 2},
      c1: {type: 'flag', initial: false}, c2: {type: 'flag', initial: false},
    },
    endings: {left: {title: '지하실'}, right: {title: '옥상'}},
    scenes: {
      hall: {blocks: [
        {type:'item', kind:'item', name:'열쇠'},
        {type:'input', timer:{mode:'real', ms:9000}},
        {type:'choice', timer:{mode:'real',ms:7000}, options:[
          { text:'왼쪽', goto:'cellar', effects:[{add:'trust',value:10}] },
          { text:'오른쪽', goto:'roof', if:{flag:'unlocked'} },
        ]},
      ]},
      cellar: {blocks:[{type:'ending', endingId:'left'}]},
      roof: {blocks:[{type:'ending', endingId:'right'}]},
    },
  };
}

test('갈림길 직전의 기억과 수첩을 복구한다. 해당 갈림길 시간은 초기화하고 다른 타이머는 되감는다', () => {
  const story = book();
  const first = step(story, newGame(story));
  let game = { ...first.game, index: 2, tries: {'hall:1': 2},
    calls:[{from:'me',scene:'hall',dir:'out',number:'비공개',result:'answered'}] };
  game = setTimer(setTimer(game,1,{ at: 9000 }),2,{ at: 3000 });
  const checkpoint = captureReplayCheckpoint(story, game, 2, 10000);
  assert.ok(checkpoint);
  const after = choose(story, game, 2, 0).game;
  assert.equal(after.vars.trust, 12);
  const end = step(story, after).game;
  end.replayCheckpoint = checkpoint;
  const saved = JSON.parse(JSON.stringify(end));
  const replayed = restoreReplayCheckpoint(story, saved.replayCheckpoint, 900000);
  assert.equal(replayed.index, 2);
  assert.equal(replayed.sceneId,'hall');
  assert.equal(replayed.endingId, null);
  assert.equal(replayed.vars.trust, 2);
  assert.equal(replayed.items[0].name,'열쇠');
  assert.equal(replayed.calls[0].number,'비공개');
  assert.equal(replayed.tries['hall:1'],2);
  assert.equal(replayed.timers['hall:2'], undefined);
  assert.deepEqual(replayed.timers['hall:1'],{at:899000});
  assert.equal(step(story, choose(story, replayed, 2, 1).game).game.endingId,'right');
  replayed.items[0].name = '다른 물건';
  assert.equal(checkpoint.game.items[0].name,'열쇠');
});

test('보이는 선택지가 하나뿐인 경우, 목적지와 효과가 같은 가짜 분기, 자동으로 숨긴 선택은 제외한다', () => {
  const story = book();
  let game = { ...newGame(story), index: 2, vars: { ...newGame(story).vars, unlocked: false } };
  assert.equal(captureReplayCheckpoint(story,game,2),null);
  const shared = {
    ...story,
    scenes: {...story.scenes, hall:{blocks:[{type:'choice',options:[
      {text:'왼쪽을 본다',goto:'cellar',effects:[{set:'c1',value:true}]},
      {text:'아니, 오른쪽',goto:'cellar',effects:[{set:'c2',value:true}]},
      {text:'타임아웃',goto:'roof',timeout:true},
    ]}]}},
  };
  game = newGame(shared);
  assert.equal(captureReplayCheckpoint(shared,game,0),null);
  const marked = {
    ...shared, scenes:{...shared.scenes, cellar:{blocks:[
      {type:'narration',text:'앞의 선택 때문에 돌아왔다.',if:{flag:'c1'}},
      ...shared.scenes.cellar.blocks,
    ]}},
  };
  assert.ok(captureReplayCheckpoint(marked,game,0));
});

test('작품이 바뀌거나 인덱스·값·기록이 손상됐으면 되감기하지 않는다', () => {
  const story = book();
  const game = { ...newGame(story), index: 2, trail: [{index:0}] };
  const checkpoint = captureReplayCheckpoint(story, game, 2);
  assert.ok(checkpoint);
  const revised = structuredClone(story);
  revised.scenes.hall.blocks.unshift({type:'narration',text:'새 줄'});
  assert.equal(restoreReplayCheckpoint(revised, checkpoint),null);
  for (const bad of [
    {...checkpoint,storyId:'wrong'},
    {...checkpoint,game:{...checkpoint.game,sceneId:'elsewhere'}},
    {...checkpoint,game:{...checkpoint.game,index:100}},
    {...checkpoint,game:{...checkpoint.game,vars:{...checkpoint.game.vars,trust:'2'}}},
    {...checkpoint,game:{...checkpoint.game,trail:[{index:1,option:500}]}},
    {...checkpoint,game:{...checkpoint.game,trail:[{index:3}]}},
  ]) assert.equal(restoreReplayCheckpoint(story, bad),null);
  assert.deepEqual(restoreReplayCheckpoint(structuredClone(story), checkpoint), checkpoint.game);
});

test('저장점에는 이전 저장점·자산·엔딩 도감이 재귀적으로 들어가지 않는다', () => {
  const story = book();
  let game = {...newGame(story),index:2};
  const old = captureReplayCheckpoint(story,game,2);
  game.replayCheckpoint = old;
  game.assets = { image: 'i'.repeat(400000) };
  game.seenEndings = ['left'];
  const next = captureReplayCheckpoint(story,game,2);
  assert.ok(next);
  assert.ok(JSON.stringify(next).length < 1000);
  for (const key of ['replayCheckpoint','assets','seenEndings']) assert.equal(Object.hasOwn(next.game,key),false);
  assert.equal(restoreReplayCheckpoint(story,next).endingId,null);
});
