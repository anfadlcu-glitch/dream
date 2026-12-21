import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readSystemSource, writeSystemSource } from '../js/editor/write/system-visual.js';
import { parseStory } from '../js/editor/parser.js';

test('시스템창 보며 고치기: 안 고치면 글이 그대로예요', () => {
  for (const raw of ['[시스템] 퀘스트가 도착했습니다.', '[경고: 위험] 뒤를 돌아보지 마십시오.', '[시스템: 퀘스트]\n첫 줄\n둘째 줄\n? 확인\n  좋아.\n? 취소 -> #2']) {
    assert.equal(writeSystemSource(readSystemSource(raw)), raw);
  }
});

test('시스템창 보며 고치기: 제목·내용·종류·버튼을 고치면 같은 문법으로 돌려줘요', () => {
  const m = readSystemSource('[시스템] 퀘스트가 도착했습니다.');
  m.kind = '경고'; m.title = '위험'; m.text = '문을 열지 마십시오.\n?지금 당장'; m.dirty = true;
  m.buttons.opts.push({ text: '알겠다', goto: '2', head: '', body: [], bodyText: '', bodyDirty: false });
  const out = writeSystemSource(m);
  assert.equal(out, '[경고: 위험]\n문을 열지 마십시오.\n지금 당장\n? 알겠다 -> #2');
  const { story, issues } = parseStory(`# 1\n${out}\n\n# 2\n끝\n`);
  assert.deepEqual(issues.filter((i) => i.severity === 'error'), []);
  const b = Object.values(story.scenes)[0].blocks[0];
  assert.equal(b.style, 'warning');
  assert.equal(b.text, '문을 열지 마십시오.\n지금 당장');
  assert.equal(b.buttons[0].text, '알겠다');
});
