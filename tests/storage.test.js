import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStorage } from '../js/engine/storage.js';

// 가짜 localStorage (테스트용)
function fakeLocalStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    data,
  };
}

test('localStorage가 있으면 거기에 저장한다', () => {
  const ls = fakeLocalStorage();
  const s = createStorage({ backend: ls });
  assert.equal(s.set('a', { x: 1 }), true);
  assert.deepEqual(s.get('a'), { x: 1 });
  assert.equal(ls.data.get('inovel:a'), '{"x":1}');
  assert.equal(s.isPersistent(), true);
});

test('localStorage가 없으면(null) 메모리에 저장한다', () => {
  const s = createStorage({ backend: null });
  assert.equal(s.set('a', 5), false);
  assert.equal(s.get('a'), 5);
  assert.equal(s.isPersistent(), false);
});

test('저장 중 에러(용량 초과 등)가 나도 멈추지 않고 메모리에 남는다', () => {
  const broken = {
    getItem: () => { throw new Error('blocked'); },
    setItem: () => { throw new Error('QuotaExceeded'); },
    removeItem: () => { throw new Error('blocked'); },
  };
  const s = createStorage({ backend: broken });
  assert.equal(s.set('k', [1, 2]), false);
  assert.deepEqual(s.get('k'), [1, 2]);
  assert.equal(s.isPersistent(), false);
  s.remove('k'); // 에러가 나지 않아야 함
  assert.equal(s.get('k', 'none'), 'none');
});

test('깨진 JSON이 들어 있으면 기본값을 돌려준다', () => {
  const ls = fakeLocalStorage();
  ls.setItem('inovel:bad', '{깨짐');
  const s = createStorage({ backend: ls });
  assert.equal(s.get('bad', 'fallback'), 'fallback');
});

test('꺼낸 객체를 고쳐도 저장된 값은 바뀌지 않는다', () => {
  const s = createStorage({ backend: null });
  s.set('obj', { n: 1 });
  const got = s.get('obj');
  got.n = 99;
  assert.equal(s.get('obj').n, 1);
});

test('Node처럼 localStorage가 아예 없는 환경에서도 동작한다', () => {
  const s = createStorage();
  s.set('z', 'ok');
  assert.equal(s.get('z'), 'ok');
});
