import test from 'node:test';
import assert from 'node:assert/strict';
import { lockerClues } from '../js/reader/blocks/horror.js';

const empty = '0001~0006은 모두 비어 있다(0003 문 안쪽엔 작은 고양이 스티커가 붙어 있다).';
const seven = "0007에만 낡은 기타 피크와 '아빠한테 하려던 말 — 7월 7일'이라는 쪽지가 남아 있다.";
const eight = '그리고 내 꼬리표와 같은 0008 사물함은 글자 자물쇠로 잠겨 있다.';
const clue = [empty, seven, eight].join(' ');

test('numbered locker display preserves all original clue sentences', () => {
  assert.deepEqual(lockerClues({ clue }), { empty, doors: { '0007': seven, '0008': eight } });
});

test('ordinary, incomplete and forbidden-target flashlights keep their existing behavior', () => {
  for (const block of [{ clue: '책상 밑.' }, { clue: [empty, seven].join(' ') }, { clue, taboo: '거울' }, {}]) {
    assert.equal(lockerClues(block), null);
  }
});
