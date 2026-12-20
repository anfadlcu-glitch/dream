import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { writerDraft, structuredReport, insertStructuredSource } from '../js/editor/write/structured-draft.js';

const story = () => prepareStory(parseStory(`# 방
[컴퓨터]
  공문 헤더.hwp: 지침
[통장정리: 테스트은행]
  보낸 사람: 고양이
  통화: 엔
  금액: 500
[전환: 타이틀] 새벽
[대화: 수빈] 멈춰.
? 간다
-> #복도
# 복도
[엔딩: 끝]`, { id:'nami_test' }).story).story;

test('공개본만 있어도 새 편집기가 블록과 시작점·분기·메타를 그대로 연다', () => {
  const saved = story(), original = structuredClone(saved);
  const draft = writerDraft(null, saved);
  assert.deepEqual(structuredReport(draft.structured).story, original);
  assert.deepEqual(saved, original);
  assert.equal(draft.meta, saved.meta);
  assert.equal(draft.structured.start, 's1');
  assert.equal(draft.structured.scenes.s1.blocks[1].amount, 500);
  assert.equal(draft.structured.scenes.s1.blocks.at(-2).options[0].goto, 's2');
});

test('쓰던 원문이 있으면 유지하고 따로 보관된 블록 원고를 우선할 때는 둘 다 덮어쓰지 않는다', () => {
  const saved = story(), original = structuredClone(saved);
  const raw = { text:'고치던 문장', meta:{ title:'고치는 중' } };
  assert.equal(writerDraft(raw,saved),raw);
  assert.equal(writerDraft(raw,saved,true).structured,saved);
  assert.deepEqual(saved, original);
  assert.equal(raw.text,'고치던 문장');
});

test('연출 보관함을 붙여도 기존 인물·기억·선택지·목적지는 바뀌지 않는다', () => {
  const saved=story(), original=structuredClone(saved);
  const res=insertStructuredSource(saved,'s1',1,`[대화: 수빈] 다시 봐.
? 확인
  눌렀다.`);
  assert.equal(res.error,undefined);
  assert.equal(saved.scenes.s1.blocks[1].character,'c1');
  const choice=saved.scenes.s1.blocks[2], response=saved.scenes.s1.blocks[3];
  const flag=choice.options[0].effects[0].set;
  assert.equal(response.if.flag,flag);
  assert.equal(saved.variables[flag].type,'flag');
  assert.notEqual(flag,'c1');
  assert.deepEqual(saved.scenes.s1.blocks.slice(res.count+1),original.scenes.s1.blocks.slice(1));
  assert.deepEqual(saved.scenes.s2,original.scenes.s2);
  assert.ok(!saved.endings.end);
  assert.deepEqual(prepareStory(saved).errors,[]);
});

test('옛 링크는 UI를 그리지 않고 같은 ID의 글쓰기로 넘긴다', () => {
  const html=readFileSync('editor.html','utf8');
  const redirect=readFileSync('js/editor/writer-redirect.js','utf8');
  assert.match(html,/writer-redirect\.js/);
  assert.doesNotMatch(html,/js\/editor\/main\.js/);
  assert.match(redirect,/writer\.search = location\.search/);
  assert.match(redirect,/location\.replace\(writer\.href\)/);
});
