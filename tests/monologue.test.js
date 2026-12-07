import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { selectedInlineText, styleInlineSelection } from '../js/editor/write/text-styles.js';
import { cleanSpanFormat } from '../js/engine/text-spans.js';

test('선택한 혼잣말에만 연출을 붙이고 원래 문장·문단·다른 꾸밈을 지킨다', () => {
  const source = '# 시작\n바람이 멎었다. “……나 말고 또 있어?” 문이 닫혔다.\n\n[엔딩: 끝]';
  const selected = '“……나 말고 또 있어?”';
  const start = source.indexOf(selected);
  const end = start + selected.length;
  const ranges = selectedInlineText(parseStory(source), source, start, end);
  const { text } = styleInlineSelection(source, start, end, ranges, { delivery: 'aside', italic: true });
  const parsed = parseStory(text);
  assert.deepEqual(parsed.issues, []);
  const { story, errors } = prepareStory(parsed.story);
  assert.deepEqual(errors, []);
  const block = story.scenes[story.start].blocks[0];
  assert.equal(block.text, '바람이 멎었다. “……나 말고 또 있어?” 문이 닫혔다.');
  assert.equal(story.scenes[story.start].blocks.filter((b) => b.type === 'narration').length, 1);
  assert.deepEqual(block.textSpans, [{ start: '바람이 멎었다. '.length, end: '바람이 멎었다. '.length + selected.length, format: { delivery: 'aside', italic: true } }]);
});

test('전체 줄 독백이 [타자]와 함께 적용되고 지원하지 않는 값은 제거한다', () => {
  const parsed = parseStory('# 시작\n[글꾸미기: 몽글한 독백] [타자] 나는 뭘 기다린 걸까.\n\n[엔딩: 끝]');
  assert.deepEqual(parsed.issues, []);
  const { story } = prepareStory(parsed.story);
  const block = story.scenes[story.start].blocks[0];
  assert.deepEqual(block.format, { delivery: 'thought' });
  assert.equal(block.fx, 'type');
  assert.equal(block.text, '나는 뭘 기다린 걸까.');
  assert.deepEqual(cleanSpanFormat({ delivery:'custom' }), {});
});

test('짧은 태그 두 가지를 바로 쓰고 다른 연출과 같이 적용할 수 있다', () => {
  const parsed = parseStory('# 시작\n[혼잣말] “나 혼자인데.”\n[독백] [타자] 문이 왜 잠겼지?');
  assert.deepEqual(parsed.issues, []);
  const blocks = parsed.story.scenes[parsed.story.start].blocks;
  assert.deepEqual(blocks.slice(0, 2).map(({format, text, fx}) => [format?.delivery, text, fx]), [
    ['aside', '“나 혼자인데.”', undefined], ['thought', '문이 왜 잠겼지?', 'type'],
  ]);
});
