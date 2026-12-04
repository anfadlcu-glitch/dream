import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convertManuscript } from '../js/editor/convert.js';

const story = {
  reader: { fields: { 이름: {} } },
  characters: { haru: { name: '윤하루', messengerName: '하루🌧' } },
};

test('지문은 빈 줄로 문단을 나눈다', () => {
  const { blocks } = convertManuscript('비가 왔다.\n우산이 없다.\n\n한숨을 쉬었다.', story);
  assert.deepEqual(blocks, [
    { type: 'narration', text: '비가 왔다.\n우산이 없다.' },
    { type: 'narration', text: '한숨을 쉬었다.' },
  ]);
});

test('따옴표로 감싼 줄은 대사', () => {
  const { blocks } = convertManuscript('"안녕"\n“잘 지냈어?”\n「응」\n"안녕" 하고 웃었다.', story);
  assert.deepEqual(blocks.map((b) => b.type), ['dialogue', 'dialogue', 'dialogue', 'narration']);
  assert.equal(blocks[1].text, '잘 지냈어?');
  assert.equal(blocks[0].character, '');
});

test('[카톡] 줄은 메신저로 묶이고, 아는 캐릭터·나·새 캐릭터를 구분', () => {
  const text = '[카톡] 하루🌧: 어디야\n[카톡] 나: 집\n\n[카톡] {이름}: 왜?\n[카톡] 서진: 나도 있음';
  const { blocks, newCharacters } = convertManuscript(text, story);
  assert.equal(blocks.length, 1);
  const m = blocks[0];
  assert.equal(m.room, '하루🌧');
  assert.deepEqual(m.messages.map((x) => x.from), ['haru', 'me', 'me', 'char1']);
  assert.deepEqual(Object.values(newCharacters).map((c) => c.name), ['서진']);
});

test('[시스템] 줄은 시스템창으로 묶인다', () => {
  const { blocks } = convertManuscript('[시스템] 퀘스트 발생\n[시스템] 보상: 우산', story);
  assert.deepEqual(blocks, [{ type: 'system', style: 'status', title: '', text: '퀘스트 발생\n보상: 우산' }]);
});

test('섞여 있을 때 순서 유지 + 개수 세기', () => {
  const text = '문을 열었다.\n"누구야?"\n[카톡] 하루🌧: 나야\n그가 웃었다.\n[시스템] 호감도 상승';
  const { blocks, counts } = convertManuscript(text, story);
  assert.deepEqual(blocks.map((b) => b.type), ['narration', 'dialogue', 'messenger', 'narration', 'system']);
  assert.deepEqual(counts, { narration: 2, dialogue: 1, messenger: 1, system: 1 });
});

test('같은 새 이름은 캐릭터를 한 번만 만든다, story는 바뀌지 않는다', () => {
  const s = JSON.parse(JSON.stringify(story));
  const { newCharacters } = convertManuscript('[카톡] 민지: a\n[카톡] 민지: b', s);
  assert.equal(Object.keys(newCharacters).length, 1);
  assert.deepEqual(s, story);
});

test('Windows 줄바꿈(\\r\\n)도 처리', () => {
  const { blocks } = convertManuscript('가\r\n\r\n나', story);
  assert.equal(blocks.length, 2);
});
