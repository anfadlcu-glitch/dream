import test from 'node:test';
import assert from 'node:assert/strict';
import { indexMessengerThreads } from '../js/reader/blocks/messenger-threads.js';

test('thread references accept stable string or numeric IDs and hide replies unless opted in', () => {
  const { roots, replies } = indexMessengerThreads([
    { messageId: 1, replies: [{ messageId: 2 }, { messageId: '3', showInChat: true }] },
  ]);
  assert.deepEqual(roots.get('1'), ['2', '3']);
  assert.deepEqual(replies.get('2'), { root: '1', showInChat: false });
  assert.deepEqual(replies.get('3'), { root: '1', showInChat: true });
});

test('invalid, self, duplicate and nested thread refs cannot hide root messages', () => {
  const { roots, replies } = indexMessengerThreads([
    { messageId: 'root', replies: [null, { messageId: 'root' }, { messageId: 'other' }, { messageId: 'r' }, { messageId: 'r' }] },
    { messageId: 'other', replies: [{ messageId: 'r' }] },
  ]);
  assert.deepEqual(roots.get('root'), ['r']);
  assert.deepEqual(roots.get('other'), []);
  assert.deepEqual([...replies.keys()], ['r']);
  assert.equal(indexMessengerThreads(undefined).roots.size, 0);
});
