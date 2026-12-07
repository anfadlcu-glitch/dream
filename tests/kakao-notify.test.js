import assert from 'node:assert/strict';
import test from 'node:test';
import { parseStory } from '../js/editor/parser.js';
import { puzzleCopyLines } from '../js/editor/write/puzzle-copy.js';
import { effectResults } from '../js/editor/write/effect-library.js';

test('카톡 알림을 공지에서 찾고 직접 쓴 알림은 대화방 아닌 notify로 연결', () => {
  assert.ok(effectResults('notice', '').some(({ id }) => id === 'notice:카톡'));
  const line = puzzleCopyLines('notice:카톡', { label: '최종수', text: '니 사물함에 넣어놨다.', time: '17:05' });
  assert.deepEqual(line, ['[알림: 카톡] 최종수 | 니 사물함에 넣어놨다. | 17:05']);
  const parsed = parseStory(line[0]);
  assert.deepEqual(parsed.issues, []);
  assert.deepEqual(parsed.story.scenes[parsed.story.start].blocks[0], { type: 'notify', app: '카톡', title: '최종수', text: '니 사물함에 넣어놨다.', time: '17:05' });
  assert.equal(puzzleCopyLines('notice:카톡', { label: '최종수', text: '야.', time: '24:10' }), null);
  assert.deepEqual(puzzleCopyLines('notice:카톡', { label: '최종수', text: '야.' }), ['[알림: 카톡] 최종수 | 야.']);
});
