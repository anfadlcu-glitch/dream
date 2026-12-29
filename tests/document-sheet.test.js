import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { newBlock } from '../js/editor/model.js';
import { normalizeDocumentSheet, writeDocumentSheetSource } from '../js/engine/document-sheet.js';
import { libraryItems } from '../js/editor/write/effect-library.js';
const blocks = s => s.scenes[s.start].blocks;

test('서류 원고에 제목·본문·표와 바로 다음 지문 보존',()=>{
  const {story,issues}=parseStory(['[서류: 동봉 물품 명세서]','  본문: 수령 후 확인','  표: 표시','  열: 품명 | 수량','  행: 패브릭 소파 | 1점','','다음 문단.'].join('\n'));
  assert.deepEqual(issues,[]);const [b,next]=blocks(story);
  assert.equal(b.type,'document_sheet');assert.equal(b.title,'동봉 물품 명세서');assert.equal(b.body,'수령 후 확인');assert.equal(b.visible,true);
  assert.deepEqual(b.headers,['품명','수량']);assert.deepEqual(b.rows,[['패브릭 소파','1점']]);assert.equal(next.text,'다음 문단.');
  const restored=prepareStory(JSON.parse(JSON.stringify(story)));assert.deepEqual(restored.errors,[]);assert.deepEqual(blocks(restored.story)[0].rows,b.rows);
});
test('서류 편집 재저장에서 줄바꿈·구분 기호 및 숨긴 표 보존',()=>{
  const b={...newBlock('document_sheet', {characters:{}}),title:'확인서',issuer:'A | B',body:'한 줄\n[다음 줄]',note:'경로 \\문의',visible:false,headers:['품목','메모'],rows:[['탁자','왼쪽 | 오른쪽']]};
  const result=parseStory(writeDocumentSheetSource(b));
  assert.deepEqual(result.issues,[]);
  const decoded=blocks(result.story)[0];
  for(const key of ['title','issuer','body','note','visible','headers','rows'])assert.deepEqual(decoded[key],b[key],key);
});
test('서류 표 크기 제한과 비어 있는 칸의 형태 유지',()=>{
  const b=normalizeDocumentSheet({headers:Array(10).fill('열'),rows:[['한 칸'],...Array(30).fill(null)],visible:1});
  assert.equal(b.visible,false);
  assert.equal(b.headers.length,8);
  assert.equal(b.rows.length,20);
  assert.deepEqual(b.rows[0],['한 칸','','','','','','','']);
});
test('서류 양식은 작품 내용을 복사하지 않고 표 유무만 고른다',()=>{
  const item=libraryItems('props','').find(x=>x.id==='paper:document_sheet');
  assert.ok(item);
  assert.deepEqual(item.forms.map(form=>form.label), ['표 있는 서류', '표 없는 서류']);
  for(const [index,form] of item.forms.entries()) {
    const result=parseStory(form.lines.join('\n'));
    assert.deepEqual(result.issues,[]);
    const b=blocks(result.story)[0];
    assert.equal(b.type,'document_sheet');
    assert.equal(b.visible,index===0);
    for(const key of ['title','issuer','tag','subtitle','left','right','body','total','note']) assert.equal(b[key],'');
    if (b.visible) {
      assert.deepEqual(b.headers,['','']);
      assert.deepEqual(b.rows,[['','']]);
    } else assert.deepEqual(b.rows,[]);
  }
});

test('메뉴판 양식·열리는 표지·코스 구분이 원고와 JSON에서 보존된다', () => {
  const source = '[서류: 炭火と旬菜]\n  양식: 메뉴판\n  표지: 다다미 룸 메뉴판\n  표: 표시\n  열: 메뉴 | 가격\n  행: コース / 코스 · 1인 | \n  행: 숯불 고기 코스 | ¥8,800\n';
  const first = parseStory(source);
  assert.deepEqual(first.issues, []);
  const sheet = blocks(first.story)[0];
  const restored = prepareStory(first.story);
  assert.deepEqual(restored.errors, []);
  assert.equal(blocks(restored.story)[0].cover, '다다미 룸 메뉴판');
  const round = blocks(parseStory(writeDocumentSheetSource(sheet)).story)[0];
  assert.equal(round.layout, 'menu');
  assert.equal(round.cover, '다다미 룸 메뉴판');
  assert.deepEqual(round.rows, [['コース / 코스 · 1인', ''], ['숯불 고기 코스', '¥8,800']]);
});

test('숫자만 든 칸을 알아본다', async () => {
  const { isFigure } = await import('../js/reader/blocks/document-sheet.js');
  for (const v of ['1,200', '16,800.00', '(230.9)', '-3', '40.3%', '0']) assert.equal(isFigure(v), true, v);
  for (const v of ['02/10', '22G1', '3박스', '', '2026. 8. 21.', 'TBC']) assert.equal(isFigure(v), false, v);
});
