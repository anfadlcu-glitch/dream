// 자동 연출 제안 (규칙 기반): 그냥 쓴 글·붙여 넣은 글에서 어울리는 연출 찾기
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggestEffects, applySuggestions } from '../js/editor/write/suggest.js';
import { parseStory } from '../js/editor/parser.js';

const kinds = (text) => suggestEffects(text).map((s) => s.kind);
const fixAll = (text) => applySuggestions(text, suggestEffects(text));

test('대화 로그 → 카톡 말풍선, ㅇㅇ·나는 드림주, …로 시작하면 망설임', () => {
  const text = '은우: 자?\nㅇㅇ: 아니\n은우: …아까 한 말 진심이야';
  assert.equal(fixAll(text), '@은우: 자?\n@나: 아니\n[망설임] @은우: …아까 한 말 진심이야');
});

test('카톡 내보내기 형식(PC·모바일)과 날짜 줄도 알아본다', () => {
  const pc = '--------------- 2024년 3월 2일 토요일 ---------------\n[은우] [오후 3:12] 자?\n[나] [오후 3:13] 응';
  assert.equal(fixAll(pc), '[날짜: 3월 2일]\n@은우: 자?\n@나: 응');
  assert.equal(fixAll('2024. 3. 2. 오후 3:12, 은우 : 뭐해'), '@은우: 뭐해');
});

test('대화 줄이 하나뿐이고 아는 인물도 아니면 제안하지 않음 (오해 방지)', () => {
  assert.deepEqual(kinds('결론: 그는 범인이 아니었다.'), []);
  // 이미 @은우로 쓴 인물이면 한 줄이라도 제안
  assert.deepEqual(kinds('@은우: 안녕\n지문\n은우: 또 왔어'), ['kakao']);
});

test('앞 문장의 "한참 뒤"·"연달아"에 맞춰 느림/빠름', () => {
  assert.match(fixAll('한참 뒤에야 답장이 왔다.\n은우: 미안\n은우: 자고 있었어'), /\[느림\] @은우: 미안\n@은우: 자고 있었어/);
  assert.match(fixAll('메시지가 연달아 울렸다.\n은우: 야\n은우: 야!!'), /\[빠름\] @은우: 야\n/);
});

test('쪽지·구겨진 종이·비밀 잉크: 단서 줄 다음의 내용을 기믹으로', () => {
  assert.equal(fixAll('책상 위 쪽지를 펼쳤다.\n"오늘 밤 12시 옥상으로 와."'), '책상 위 쪽지를 펼쳤다.\n[접힌쪽지: 오른쪽] 쪽지 | 오늘 밤 12시 옥상으로 와.');
  assert.equal(fixAll('구겨진 편지를 주워 들었다.\n“미안해. 내 잘못이 아니었어.”'), '구겨진 편지를 주워 들었다.\n[구겨진종이] 미안해. 내 잘못이 아니었어.');
  assert.equal(fixAll('자외선 램프를 비추자 글씨가 떠올랐다.\n"범인은 3층에 산다"'), '자외선 램프를 비추자 글씨가 떠올랐다.\n[비밀잉크: uv] 아무것도 적혀 있지 않은 종이 | 범인은 3층에 산다');
  assert.match(fixAll('레몬즙으로 쓴 글씨를 불에 쬐었다. 이렇게 적혀 있었다.\n열쇠는 화분 밑'), /\[비밀잉크: 시약\] .* \| 열쇠는 화분 밑/);
});

test('시스템·경고·스포·구분선·번호 선택지', () => {
  assert.equal(fixAll('【알림】 호감도가 올랐습니다'), '[시스템: 알림] 호감도가 올랐습니다');
  assert.equal(fixAll('[알림] 경고: 체력이 10 남았습니다'), '[경고: 알림] 경고: 체력이 10 남았습니다');
  assert.equal(fixAll('【체력이 부족합니다】'), '[시스템] 체력이 부족합니다');
  assert.equal(fixAll('||사실 은우는 알고 있었다||'), '[스포] 사실 은우는 알고 있었다');
  assert.equal(fixAll('# 시작\n가\n***\n나\n* * *\n다'), '# 시작\n가\n# 장면 2\n나\n# 장면 3\n다');
  assert.equal(fixAll('어떻게 할까?\n1. 답장한다\n2. 모른 척 잔다'), '어떻게 할까?\n? 답장한다\n? 모른 척 잔다');
});

test('이미 연출 문법인 줄과 들여쓴 반응은 건드리지 않는다', () => {
  const text = '[시스템] 안녕\n@은우: 자?\n? 답장\n  은우: 이건 반응\n// 은우: 메모';
  assert.deepEqual(suggestEffects(text), []);
});

test('무시한 제안은 다시 안 나오고, 적용한 결과는 파서 오류가 없다', () => {
  const text = '은우: 자?\n나: 응\n\n쪽지를 펼쳤다.\n"옥상으로 와"\n\n1. 간다\n2. 안 간다\n\n***\n끝';
  const all = suggestEffects(text);
  assert.deepEqual(all.map((s) => s.kind), ['kakao', 'note', 'choice', 'scene']);
  assert.equal(suggestEffects(text, { ignore: new Set([all[0].id]) }).length, 3);
  const issues = parseStory(applySuggestions(text, all)).issues.filter((i) => i.severity === 'error');
  assert.deepEqual(issues, []);
});

test('그사이 글이 바뀐 제안은 적용하지 않는다', () => {
  const text = '은우: 자?\n나: 응';
  const [s] = suggestEffects(text);
  assert.equal(applySuggestions('은우: 바뀜\n나: 응', [s]), '은우: 바뀜\n나: 응');
});
