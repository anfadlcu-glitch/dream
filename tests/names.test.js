import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fillText, resolveNames } from '../js/engine/names.js';

const names = { 성: '한', 이름: '여름', 애칭: '름이' };

test('기본 치환', () => {
  assert.equal(fillText('{성}{이름}, 안녕', { names }), '한여름, 안녕');
});

test('조사 자동 처리', () => {
  assert.equal(fillText('{이름:는} 웃었다.', { names }), '여름은 웃었다.');
  assert.equal(fillText('{애칭:아}, 가자', { names }), '름이야, 가자');
  assert.equal(fillText('{이름:이랑} 같이', { names: { 이름: '하루' } }), '하루랑 같이');
  assert.equal(fillText('{이름:로} 저장', { names: { 이름: '하늘' } }), '하늘로 저장');
});

test('한 문장에 여러 개', () => {
  assert.equal(fillText('{이름:아}, {이름:을} 봤어', { names: { 이름: '하루' } }), '하루야, 하루를 봤어');
});

test('없는 이름표나 일반 중괄호는 그대로', () => {
  assert.equal(fillText('{모르는칸} {그냥 괄호}', { names }), '{모르는칸} {그냥 괄호}');
});

test('변수 값 표시', () => {
  assert.equal(fillText('호감도 {$love}', { vars: { love: 35 } }), '호감도 35');
  assert.equal(fillText('폰: {$saw}', { vars: { saw: true } }), '폰: 예');
  assert.equal(fillText('{$nope}', { vars: {} }), '{$nope}');
});

test('문자열이 아니면 빈 문자열', () => {
  assert.equal(fillText(undefined), '');
});

test('이름 정리: 빈칸은 기본값, 중괄호 제거, 길이 제한', () => {
  const story = { reader: { fields: { 성: { default: '한' }, 이름: { default: '여름' } } } };
  assert.deepEqual(resolveNames(story, { 성: '  ', 이름: '{하루}' }), { 성: '한', 이름: '하루' });
  assert.equal(resolveNames(story, { 이름: '가'.repeat(30) }).이름.length, 12);
});

test('Object 기본 속성 이름(toString 등)은 이름표로 취급하지 않는다', () => {
  assert.equal(fillText('{toString}', { names }), '{toString}');
});
