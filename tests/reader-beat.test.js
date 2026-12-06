import test from 'node:test';
import assert from 'node:assert/strict';
import { needsReadingBeat, soundOnlyNarration } from '../js/engine/reading-beat.js';

test('sound and visual-only cues advance with the next visible beat', () => {
  for (const block of [
    {type:'sound',sfx:'shutter'}, {type:'effect',effect:'shake'},
    {type:'effect',effect:'blackout'}, {type:'cut', style:'door'},
    {type:'narration',sfx:'vibration',text:'  ',withPrevious:true},
    {type:'memory'}, {type:'pause',ms:800},
  ]) assert.equal(needsReadingBeat(block), false, block.type);
});

test('a visible paragraph, annotation or actual puzzle still gets its own beat', () => {
  for (const block of [
    {type:'narration',sfx:'slam',text:'셔터가 내려왔다.'},
    {type:'effect',effect:'bigtext'}, {type:'cut', style:'date'},
    {type:'notice',style:'push'}, {type:'flashlight'}, {type:'choice'},
  ]) assert.equal(needsReadingBeat(block), true, block.type);
  assert.equal(soundOnlyNarration({type:'narration',text:'',spoiler:true,sfx:'knock'}), false);
});

import { CURRENT_SCHEMA_VERSION, prepareStory, evidenceList, earnedEvidenceNames } from '../js/engine/story.js';
const draft = (blocks) => ({ schemaVersion: CURRENT_SCHEMA_VERSION, meta: {id:'test',title:'test'}, scenes:{a:{blocks}},start:'a' });

test('a screen effect can be saved on narration without altering its formatting, words or sound', () => {
  const line = {type:'narration',text:'문장이 나타난다.',format:{italic:true},sfx:'knock',screenFx:'shake'};
  const {story} = prepareStory(draft([line,{type:'narration',text:'다음 문장',screenFx:'bigtext'}]));
  assert.deepEqual(story.scenes.a.blocks[0],line);
  assert.equal(story.scenes.a.blocks[1].screenFx,undefined);
});

test('deduction board includes specifically named earned clues but not arbitrary clues or items', () => {
  const blocks = [
    {type:'item',kind:'clue',name:'사진',text:'원래 설명'},
    {type:'item',kind:'evidence',name:'장부',category:'document'},
    {type:'item',kind:'clue',name:'관련 없는 단서'},
    {type:'deduce',need:['사진','장부']},
  ];
  const {story,warnings} = prepareStory(draft(blocks));
  const list = evidenceList(story);
  assert.deepEqual(list.map(e=>e.name),['장부','사진']);
  assert.deepEqual([...earnedEvidenceNames([{name:'사진',kind:'clue'},{name:'장부',kind:'item'},{name:'관련 없는 단서',kind:'clue'}],list)],['사진']);
  assert.equal(warnings.some(w=>w.includes('모으는 곳이 없어요')),false);
});
