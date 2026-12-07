// 글쓰기 에디터 5개 대분류 툴바: 예시가 모두 바로 읽히는지, 예전 버튼이 빠지지 않았는지
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { TOOL_GROUPS } from '../js/editor/write/groups.js';
import { SCREEN_TEMPLATES } from '../js/editor/write/screen-templates.js';
import { LINE_TOOLS, WRAP_TOOLS, insertScreenTemplate } from '../js/editor/write/doc.js';

const all = TOOL_GROUPS.flatMap((g) => g.items);

test('대분류는 정해진 5개', () => {
  assert.deepEqual(TOOL_GROUPS.map((g) => g.label), ['대화', '종이·단서', '장치·퍼즐', '공포·연출', '분기·흐름']);
});

test('요청한 항목이 모두 겉에 보임', () => {
  const shown = (gid) => TOOL_GROUPS.find((g) => g.id === gid).items.filter((i) => !i.more).map((i) => i.label);
  assert.deepEqual(shown('talk'), ['마주 보고 말하기', '카톡 대화', '전화 수신', 'DM 쪽지', '느리게 도착', '빠르게 도착', '망설임', '다음 날', '읽음 기다리기', '실시간 게시판']);
  assert.deepEqual(shown('paper'), ['안내문', '포스트잇', '손글씨 일지', '사진첩', '매니저 노트', '접힌 쪽지', '구겨진 종이', '종이 뒷면', '눌린 글씨', '김 닦기', '비밀 잉크', '검열 긁기', '증거 수집', '두 기록 비교']);
  assert.deepEqual(shown('device'), ['타임아웃·시합 종료', '테이핑 해주기', '점수판 넘기기', '리시브', '하이파이브', '응원 게이지', '눈맞춤', '창문에 이어 그리기', '작전타임 보급', '날아오는 공 잡기', 'MVP 수첩', '가상 휴대폰', '키패드 자물쇠', '다이얼 자물쇠', '라디오 주파수', '조각 퍼즐', '추리 보드']);
  assert.deepEqual(shown('fx'), ['시스템창', '효과음', '빗소리 시작', '배경음 끊기', '남는 한 문장', '장면 전환', '경고창', '타자', '피 흐르는 글씨', '창문 글씨', '암전', '흔들림', '젖은 시야', '과호흡', '글자바뀜', '글리치', '스포 가림막']);
  assert.deepEqual(shown('flow'), ['선택지', '타이머', '경기시계', '침묵', '기억 조건', '엔딩']);
});

test('모든 예시는 빈 원고에 넣어도 경고 없이 읽힘', () => {
  for (const item of all) {
    assert.ok(item.forms.length >= 1, item.label);
    assert.ok(item.desc && !item.desc.includes('\n'), `${item.label}: 설명은 한 줄`);
    for (const form of item.forms) {
      const { text } = insertScreenTemplate('# 시작\n', '# 시작\n'.length, form.lines);
      const r = parseStory(text);
      assert.deepEqual(r.issues, [], `${item.label} · ${form.label}`);
      assert.deepEqual(prepareStory(r.story).errors, [], `${item.label} · ${form.label}`);
    }
  }
});

test('예전 툴바·추가 도구 버튼이 하나도 빠지지 않음', () => {
  const tools = new Set(all.map((i) => i.tool).filter(Boolean));
  for (const name of [...Object.keys(LINE_TOOLS), ...Object.keys(WRAP_TOOLS)]) assert.ok(tools.has(name), `툴 ${name}`);
  const lines = new Set(all.flatMap((i) => i.forms.map((f) => f.lines.join('\n'))));
  for (const t of SCREEN_TEMPLATES) {
    const used = lines.has(t.text.join('\n')) || all.some((i) => i.id === t.id);
    assert.ok(used, `추가 도구 ${t.label}`);
  }
});

test('이모지는 쓰지 않음', () => {
  const emoji = /\p{Extended_Pictographic}/u;
  for (const g of TOOL_GROUPS) {
    assert.ok(!emoji.test(g.label + g.hint), g.label);
    for (const i of g.items) assert.ok(!emoji.test(i.label + i.desc + i.forms.map((f) => f.label).join('')), i.label);
  }
});

test('새 연출과 비교 양식은 승인된 원고 문법을 삽입함', () => {
  const forms = (id) => all.find((item) => item.id === id).forms.map((form) => form.lines);
  assert.deepEqual(forms('rainStart'), [['[배경음: 빗소리]']]);
  assert.deepEqual(forms('ambienceCut'), [
    ['[배경음: 끊기]'],
    ['[배경음: 끊기] @여진: 먼저 가.'],
  ]);
  assert.deepEqual(forms('linger'), [['[여운] 먼저 가.']]);
  assert.deepEqual(forms('recordCompare'), [[
    '[기록비교: 당일과 오늘]',
    '  이전: 당일 | 안내판 모서리가 멀쩡하다.',
    '  이후: 오늘 | 안내판 오른쪽이 찌그러졌다.',
    '  이전사진: assets/dream-compare-before.png',
    '  이후사진: assets/dream-compare-after.png',
    '  단서: 안내판 오른쪽 모서리가 달라졌다.',
  ]]);
});
