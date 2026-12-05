import test from 'node:test';
import assert from 'node:assert/strict';
import { notebookEntries } from '../js/reader/notebook.js';

test('수첩은 획득한 노트만 최신순으로 보여주고 같은 이름으로 갈리는 설명은 숨긴다', () => {
  const story = { scenes: {
    here: { blocks: [
      { type: 'item', kind: 'evidence', name: ' 봉투 ', text: '바닥에 있었다.' },
      { type: 'item', kind: 'clue', name: '번호', text: '4층이라는 뜻이다.' },
      { type: 'item', kind: 'memory', name: '연락처', text: '카드 뒷면에서 봤다.' },
    ] },
    later: { blocks: [
      { type: 'item', kind: 'evidence', name: '봉투', text: '다른 갈래에서만 공개되는 비밀.' },
      { type: 'item', kind: 'clue', name: '못 본 수첩', text: '다른 단서.' },
      { type: 'phone', apps: [{ memory: '연락처' }] },
    ] },
  } };
  const found = { items: [
    { kind: 'clue', name: '번호' },
    { kind: 'evidence', name: '봉투' },
    { kind: 'memory', name: '연락처' },
    { kind: 'toString', name: '지원하지 않는 노트' },
  ] };
  const labels = { clue: {}, evidence: {}, memory: {} };
  assert.deepEqual(notebookEntries(story, found, labels, (t) => t), [
    { kind: 'memory', name: '연락처', text: '' },
    { kind: 'evidence', name: '봉투', text: '' },
    { kind: 'clue', name: '번호', text: '4층이라는 뜻이다.' },
  ]);
  assert.deepEqual(notebookEntries(story, { items: [] }, labels, (t) => t), []);
});
