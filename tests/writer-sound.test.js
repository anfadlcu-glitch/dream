import { test } from 'node:test';
import assert from 'node:assert/strict';
import { insertSound } from '../js/editor/write/sound-edit.js';
import { soundOptions } from '../js/editor/write/sound-picker.js';
import { resolveSoundEffect } from '../js/engine/sound-names.js';

test('선택한 노크 문장에 효과 태그를 바로 붙임', () => {
  const text = '똑. 똑. 똑.\n문이 열렸다.';
  assert.equal(insertSound(text, 0, 9, '노크').text, '[소리: 노크] 똑. 똑. 똑.\n문이 열렸다.');
});

test('문장 일부를 골라도 앞뒤 원고는 남고 태그를 줄 처음에 둠', () => {
  const text = '복도 안에서 쿵 하고 울렸다.';
  const at = text.indexOf('쿵');
  assert.equal(insertSound(text, at, at + 1, '쿵').text, '복도 안에서 \n[소리: 쿵] 쿵\n 하고 울렸다.');
});

test('선택지 반응의 들여쓰기와 기존 효과 태그를 보존함', () => {
  const text = '? 문을 연다\n  [흔들림] 문이 닫혔다.';
  assert.equal(insertSound(text, text.indexOf('문이'), text.length, '쾅').text, '? 문을 연다\n  [소리: 쾅] [흔들림] 문이 닫혔다.');
});

test('선택 없이도 넣거나 기존 소리 종류를 바꿀 수 있음', () => {
  assert.equal(insertSound('\n', 0, 0, '철컥').text, '[소리: 철컥]\n');
  const text = '[소리: 노크] 문장이 있다.';
  assert.equal(insertSound(text, 0, 0, '쿵').text, '[소리: 쿵] 문장이 있다.');
});

test('기본 합성음 12종은 유지하고 통합 보관함은 모든 합성음 제공', () => {
  const palette = soundOptions(false);
  assert.deepEqual(palette.map(({ label }) => label), [
    '또각또각', '터벅터벅', '자박자박', '끼이익', '쿵', '쾅',
    '노크', '두근두근', '철컥', '딸깍', '지직', '진동',
  ]);
  assert.deepEqual(soundOptions(true).slice(12, 14).map(({ id }) => id), ['shutter', 'glass-scratch']);
  assert.deepEqual(soundOptions(true).slice(-12).map(({ id }) => id), [
    'water-drop', 'key-jingle', 'electrical-fade', 'night-insects', 'court-whistle', 'crowd-cheer', 'court-timeout', 'court-match-end', 'volleyball-bounce', 'court-shoe-squeak', 'sniffle', 'tear-drop',
  ]);
  for (const option of soundOptions(true)) {
    assert.equal(resolveSoundEffect(option.label), option.id);
    assert.ok(option.desc);
  }
});
