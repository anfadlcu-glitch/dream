import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { decodeInlineText } from '../js/engine/inline-text.js';
import { setSpanStyle, rebaseTextSpans, textSpanChunks } from '../js/engine/text-spans.js';
import { selectedInlineText, styleInlineSelection } from '../js/editor/write/text-styles.js';
import { applyPreviewLocation, previewLocation } from '../js/editor/write/preview-start.js';

function selected(source, phrase, changes, options) {
  const start = source.indexOf(phrase);
  const end = start + phrase.length;
  return styleInlineSelection(source,start,end,selectedInlineText(parseStory(source),source,start,end),changes,options);
}
function first(source) {
  const {story} = parseStory(source);
  return story.scenes[story.start].blocks[0];
}

test('partial selection in writer leaves one paragraph with the original text and following line', () => {
  const source = '# 첫 장\n그가 그 말을 믿지 않았다.\n그래도 걷는다.';
  const written = selected(source,'그 말',{underline:true,highlight:'mint'});
  assert.equal(written.text.slice(written.start,written.end),'그 말');
  const {story,issues} = parseStory(written.text);
  const blocks = story.scenes[story.start].blocks;
  assert.deepEqual(issues,[]);
  assert.equal(blocks.length,2);
  assert.equal(blocks[0].text,'그가 그 말을 믿지 않았다.\n그래도 걷는다.');
  assert.deepEqual(blocks[0].textSpans,[{start:3,end:6,format:{underline:true,highlight:'mint'}}]);
  assert.equal(prepareStory(story).story.scenes[story.start].blocks[0].text,blocks[0].text);
});

test('overlapping partial styles preserve unaffected ranges and can be cleared independently', () => {
  const one = selected('오전 세 시가 넘었다.','세 시가',{italic:true}).text;
  const two = selected(one,'시가',{highlight:'yellow'}).text;
  const read = decodeInlineText(two);
  assert.equal(read.text,'오전 세 시가 넘었다.');
  assert.deepEqual(read.spans.map((s)=>[read.text.slice(s.start,s.end),s.format]),[
    ['세 ',{italic:true}],['시가',{italic:true,highlight:'yellow'}],
  ]);
  const cleared = selected(two,'시가',{}, {clear:true}).text;
  assert.deepEqual(first(cleared).textSpans,[{start:3,end:5,format:{italic:true}}]);
});

test('dialogue selection preserves the speaker and the text around an authored name placeholder', () => {
  const base = '[대화: 민재] {{name}}은 맞았어.';
  const changed = selected(base,'맞았어',{face:'archive'});
  assert.equal(changed.text,'[대화: 민재] {{name}}은 {{글꾸: 기록체}}맞았어{{/글꾸}}.');
  assert.equal(first(changed.text).text,'{이름:은} 맞았어.');
  assert.deepEqual(first(changed.text).textSpans,[{start:7,end:10,format:{face:'archive'}}]);
  const token = selected('# 첫 장\n{이름:은} 가만히 숨었다.','이름',{highlight:'lavender'});
  const styled = first(token.text);
  assert.equal(styled.text,'{이름:은} 가만히 숨었다.');
  assert.deepEqual(textSpanChunks(styled.text,styled.textSpans),[
    {text:'{이름:은}',format:{highlight:'lavender'}},
    {text:' 가만히 숨었다.'},
  ]);
});

test('styled ranges follow edits and sentence-position preview without leaking syntax', () => {
  assert.deepEqual(rebaseTextSpans('나는 들어갔다','결국 나는 들어갔다',[{start:3,end:7,format:{strike:true}}]),[
    {start:6,end:10,format:{strike:true}},
  ]);
  const source = '문이 울렸다. 그리고 나는 발소리를 들었다.';
  const written = selected(source,'발소리',{highlight:'lavender'});
  const parsed = parseStory(written.text);
  const game = { sceneId: parsed.story.start, index:0 };
  const preview = previewLocation(parsed,written.text,written.start + 1);
  assert.ok(applyPreviewLocation(parsed.story,game,preview));
  const shown = parsed.story.scenes[game.sceneId].blocks[0];
  assert.equal(shown.text,'그리고 나는 발소리를 들었다.');
  assert.equal(shown.text.slice(shown.textSpans[0].start,shown.textSpans[0].end),'발소리');
});

test('unrecognized author markers remain intact and unknown span values cannot become classes', () => {
  const raw = '글 {{글꾸: неизвестно}}내용{{/글꾸}} 이후';
  assert.equal(first(raw).text,raw);
  assert.deepEqual(setSpanStyle('글자',[],0,2,{highlight:'orange',layout:'heading',underline:true}),[
    {start:0,end:2,format:{underline:true}},
  ]);
});
