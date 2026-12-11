import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { blockOptions, isPausing } from '../js/engine/player.js';
import { readWon, formatWon, depositUnit } from '../js/engine/deposit.js';
import { passbookRows } from '../js/reader/blocks/deposit.js';

const draft = `# 가
[입금: 하늘뱅크]
보낸 사람: 김도윤
금액: 3,000,000원
잔액: 3,412,500
메모: 미안해
시간: 12월 5일 오후 11:41
기록: 12월 4일 | 편의점 | -4,500

[통장정리]
보낸 사람: 김도윤
금액: 3000000
잔액: 3412500
날짜: 2026-12-05
지점: 나미모리
기록: 2026-11-25 | 급여 | +2,000,000
기록: 2026-11-30 | 월세 | -500,000

[엔딩: 끝]`;

test('[입금]과 [통장정리]는 보낸 사람·금액·잔액·기록을 읽고 계속 버튼으로 멈춘다', () => {
  const { story, issues } = parseStory(draft);
  assert.equal(issues.length, 0);
  const [app, book] = story.scenes[story.start].blocks;
  assert.deepEqual(app, { type: 'deposit', style: 'app', bank: '하늘뱅크', from: '김도윤', amount: 3000000, balance: 3412500, memo: '미안해', when: '12월 5일 오후 11:41', history: [{ when: '12월 4일', label: '편의점', amount: -4500 }] });
  assert.equal(book.style, 'book');
  assert.equal(book.bank, '하늘은행');
  assert.equal(book.branch, '나미모리');
  assert.ok(isPausing(app));
  assert.deepEqual(blockOptions(book), [{ text: '계속' }]);
});

test('종이 통장은 비어 있는 지난 잔액을 새 잔액에서 거꾸로 채운다', () => {
  const { story } = prepareStory(parseStory(draft).story);
  const rows = passbookRows(story.scenes[story.start].blocks[1]);
  assert.deepEqual(rows.map((r) => r.balance), [912500, 412500, 3412500]);
  assert.equal(rows.at(-1).fresh, true);
});

test('금액은 숫자만 받고, 정리할 때 정해진 값만 남긴다', () => {
  assert.equal(readWon('3,000,000원'), 3000000);
  assert.equal(readWon('-4,500'), -4500);
  assert.ok(Number.isNaN(readWon('삼백만')));
  assert.equal(formatWon(3412500), '3,412,500');
  assert.ok(parseStory('# 가\n[입금]\n보낸 사람: 도윤\n\n[엔딩: 끝]').issues.some((i) => /금액/.test(i.message)));
  assert.ok(parseStory('# 가\n[입금]\n금액: 많이\n\n[엔딩: 끝]').issues.some((i) => /숫자/.test(i.message)));
  const { story } = prepareStory({ meta: { title: 't' }, start: 'a', scenes: { a: { blocks: [
    { type: 'deposit', style: 'atm', bank: '', from: 'x'.repeat(50), amount: -5, memo: '<b>', history: [{ label: '', amount: 0 }, 'bad'] },
  ] } } });
  const b = story.scenes.a.blocks[0];
  assert.equal(b.style, 'app');
  assert.equal(b.bank, '하늘뱅크');
  assert.equal(b.from.length, 20);
  assert.equal(b.amount, 5);
  assert.equal('history' in b, false);
});

test('엔화 공금통장: 계좌·적요·단위 보존, 기존 원화는 그대로', () => {
  const parsed = parseStory('# 가\n[통장정리: 나미모리 상공은행]\n통화: 엔\n계좌: 나미모리시 공금 수납계좌\n메모: 시설관리 제042호 · 복구비\n금액: 58,740엔\n날짜: 15:00\n보낸 사람: ㈜미나세 수입무역\n\n[엔딩: 끝]');
  assert.deepEqual(parsed.issues, []);
  const { story } = prepareStory(parsed.story);
  const [book] = story.scenes[story.start].blocks;
  assert.equal(book.currency, 'JPY');
  assert.equal(book.account, '나미모리시 공금 수납계좌');
  assert.equal(book.memo, '시설관리 제042호 · 복구비');
  assert.ok(!('balance' in book));
  assert.equal(passbookRows(book).at(-1).amount, 58740);
  assert.equal(depositUnit(book.currency), '엔');
  assert.equal(depositUnit(undefined), '원');
  assert.ok(parseStory('# 가\n[입금]\n통화: 기타\n금액: 2\n\n[엔딩: 끝]').issues.some((item) => item.message.includes('통화')));
});
