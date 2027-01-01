// [효과글자: 쾅!!]: 크게 나왔다가 다음 문장에서 사라지는 글자
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readSfxWord, writeSfxWord, readSfxTag, writeSfxTag, cleanSfxWord, SFX_WORD_OPTIONS } from '../js/engine/sfx-word.js';
import { needsReadingBeat } from '../js/engine/reading-beat.js';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { visualBlockTitle } from '../js/editor/write/visual-blocks.js';
import { wrapSfxWordLine } from '../js/editor/write/effect-library.js';

const read = (src) => {
  const parsed = parseStory(`# 시작\n${src}`);
  const { story } = prepareStory(JSON.parse(JSON.stringify(parsed.story)));
  return { issues: parsed.issues, blocks: Object.values(story.scenes)[0].blocks.filter((b) => b.type !== 'ending') };
};

test('글자와 꾸밈을 순서 상관없이 알아보고, 기본값은 적지 않아요', () => {
  assert.deepEqual(readSfxWord('쾅!! | 강하게 | 먹붓 | 크게 | 빨강'), { text: '쾅!!', long: false, word: { font: 'ink', size: 'full', shake: 'strong', color: '#e5484d' }, bad: [] });
  assert.deepEqual(readSfxWord('쿵 | 명조 | 보통').word, {});
  assert.deepEqual(readSfxWord('쿵 | 네모').bad, ['네모']);
  assert.equal(readSfxWord('가나다라마바사아자차카타파하').long, true);
  for (const [key, values] of Object.entries(SFX_WORD_OPTIONS)) for (const id of Object.keys(values).slice(1)) {
    assert.deepEqual(readSfxWord(writeSfxWord('쾅', { [key]: id }).slice(7, -1)).word, { [key]: id }, `${key}:${id} 왕복`);
  }
});

test('문장에 붙으면 같이 나오고, 혼자 쓰면 한 번 멈춰요', () => {
  const { blocks: [word, line, alone], issues } = read('[효과글자: 쾅!! | 크게] 문이 열렸다.\n\n[효과글자: 철컥]');
  assert.deepEqual([word.effect, word.text, word.word, line.text], ['sfxword', '쾅!!', { size: 'full' }, '문이 열렸다.']);
  assert.equal(needsReadingBeat(word), false);
  assert.deepEqual(alone.word, { solo: true });
  assert.equal(needsReadingBeat(alone), true);
  assert.equal(issues.length, 0);
});

test('소리는 글자보다 먼저: 어느 쪽을 앞에 써도 같아요', () => {
  for (const src of ['[소리: 쾅] [효과글자: 쾅] 문이 닫혔다.', '[효과글자: 쾅] [소리: 쾅] 문이 닫혔다.']) {
    assert.deepEqual(read(src).blocks.map((b) => b.effect ?? b.type), ['sound', 'sfxword', 'narration'], src);
  }
});

test('빈 글자·모르는 꾸밈은 알려 주고 문장은 살려요', () => {
  const empty = read('[효과글자: ] 문이 닫혔다.');
  assert.equal(empty.issues.length, 1);
  assert.deepEqual(empty.blocks.map((b) => b.text), ['문이 닫혔다.']);
  assert.equal(read('[효과글자: 쾅 | 네모] 문.').issues.length, 1);
});

test('저장된 작품의 이상한 값은 지워요', () => {
  assert.deepEqual(cleanSfxWord({ font: 'url(x)', size: 'full', color: 'red;x', solo: 'y', extra: 1 }), { size: 'full' });
  assert.deepEqual(cleanSfxWord(null), {});
  const raw = parseStory('# 시작\n문장').story;
  raw.scenes[Object.keys(raw.scenes)[0]].blocks.unshift({ type: 'effect', effect: 'sfxword', text: 42, word: [] }, { type: 'effect', effect: 'shake', word: { font: 'ink' } });
  const [a, b] = Object.values(prepareStory(raw).story.scenes)[0].blocks;
  assert.deepEqual([a.text, a.word, b.word], ['42', {}, undefined]);
});

test('에디터: 태그만 바꾸고 앞뒤 글은 그대로, 줄에 붙이기', () => {
  const tag = readSfxTag('[소리: 쾅] [효과글자: 쾅!!] 문이 열렸다.');
  assert.equal(writeSfxTag(tag, '쿵', { font: 'ink' }, tag.after), '[소리: 쾅] [효과글자: 쿵 | 먹붓] 문이 열렸다.');
  assert.equal(readSfxTag('그냥 [효과글자: 쾅]'), null);
  assert.equal(visualBlockTitle({ type: 'narration', raw: '[효과글자: 쾅!!] 문.' }), '효과글자 보며 고치기');
  assert.equal(wrapSfxWordLine('문이 열렸다.', 0, 0).text, '[효과글자: 쾅!!] 문이 열렸다.');
  assert.equal(wrapSfxWordLine('[효과글자: 쿵] 문.', 0, 0).text, '[효과글자: 쿵] 문.');
});
