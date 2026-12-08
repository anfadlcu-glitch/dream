import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { buildStory, findRoom } from '../js/editor/write/doc.js';
import { boardUnits, changeBoardOrder, removeBoardUnit, insertBoardBlock, changeBoardSource, bubbleFields, updateBubble } from '../js/editor/write/block-board.js';
import { EFFECTS, LIBRARY_SHELVES, libraryItems, shelfFor } from '../js/editor/write/effect-library.js';

const draft = '# 시작\n본문.\n\n[카톡: 네코마, 시간 보임]\n[보낸 시각: 22:04] @쿠로오: 집합.\n[동시 발송] [보낸 시각: 22:05] @나: 알아. (3초 뒤 읽음)\n[마지막 읽음]\n\n[일지: 일정 | 5월 12일]\n오늘 기록한다.\n\n? 돌아간다\n  힘들었다.\n? 남는다\n  여기 있다.\n\n# 다음\n마지막 내용.';
const parseUnits = (source) => { const p = parseStory(source); return [p, boardUnits(p, source)]; };

test('카톡 머리·시간·동시 발송·마지막 읽음과 일지 본문이 각각 한 블록으로 움직인다', () => {
  const [parsed, units] = parseUnits(draft);
  const i = units.findIndex((u) => u.type === 'messenger');
  assert.match(units[i].raw, /^\[카톡:[\s\S]*\[마지막 읽음\]$/);
  assert.match(units[i+1].raw, /오늘 기록한다\.$/);
  const moved = changeBoardOrder(parsed, draft, units, i, 1);
  assert.ok(moved);
  const next = parseStory(moved.text);
  assert.deepEqual(next.story.scenes.s1.blocks.slice(1,3).map((b) => b.type), ['journal','messenger']);
  assert.deepEqual(next.story.scenes.s1.blocks[2], parsed.story.scenes.s1.blocks[1]);
  assert.deepEqual(next.story.scenes.s2, parsed.story.scenes.s2);
});

test('조건 섹션·장면 경계·연결된 블록을 자동 이동/삭제로 나누지 않는다', () => {
  const text = '# 시작\n[기억: 기억]\n[조건: 기억]\n숨은 지문.\n\n보통 지문.\n[흔들림] 둘째.\n[앞 블록과 함께]\n\n# 다음\n끝.';
  const [p, u] = parseUnits(text);
  const hidden = u.findIndex((x) => x.raw === '숨은 지문.');
  assert.ok(hidden >= 0);
  assert.equal(changeBoardOrder(p, text, u, hidden, 1), null);
  assert.equal(removeBoardUnit(p, text, u, hidden), null);
  assert.equal(removeBoardUnit(p, text, u, u.findIndex((x) => x.type === 'scene')), null);
});

test('정상 삭제는 선택된 원문만 제거하며 되돌릴 원본은 입력 값 그대로다', () => {
  const [p, u] = parseUnits(draft);
  const i = u.findIndex((item) => item.type === 'journal');
  const r = removeBoardUnit(p, draft, u, i);
  assert.ok(r);
  assert.equal(r.text, draft.slice(0,u[i].start)+draft.slice(u[i].end));
  assert.match(draft,/오늘 기록한다/);
});

test('선택지의 들여쓴 반응과 다음 줄 이동 경로가 포함된다', () => {
  const src = '# 시작\n? 기다린다\n  잠깐.\n? 떠난다\n-> # 끝\n\n[일지: 기록]\n내용.\n\n# 끝\n끝났다.';
  const [p, u] = parseUnits(src);
  const i = u.findIndex((x) => x.type === 'choice');
  assert.match(u[i].raw, /  잠깐\.\n\? 떠난다\n-> # 끝$/);
  const moved = changeBoardOrder(p, src, u, i, 1);
  assert.ok(moved);
  assert.equal(parseStory(moved.text).story.scenes.s1.blocks[1].options[1].goto, 's2');
});

test('블록 중간 삽입은 CRLF와 앞뒤의 원문 경계 보존', () => {
  const source = '# 시작\r\n첫 문단\r\n둘째 문단\r\n';
  const target = source.indexOf('\r\n둘째');
  const r = insertBoardBlock(source, target, '[카톡]\n@나: ');
  assert.equal(r.text, '# 시작\r\n첫 문단\r\n\r\n[카톡]\r\n@나: \r\n\r\n둘째 문단\r\n');
  assert.equal(r.text.slice(r.begin, r.start), '[카톡]\r\n@나: ');
});

test('채팅 필드 수정이 시간 이외 꾸미기, 읽음, 미편집 줄을 보존한다', () => {
  const line = '[동시 발송] [보낸 시각: 22:05] @나: 알아. (3초 뒤 읽음)';
  const row = bubbleFields(line);
  assert.equal(updateBubble(row,row), line);
  assert.equal(updateBubble(row,{ who: '나', time: '22:06', text: '알았어.' }),
    '[동시 발송] [보낸 시각: 22:06] @나: 알았어. (3초 뒤 읽음)');
  assert.equal(updateBubble(row,{ who: '나', time: '26:05', text: '알았어.' }),null);
  const src = '# 시작\n[소리: 철컥] [카톡: 네코마, 하늘 배경]\n@나: 자?';
  const [p,u] = parseUnits(src);
  const m = u.find((item)=>item.type==='messenger');
  assert.match(m.raw, /^\[소리: 철컥\] \[카톡/);
  assert.deepEqual(findRoom(m.raw,m.raw.indexOf('@나')).look, {bg:'sky'});
  assert.equal(p.story.scenes.s1.blocks[0].type,'sound');
  assert.equal(changeBoardSource(p,src,m,m.raw).text,src);
});

test('보관함의 기능 전부는 다섯 실사용 분류 중 정확히 한 곳에서 찾을 수 있다', () => {
  const categories = LIBRARY_SHELVES.map(([id]) => id).filter((id)=>id!=='home');
  const catalogued = categories.flatMap((id)=>libraryItems(id,'').map((x)=>x.id));
  assert.deepEqual(catalogued.slice().sort(), EFFECTS.filter((x)=>!x.shortcut).map((x)=>x.id).sort());
  assert.ok(EFFECTS.every((item)=>categories.includes(shelfFor(item))));
  assert.ok(libraryItems('home','화면이 까매짐').some(({id})=>id==='fx:blackout'));
});

test('작가 전용 원문 위치는 저장할 작품 JSON에 붙지 않는다', () => {
  const parsed = buildStory({ text:draft, meta:{}, reader:null, assets:{} },'draft');
  assert.ok(parsed.authoredAnchors.length);
  assert.ok(!Object.hasOwn(parsed.story,'authoredAnchors'));
  assert.ok(!Object.hasOwn(parsed.story,'sourceAnchors'));
});
