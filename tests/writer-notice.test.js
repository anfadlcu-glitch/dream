import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NOTICE_TEMPLATES } from '../js/editor/write/notice-templates.js';
import { insertScreenTemplate } from '../js/editor/write/doc.js';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';

test('공지 툴바의 8종 양식이 설명대로 삽입되고 파서·엔진에서 인식됨', () => {
  assert.deepEqual(NOTICE_TEMPLATES.map(({ mode }) => mode), ['기본', '푸시', '경고', '토스트', '위젯', '시계', '재난', '퀘스트']);
  const styles = ['basic', 'push', 'warning', 'toast', 'widget', 'clock', 'disaster', 'quest'];
  for (const [{ mode, label, desc, line }, style] of NOTICE_TEMPLATES.map((t, i) => [t, styles[i]])) {
    assert.ok(desc && !desc.includes('\n') && !/\p{Extended_Pictographic}/u.test(label + desc), mode);
    const original = '# 시작\n앞 문장\n뒷 문장';
    const result = insertScreenTemplate(original, 6, [line]);
    assert.equal(result.text, `# 시작\n앞 문장\n\n${line}\n\n뒷 문장`);
    const parsed = parseStory(result.text);
    assert.deepEqual(parsed.issues, [], mode);
    const prepared = prepareStory(parsed.story);
    assert.deepEqual(prepared.errors, [], mode);
    const [block] = prepared.story.scenes[prepared.story.start].blocks.slice(1);
    assert.equal(block.type === 'clock' ? 'clock' : block.notice ?? block.style, style, mode);
  }
});
