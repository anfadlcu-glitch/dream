import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory, TEXT_FX } from '../js/engine/story.js';
import { applyTool } from '../js/editor/write/doc.js';

const blocksOf = (src) => Object.values(parseStory(`# 1\n${src}`).story.scenes)[0].blocks;

test('[타자]·[피]·[창문]은 글자 연출이 붙은 지문 한 줄이 된다', () => {
  const blocks = blocksOf('앞 문장\n[타자] 문 뒤에 누가 있다\n[피] 도망쳐\n[창문] 살려줘\n뒷 문장');
  assert.deepEqual(blocks.slice(0, 5).map((b) => [b.type, b.fx ?? null, b.text]), [
    ['narration', null, '앞 문장'],
    ['narration', 'type', '문 뒤에 누가 있다'],
    ['narration', 'blood', '도망쳐'],
    ['narration', 'window', '살려줘'],
    ['narration', null, '뒷 문장'],
  ]);
});

test('[타자] 다음에 글이 없으면 경고', () => {
  const r = parseStory('# 1\n[피]');
  assert.ok(r.issues.some((i) => i.message.includes('[피]')));
});

test('엔진은 정해진 연출 이름만 남긴다', () => {
  assert.deepEqual(TEXT_FX, ['type', 'blood', 'window', 'blackout', 'shake', 'big', 'small', 'swap', 'glitch', 'address']);
  const raw = {
    meta: { id: 'x', title: 't' }, schemaVersion: 10, start: 's', characters: {}, variables: {}, endings: {},
    scenes: { s: { title: 's', blocks: [
      { type: 'narration', text: 'a', fx: 'blood' },
      { type: 'narration', text: 'b', fx: 'url(evil)' },
    ] } },
  };
  const { story, errors } = prepareStory(raw);
  assert.deepEqual(errors, []);
  assert.equal(story.scenes.s.blocks[0].fx, 'blood');
  assert.equal('fx' in story.scenes.s.blocks[1], false);
});

test('툴바 버튼은 고른 줄 앞에 문법을 붙인다', () => {
  assert.equal(applyTool('비명이 들렸다', 0, 0, 'type').text, '[타자] 비명이 들렸다');
  assert.equal(applyTool('도망쳐', 0, 3, 'blood').text, '[피] 도망쳐');
  assert.equal(applyTool('가\n나', 0, 3, 'window').text, '[창문] 가\n[창문] 나');
});

test('여러 줄 문단은 줄바꿈을 그대로 가진 지문 하나 (읽기 화면에서 한 줄씩 나옴)', () => {
  const [b] = blocksOf('첫 줄\n둘째 줄\n셋째 줄');
  assert.equal(b.text.split('\n').length, 3);
});

test('[암전]·[흔들림]·[크게]·[작게]·[글자바뀜]', () => {
  const blocks = blocksOf('[암전] 불이 꺼졌다\n[흔들림] 쾅!\n[크게] 거기 누구야\n[작게] 아무도 없어\n[글자바뀜: 괜찮아 | 도망쳐]\n[글자바뀜] 안녕 | 잘 가');
  assert.deepEqual(blocks.slice(0, 6).map((b) => [b.fx, b.text, b.after ?? null]), [
    ['blackout', '불이 꺼졌다', null], ['shake', '쾅!', null], ['big', '거기 누구야', null], ['small', '아무도 없어', null],
    ['swap', '괜찮아', '도망쳐'], ['swap', '안녕', '잘 가'],
  ]);
  const r = parseStory('# 1\n[글자바뀜: 혼자만]');
  assert.ok(r.issues.some((i) => i.message.includes('|')), '| 뒤 문장이 없으면 경고');
  assert.equal(applyTool('괜찮아', 0, 3, 'swap').text, '[글자바뀜: 괜찮아 | 바뀔 문장]');
});
