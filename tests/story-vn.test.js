import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultStoryVn, normalizeStoryVn, storyVnDemo, writeStoryVnSource } from '../js/engine/story-vn.js';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { usedImageIds } from '../js/engine/image-assets.js';
import { isPausing, newGame, step, choose } from '../js/engine/player.js';
import { boardUnits, changeBoardSource, insertBoardBlock } from '../js/editor/write/block-board.js';
import { openVisualAfterInsert, visualBlockTitle } from '../js/editor/write/visual-blocks.js';
import { libraryItems, shelfFor } from '../js/editor/write/effect-library.js';
import { DRAWERS } from '../js/reader/blocks/index.js';
import { drawStoryVn } from '../js/reader/blocks/story-vn.js?v=2';

test('연출 보관함은 빈 씬과 예시를 넣고 곧바로 스토리형 시각 편집을 열 수 있다', () => {
  const item=libraryItems('home','스토리형 블럭').find(i=>i.id==='screen:story-vn');
  assert.equal(shelfFor(item),'visual');
  assert.ok(openVisualAfterInsert(item,'form',false));
  assert.ok(!openVisualAfterInsert(item,'form',true));
  for(const form of item.forms){
    const source=insertBoardBlock('앞 지문.',5,form.lines.join('\n')).text;
    const parsed=parseStory(source);
    assert.deepEqual(parsed.issues,[]);
    const unit=boardUnits(parsed,source).find(b=>b.type==='story_vn');
    assert.equal(visualBlockTitle(unit),'스토리형 블럭 보며 고치기');
    assert.ok(unit.block.scenes.length>=1);
  }
});

test('원고와 구조화 데이터의 저장·불러오기에서 선택지, 줄바꿈, 설정과 배경 ID가 보존된다',()=>{
  const block=storyVnDemo();
  block.scenes[0].text='첫째 줄\n[대사]: 글자 | \\ 따옴표 "';
  block.scenes[0].bgSrc='img-vn-sample';
  const source='앞 지문.\n\n'+writeStoryVnSource(defaultStoryVn())+'\n\n다음 지문.';
  const parsed=parseStory(source), u=boardUnits(parsed,source)[1];
  const edited=changeBoardSource(parsed,source,u,writeStoryVnSource(block));
  assert.ok(edited.text.endsWith('다음 지문.'));
  const result=parseStory(edited.text);
  assert.deepEqual(result.issues,[]);
  const prepared=prepareStory(result.story);
  assert.deepEqual(prepared.errors,[]);
  assert.deepEqual(boardUnits(result,edited.text)[1].block,block);
  assert.deepEqual([...usedImageIds(prepared.story)],['img-vn-sample']);
  assert.equal(DRAWERS.story_vn,drawStoryVn);
});

test('스토리형 블럭에서 이어 읽으면 엔진이 본문 다음 위치로 진행한다',()=>{
  const p=prepareStory(parseStory(writeStoryVnSource(storyVnDemo())+'\n\n다음 지문.').story).story;
  const game=newGame(p);
  const current=step(p,game);
  assert.equal(current.block.type,'story_vn');
  assert.ok(isPausing(current.block));
  const next=choose(p,game,current.index,0,{storyVnScene:2}).game;
  assert.equal(next.trail.at(-1).storyVnScene,2);
  assert.equal(step(p,next).block.text,'다음 지문.');
});

test('임의 이미지 주소와 범위 밖 타깃은 렌더 전에 정리한다',()=>{
  const block=normalizeStoryVn({type:'story_vn',config:{ratio:'1; color:red',width:900},scenes:[{bgSrc:'https://example.com/remote.jpg',posX:-9,light:{color:'red'},choices:[{label:'계속',target:900}]}]});
  assert.equal(block.config.width,96);
  assert.equal(block.config.ratio,'3/4');
  assert.equal(block.scenes[0].posX,10);
  assert.equal(block.scenes[0].bgSrc,'');
  assert.equal(block.scenes[0].choices[0].target,0);
});

test('착신 씬의 유형·거절 문구·연결 대상은 원문과 준비된 작품에서 유지된다',()=>{
  const block = normalizeStoryVn({type:'story_vn',scenes:[
    {type:'ring',speaker:'LINE 02 · 수신 대기',text:'발신자 미상',rejectMsg:'연결을 끊을 수 없습니다.',choices:[{label:'통화 연결',target:1}]},
    {text:'연결됐다.'},
  ]});
  const saved=parseStory(writeStoryVnSource(block));
  assert.deepEqual(saved.issues,[]);
  const p=prepareStory(saved.story);
  assert.deepEqual(p.errors,[]);
  const scene=p.story.scenes[p.story.start].blocks[0].scenes[0];
  assert.equal(scene.type,'ring');
  assert.equal(scene.rejectMsg,'연결을 끊을 수 없습니다.');
  assert.equal(scene.choices[0].target,1);
  assert.equal(block.scenes[1].type,undefined);
  assert.equal(normalizeStoryVn({scenes:[{type:'ring'}]}).scenes[0].rejectMsg,'허가되지 않은 행동입니다.');
});
