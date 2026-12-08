import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { authorStyleChoices } from '../js/engine/text-style-presets.js';
import { editableStyleLines, styleNewLines, styleSelectedLines, selectedInlineText, styleInlineSelection } from '../js/editor/write/text-styles.js';

test('대사 맨 위에 말투, 지문·낱말 선택에는 말투를 넣지 않는다', () => {
  const first = authorStyleChoices('dialogue')[0];
  assert.equal(first.label,'말투');
  assert.deepEqual(first.options.slice(0,3).map(x=>x.label), ['보통','외침','속삭임']);
  assert.ok(!authorStyleChoices('narration').some(x=>x.label==='말투'));
  assert.ok(!authorStyleChoices('dialogue',true).some(x=>x.label==='말투'));
});
test('빈 대사에서 스타일을 먼저 고르고 쓴 문장이 말투와 색·크기·글꼴을 가진다', () => {
  const style = { speech:'shout', size:'large', tone:'red', face:'classic' };
  assert.equal(styleNewLines('',style,'나'),'');
  const source = styleNewLines('  문 닫아! ',style,'민재');
  const { story }=prepareStory(parseStory(source).story);
  const block=story.scenes.s1.blocks[0];
  assert.equal(block.presentation,'face');
  assert.equal(block.kind,'shout');
  assert.equal(block.text,'문 닫아!');
  assert.deepEqual(block.format,{size:'large',tone:'red',face:'classic'});
});
test('기존 대사는 말투만 바꿔도 글꼴·타자 설정·본문·다음 문단이 보존된다', () => {
  const source='[글꾸미기: 외침, 단정 고딕, 타자] [대화: 민재] 정확히 이대로야.\n\n다른 지문.';
  const parsed=parseStory(source);
  const lines=editableStyleLines(parsed,source,0,source.indexOf('\n'));
  const next=styleSelectedLines(source,0,0,lines,{speech:'whisper'}).text;
  const [before,after]=parseStory(next).story.scenes.s1.blocks;
  assert.equal(before.kind,'whisper');
  assert.equal(before.text,'정확히 이대로야.');
  assert.equal(before.format.face,'clean');
  assert.equal(before.format.anim,'typewriter');
  assert.equal(after.text,'다른 지문.');
});
test('지문 내 부분 글꼴·크기는 원문 그대로 선택한 구간에만 저장된다', () => {
  const source='작은 연습 일지입니다.';
  const start=source.indexOf('연습'),end=source.indexOf('입니다');
  const ranges=selectedInlineText(parseStory(source),source,start,end);
  const styled=styleInlineSelection(source,start,end,ranges,{face:'scribble',size:'small'});
  const ready=prepareStory(parseStory(styled.text).story).story.scenes.s1.blocks[0];
  assert.equal(ready.text,source);
  assert.deepEqual(ready.textSpans,[{start,end,format:{face:'scribble',size:'small'}}]);
});
