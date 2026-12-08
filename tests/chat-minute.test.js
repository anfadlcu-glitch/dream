import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addChatMinutes, chatMinuteStepper } from '../js/editor/write/chat-time.js';

test('+1분 세 번이면 바로 위 시각에서 3분 늘어난다', () => {
  const stepper = chatMinuteStepper();
  const first = stepper.next('22:04', '');
  const second = stepper.next('22:04', first);
  assert.deepEqual([first, second, stepper.next('22:04', second)], ['22:05', '22:06', '22:07']);
});
test('자정 이후는 00시로 돌리고 위 시각이 없으면 추정하지 않는다', () => {
  assert.equal(addChatMinutes('23:59', 1), '00:00');
  assert.equal(addChatMinutes('23:59', 3), '00:02');
  for (const value of ['', '25:00', '8:10', '12:62']) assert.equal(addChatMinutes(value, 1), null);
});
test('직전 메시지 시각이나 직접 입력한 값이 바뀌면 새 기준으로 1분부터', () => {
  const stepper = chatMinuteStepper();
  assert.equal(stepper.next('13:40', ''), '13:41');
  assert.equal(stepper.next('14:40', '13:41'), '14:41');
  assert.equal(stepper.next('14:40', '14:59'), '14:41');
  stepper.reset();
  assert.equal(stepper.next('14:40', '14:41'), '14:41');
});
