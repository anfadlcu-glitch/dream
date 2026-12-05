// 알림·공지 5양식: [공지: 기본|푸시|경고|토스트|위젯] + 예전 [시스템]·[경고] 호환
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory, SYSTEM_SKINS, NOTICE_KINDS } from '../js/engine/story.js';

const blocks = (src) => {
  const r = parseStory(`# 시작\n${src}\n`);
  return { blocks: Object.values(r.story.scenes)[0].blocks, issues: r.issues, story: r.story };
};

test('양식1 기본 = [시스템], 양식3 경고 = [경고] 와 같은 창', () => {
  const a = blocks('[공지: 기본] 퀘스트가 도착했습니다.').blocks[0];
  const b = blocks('[시스템] 퀘스트가 도착했습니다.').blocks[0];
  assert.deepEqual(a, b);
  assert.deepEqual(a, { type: 'system', style: 'alert', display: 'popup', skin: 'editorial', text: '퀘스트가 도착했습니다.' });
  const w = blocks('[공지: 경고] 뒤를 보지 마.').blocks[0];
  assert.equal(w.style, 'warning');
  assert.equal(w.skin, 'editorial');
  assert.deepEqual(w, blocks('[경고] 뒤를 보지 마.').blocks[0]);
});

test('[공지: 기본] 아래 ? 줄은 창 안의 단추', () => {
  const { blocks: bs, issues } = blocks('[공지: 기본] 수락할까요?\n? 수락\n? 거절');
  assert.deepEqual(issues, []);
  assert.deepEqual(bs[0].buttons.map((x) => x.text), ['수락', '거절']);
});

test('푸시·토스트·위젯', () => {
  assert.deepEqual(blocks('[공지: 푸시] 메시지 | 지금 어디야?').blocks[0], { type: 'notice', kind: 'push', text: '지금 어디야?', app: '메시지' });
  assert.deepEqual(blocks('[공지: 푸시] 지금 어디야?').blocks[0].app, '알림');
  assert.deepEqual(blocks('[공지: 토스트] 기억 | 저장').blocks[0], { type: 'notice', kind: 'toast', text: '기억 | 저장' });
  assert.deepEqual(blocks('[공지: 위젯] 01:02 | 부재중 3통').blocks[0], { type: 'notice', kind: 'widget', text: '부재중 3통', time: '01:02' });
});

test('내용이 비면 경고, 예전 [공지] 안내문 화면은 그대로', () => {
  assert.equal(blocks('[공지: 토스트]').issues.length, 1);
  const poster = blocks('[공지: 기숙사 규칙]\n1. 밤 10시 소등');
  assert.equal(poster.blocks[0].type, 'poster');
});

test('엔진: 정해진 모양만 남김 (작가 CSS 불가)', () => {
  assert.ok(SYSTEM_SKINS.includes('editorial'));
  const { story } = blocks('[공지: 토스트] 저장됨');
  const scene = Object.values(story.scenes)[0];
  scene.blocks.push({ type: 'notice', kind: '<style>', text: 'x'.repeat(500) });
  const out = prepareStory(story);
  assert.deepEqual(out.errors, []);
  const last = Object.values(out.story.scenes)[0].blocks.at(-1);
  assert.ok(NOTICE_KINDS.includes(last.kind));
  assert.equal(last.text.length, 300);
});
