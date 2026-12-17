import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EFFECTS } from '../js/editor/write/effect-library.js';
import { TOOL_GROUPS } from '../js/editor/write/groups.js';
import { parseStory } from '../js/editor/parser.js';

const get = id => EFFECTS.find(item => item.id === id);
const sample = (id, label) => get(id).forms.find(form => !label || form.label === label).lines;

test('카톡·방송과 기기 미리보기는 일상 문구로 바뀌되 기능 표시는 그대로다', () => {
  assert.match(sample('talk:kakao').join('\n'), /앞집 개가 짖어요.*\n.*저런/);
  assert.match(sample('talk:live', '템포 조절').join('\n'), /\(정적\) \(3초\)/);
  assert.match(sample('device:phone', '알림에서 카톡 이어가기 예시').join('\n'), /알림도착: 0\.55초 \| 이준 \| 두 장/);
  assert.match(sample('fx:blood').join('\n'), /^\[피\] 딸기잼$/);
  for (const [id,label] of [['talk:kakao'],['talk:live','템포 조절'],['device:phone','알림에서 카톡 이어가기 예시'],['flow:timer'],['paper:paperboard']]) {
    assert.deepEqual(parseStory(sample(id,label).join('\n')).issues, [], id);
  }
});

test('블라인드 예시와 빈 서류는 기존 내용 그대로다', () => {
  const blind = TOOL_GROUPS.find(group => group.id === 'talk').items.find(item => item.id === 'anon').forms.find(form => form.label === '블라인드 모양');
  assert.deepEqual(sample('talk:anon','블라인드 모양'), blind.lines);
  assert.deepEqual(sample('paper:document_sheet','표 없는 서류'), ['[서류]','  표: 숨김']);
});
