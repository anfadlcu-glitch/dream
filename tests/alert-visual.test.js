import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { readAlertSource, writeAlertSource } from '../js/editor/write/alert-visual.js';
import { readDepositSource, writeDepositSource } from '../js/editor/write/deposit-visual.js';

const block = (raw) => { const p = parseStory(raw); assert.deepEqual(p.issues, []); return Object.values(p.story.scenes)[0].blocks[0]; };

test('푸시·토스트·위젯: 고치지 않으면 그대로, 고치면 같은 문법으로 돌아와요', () => {
  for (const raw of ['[공지: 푸시]  메시지|지안: 안녕 | 둘', '[공지: 토스트] 저장 | 했다', '[소리: 문] [공지: 위젯] 01:02 | 부재 | 셋']) assert.equal(writeAlertSource(readAlertSource(raw)), raw);
  const edit = (raw, change) => writeAlertSource({ ...readAlertSource(raw), ...change, dirty: true });
  assert.equal(edit('[소리: 문] [공지: 푸시] 메시지 | 안녕', { text: '어디야?' }), '[소리: 문] [공지: 푸시] 메시지 | 어디야?');
  assert.deepEqual(block(edit('[공지: 위젯] 01:02 | 부재', { label: '9:30' })), { type: 'notice', style: 'widget', label: '09:30', text: '부재' });
  assert.equal(edit('[공지: 위젯] 01:02 | 부재', { label: '25:00' }), null);
  assert.equal(edit('[공지: 푸시] 메시지 | 안녕', { label: ' ' }), null);
  assert.equal(edit('[공지: 토스트] 저장', { text: '' }), null);
  assert.equal(readAlertSource('[공지: 퀘스트] a | b'), null);
});

test('입금·통장: 모르는 줄과 줄바꿈까지 그대로 지키고, 고친 줄만 바꿔요', () => {
  const raw = '[입금: 하늘뱅크]\r\n보낸 사람: 은우\r\n금액: 3500원\r\n이상한: 1\r\n기록: 12월 4일 | 화분 흙 | -4,500';
  assert.equal(writeDepositSource(readDepositSource(raw)), raw);
  const m = readDepositSource(raw);
  m.bank = '꿈뱅크';
  m.data.amount = 1200000;
  m.lines.find((x) => x.key === 'amount').dirty = true;
  const past = m.lines.find((x) => x.past);
  Object.assign(past, { dirty: true, past: { when: '어제', label: '커피', amount: -5000, balance: 100 } });
  assert.equal(writeDepositSource(m), '[입금: 꿈뱅크]\r\n보낸 사람: 은우\r\n금액: 1,200,000\r\n이상한: 1\r\n기록: 어제 | 커피 | -5,000 | 100');
  m.data.amount = 0;
  assert.equal(writeDepositSource(m), null);
  assert.equal(readDepositSource('[통장정리]\n금액: 10').style, 'book');
  assert.equal(readDepositSource('[배달]'), null);
});
