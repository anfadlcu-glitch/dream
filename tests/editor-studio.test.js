import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keepStudioPosition, sceneRows, blockSummary, studioPreview, stepFor, studioEditKey } from '../js/editor/studio.js';

const story = {
  meta: { id: 'sample' }, start: 'gate', variables: { picked: { type: 'flag', initial: false } }, endings: {},
  scenes: {
    gate: { title: '입구', blocks: [{ type: 'narration', text: '첫 문장.' }, { type: 'narration', text: '고른 문장.', if: { flag: 'picked' } }] },
    print: { title: '사진 보관실', blocks: [{ type: 'choice', options: [{ text: '본다' }, { text: '닫는다' }] }] },
  },
};

test('스튜디오 단계와 장면 검색은 원고 상태와 분리됨', () => {
  assert.equal(stepFor('backup').id, 'release');
  assert.equal(stepFor('variables').id, 'review');
  assert.equal(stepFor('characters').id, 'compose');
  assert.equal(sceneRows(story, '사진보관').at(0).id, 'print');
  assert.equal(sceneRows(story, '사진없는 이름').length, 0);
  assert.deepEqual(keepStudioPosition(story, { sceneId: 'missing', blockIndex: 99, tab: 'bad' }),
    { tab: 'scenes', sceneId: 'gate', blockIndex: 1 });
  assert.deepEqual(keepStudioPosition(story, { sceneId: 'print', blockIndex: -1, tab: 'endings' }),
    { tab: 'endings', sceneId: 'print', blockIndex: -1 });
  assert.equal(studioEditKey('sample'), 'editor:advanced-edited:sample');
});

test('블록 순서의 글자 요약과 분기 개수', () => {
  assert.deepEqual(blockSummary(story.scenes.print.blocks[0], story),
    { label: '선택지', excerpt: '본다 / 닫는다', meta: '2갈래' });
});

test('현재 블록 미리보기는 선택한 조건·변수만 복사본에 적용하고 원고를 변경하지 않음', () => {
  const before = structuredClone(story);
  const result = studioPreview(story, { sceneId: 'gate', blockIndex: 1, forceBlock: true });
  assert.equal(result.game.index, 1);
  assert.deepEqual(result.game.trail, []);
  assert.equal(result.game.vars.picked, false);
  assert.equal(result.story.scenes.gate.blocks[1].if, undefined);
  assert.deepEqual(story, before);
  const configured = studioPreview(story, { sceneId: 'gate', blockIndex: 1, vars: { picked: true } });
  assert.equal(configured.story.scenes.gate.blocks[1].if.flag, 'picked');
  assert.equal(configured.game.vars.picked, true);
});

test('블록 미리보기는 바로 앞 연출을 포함하고 다른 조건의 연출은 건너뜀', () => {
  const story = {
    meta: { title: '샘플' }, start: 'start', endings: {}, characters: {}, variables: {},
    scenes: { start: { blocks: [
      { type: 'narration', text: '이전' },
      { type: 'cut', style: 'eyelids' },
      { type: 'sound', sfx: 'water-drop' },
      { type: 'narration', text: '천장이 보였다.' },
      { type: 'cut', style: 'dissolve', if: { var: 'outside', eq: true } },
      { type: 'narration', text: '아무 효과 없음' },
    ] } },
  };
  const { game } = studioPreview(story, { sceneId:'start', blockIndex:3, forceBlock:true });
  assert.equal(game.index,1);
  assert.equal(studioPreview(story, { sceneId:'start', blockIndex:5, forceBlock:true }).game.index,5);
  assert.equal(story.scenes.start.blocks.length,6);
});
