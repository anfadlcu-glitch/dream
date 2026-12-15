import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { cabinetSlot, cabinetCell, cabinetMode } from '../js/engine/cabinet.js';
import { choose, newGame } from '../js/engine/player.js';
import { puzzleCopyLines } from '../js/editor/write/puzzle-copy.js';
import { libraryItems } from '../js/editor/write/effect-library.js';

test('두 캐비닛을 화면 연출에서 골라 작가 문구로 넣고 이어 읽을 수 있다', () => {
  for(const m of ['dark','bright']){
    const id = 'screen:cabinet-' + m;
    assert.ok(libraryItems('interaction','').some(x=>x.id===id));
    const rows = puzzleCopyLines(id,{ seven:'파란 메모', eight:'작은 열쇠', text:'서랍은 가만히 있다.'});
    const draft = parseStory(['# 보관실', ...rows, '성공: #밖', '', '# 밖', '나왔다.','[엔딩: 완료]'].join('\n'));
    assert.deepEqual(draft.issues, []);
    const p = prepareStory(draft.story);
    assert.deepEqual(p.errors, []);
    const block=p.story.scenes[p.story.start].blocks[0];
    assert.deepEqual(block.cabinet,{mode:m,clues:{7:'파란 메모',8:'작은 열쇠'}});
    assert.equal(block.text,'서랍은 가만히 있다.');
    assert.equal(choose(p.story,newGame(p.story),0,0).moved,true);
  }
  assert.equal(puzzleCopyLines('screen:cabinet-dark',{seven:'하나'}),null);
  assert.ok(parseStory('# 복도\n[캐비닛: 어둠]\n7번: 하나').issues.some(x=>x.severity==='error'));
});
test('기존 손전등과 9칸 좌표, 어둠/밝음 선택을 구분한다', () => {
  const parsed=parseStory('# 방\n[손전등]\n단서: 글자\n[엔딩: 끝]');
  assert.equal(parsed.story.scenes[parsed.story.start].blocks[0].cabinet,undefined);
  for(let n=1;n<=9;n++){const [x,y]=cabinetSlot(n);assert.equal(cabinetCell(x+45,y+40),n);}
  assert.equal(cabinetCell(10,450),0);
  assert.equal(cabinetMode('밝음'),'bright');
  assert.equal(cabinetMode('어둠'),'dark');
});
