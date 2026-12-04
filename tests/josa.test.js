import { test } from 'node:test';
import assert from 'node:assert/strict';
import { finalSound, josaFor, withJosa } from '../js/engine/josa.js';

test('받침 판단', () => {
  assert.equal(finalSound('하루'), 'none');
  assert.equal(finalSound('여름'), 'other');
  assert.equal(finalSound('하늘'), 'rieul');
  assert.equal(finalSound('Alex'), 'unknown');
  assert.equal(finalSound(''), 'unknown');
  assert.equal(finalSound('여름 '), 'other', '끝 공백은 무시');
});

const cases = [
  // [단어, 조사, 기대 결과]
  ['여름', '은', '여름은'], ['하루', '은', '하루는'], ['하루', '는', '하루는'], ['여름', '는', '여름은'],
  ['여름', '이', '여름이'], ['하루', '이', '하루가'], ['하루', '가', '하루가'], ['여름', '가', '여름이'],
  ['여름', '을', '여름을'], ['하루', '을', '하루를'], ['하루', '를', '하루를'],
  ['여름', '와', '여름과'], ['하루', '과', '하루와'],
  ['여름', '아', '여름아'], ['하루', '아', '하루야'], ['하루', '야', '하루야'],
  ['여름', '랑', '여름이랑'], ['하루', '이랑', '하루랑'],
  // (으)로: ㄹ받침 예외
  ['집', '로', '집으로'], ['하루', '으로', '하루로'], ['하늘', '으로', '하늘로'], ['서울', '로', '서울로'],
  ['하늘', '으로는', '하늘로는'], ['집', '로는', '집으로는'], ['바다', '으로는', '바다로는'],
  // ㄹ받침이어도 다른 조사는 보통 규칙
  ['하늘', '은', '하늘은'], ['하늘', '이', '하늘이'], ['하늘', '아', '하늘아'], ['하늘', '랑', '하늘이랑'],
  ['여름', '예요', '여름이에요'], ['하루', '이에요', '하루예요'],
  ['여름', '나', '여름이나'], ['하루', '라고', '하루라고'],
];

for (const [word, josa, expected] of cases) {
  test(`${word} + ${josa} → ${expected}`, () => {
    assert.equal(withJosa(word, josa), expected);
  });
}

test('숫자로 끝나는 이름은 읽는 소리로 판단', () => {
  assert.equal(withJosa('민지2', '은'), '민지2는'); // 이
  assert.equal(withJosa('민지3', '은'), '민지3은'); // 삼
  assert.equal(withJosa('민지7', '으로'), '민지7로'); // 칠 (ㄹ)
  assert.equal(withJosa('민지6', '으로'), '민지6으로'); // 육
});

test('받침을 모르면(영어 등) 둘 다 보여 준다', () => {
  assert.equal(josaFor('Alex', '은'), '은(는)');
  assert.equal(josaFor('Alex', '이'), '이(가)');
  assert.equal(josaFor('Alex', '랑'), '(이)랑');
  assert.equal(josaFor('Alex', '로'), '(으)로');
  assert.equal(josaFor('Alex', '예요'), '(이)에요');
});

test('모르는 조사는 그대로 붙인다', () => {
  assert.equal(withJosa('여름', '의'), '여름의');
});
