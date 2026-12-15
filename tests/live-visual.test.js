import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory } from '../js/editor/parser.js';
import { readLiveSource, writeLiveSource } from '../js/editor/write/live-visual.js';
import { SCREEN_TEMPLATES } from '../js/editor/write/screen-templates.js';

const liveBlock = (src) => Object.values(parseStory(`# 1\n${src}`).story.scenes)[0].blocks.find((b) => b.type === 'live');

test('방송 보며 고치기: 글 → 화면 → 글이 그대로 돌아와요', () => {
  const raw = [
    '[방송: 겜잘알TV | 새벽 3시 폐병원 탈출]',
    '  게임: 폐병원 탈출', '  시청자: 1,204', '  분위기: 공포', '  채팅 입력: 켜기', '  군중 채팅: 끄기',
    '  화면: 손전등 불빛', '  (0초)먼저온: 왔다', '  스트리머: 자 여러분 (2초)', '  스트리머: (정적) (2초)',
    '  (2초)냥냥펀치: 벌써 무서운데', '  @화면: 닉이 화면인 사람', '  후원: 익명 | 5,000 | 뒤 돌아보지 마세요',
    '  (3.5초)화면: 문이 열린다', '  투표: 들어갈까? | 들어간다 | 도망간다',
  ].join('\n');
  assert.equal(writeLiveSource(readLiveSource(raw)), raw);
  const tpl = SCREEN_TEMPLATES.find((t) => t.id === 'live').text.join('\n');
  assert.equal(writeLiveSource(readLiveSource(tpl)), tpl);
});

test('방송 보며 고치기: 고친 값이 문법대로 글이 되고 엔진이 그대로 읽어요', () => {
  const m = readLiveSource('[방송: 채널 | 제목]\n  화면: 시작');
  m.rows.push({ kind: 'chat', from: '시청자: 해킹', text: '줄\n바꿈', at: false, delay: 1.25 });
  m.rows.push({ kind: 'chat', from: '게임', text: '닉이 설정 낱말', at: false, delay: null });
  m.rows.push({ kind: 'streamer', text: '', silent: true, ms: null, delay: 2 });
  m.rows.push({ kind: 'chat', from: '빈줄', text: '   ', at: false, delay: null });
  m.mood = '잔잔';
  const out = writeLiveSource(m);
  assert.match(out, /^ {2}\(1\.3초\)시청자 해킹: 줄 바꿈$/m);
  assert.match(out, /^ {2}@게임: 닉이 설정 낱말$/m);
  assert.match(out, /^ {2}\(2초\)스트리머: \(정적\) \(1\.5초\)$/m);
  assert.doesNotMatch(out, /빈줄/, '빈 채팅은 가짜 글로 채우지 않고 빼요');
  const b = liveBlock(out);
  assert.equal(b.mood, 'calm');
  assert.deepEqual(b.items.map((i) => i.from ?? i.streamer ?? i.screen), ['시작', '시청자 해킹', '게임', '']);
  assert.equal(b.items[1].delay, 1300);
});

test('방송 보며 고치기: 방송 머리줄이 아니면 열지 않아요', () => {
  assert.equal(readLiveSource('[카톡]\n@나: 안녕'), null);
});

test('방송 보며 고치기: 색은 토큰에서만', () => {
  for (const f of ['../js/editor/write/live-visual.js', '../css/live-visual.css']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b|\brgba?\(/, f);
    const tokens = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');
    for (const [, name] of src.matchAll(/var\((--color-[a-z0-9-]+)/g)) assert.match(tokens, new RegExp(`${name}:`), name);
  }
});
