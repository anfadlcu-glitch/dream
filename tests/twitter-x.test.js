import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory } from '../js/editor/parser.js';
import { readTwitterXSource } from '../js/editor/write/x-visual.js';
import { writeTwitterXSource, removeTweet, formatXCount, xTextParts, normalizeTwitterX } from '../js/engine/twitter-x.js';
import { TOOL_GROUPS as groups } from '../js/editor/write/groups.js';

const RAW = [
  '[X: 추천]',
  '  시작: 단일 2',
  '  테마: 딤',
  '  [트윗 · 빨강 · 파랑인증 · 마음누름] 한여름 | @hanyeoreum_live | 12분',
  '  날짜: 오후 11:24 · 2026년 12월 16일',
  '  본문: 오늘 방송 10분 늦어요.',
  '  > 편의점 들렀다가 #늦방',
  '  숫자: 답글 482 · 리포스트 3420 · 마음 18900 · 조회 14.2만',
  '  인용: 2',
  '  [멘션 · 분홍 · 이어짐 · 마음 842 · 리포스트 45] 새벽고양이 | @dawn_cat | 10분 | 매니저님 괜찮으신가요?!',
  '  [멘션 · 빨강 · 파랑인증] 한여름 | @hanyeoreum_live | 9분 | @dawn_cat 무릎만 | 살짝',
  '  [트윗 · 회색 · 골드인증] 매니저 서윤 | @seoyun_mgr | 1시간',
  '  본문: 공지 확인 부탁드려요 #공지',
].join('\n');

const blockOf = (src) => {
  const p = parseStory(src);
  return { p, b: JSON.parse(JSON.stringify(p.story)).scenes ? Object.values(p.story.scenes).flatMap((s) => s.blocks ?? []).find((x) => x.type === 'twitter_x') : null };
};

test('X 타임라인: 원고를 읽으면 twitter_x 블록이 생겨요', () => {
  const { p, b } = blockOf(`# 1화\n${RAW}\n끝.\n`);
  assert.deepEqual(p.issues, []);
  assert.ok(b);
  assert.equal(b.startMode, 'single');
  assert.equal(b.singleTweetId, 2);
  assert.equal(b.theme, 'dim');
  assert.equal(b.tweets.length, 2);
  const [a, c] = b.tweets;
  assert.equal(a.text, '오늘 방송 10분 늦어요.\n편의점 들렀다가 #늦방');
  assert.equal(a.color, 'red');
  assert.equal(a.verified, 'blue');
  assert.equal(a.liked, true);
  assert.equal(a.likes, 18900);
  assert.equal(a.views, '14.2만');
  assert.equal(a.quotedId, 2);
  assert.equal(a.mentions[0].hasThreadNext, true);
  assert.equal(a.mentions[0].likes, 842);
  assert.equal(a.mentions[1].text, '@dawn_cat 무릎만 | 살짝');
  assert.equal(c.verified, 'gold');
});

test('X 타임라인: 원고 → 모양 → 원고가 그대로예요', () => {
  const a = readTwitterXSource(RAW);
  const back = writeTwitterXSource(a.block, a.indent, a.head);
  assert.deepEqual(readTwitterXSource(back).block, a.block);
  assert.equal(readTwitterXSource('[여권 도장]'), null);
  assert.equal(readTwitterXSource('[트위터]').block.feedTitle, '추천');
});

test('X 타임라인: 트윗을 지우면 그 트윗을 인용하던 글은 인용 없음', () => {
  const { block } = readTwitterXSource(RAW);
  assert.equal(removeTweet(block, 2), true);
  assert.equal(block.tweets[0].quotedId, null);
  assert.equal(block.singleTweetId, 1);
  assert.equal(removeTweet(block, 1), false); // 하나는 남아요
});

test('X 타임라인: 없는 트윗 번호는 경고하고 고쳐요', () => {
  const { p, b } = blockOf('# 1화\n[X]\n  시작: 단일 5\n  [트윗 · 파랑] 가 | @a | 1분\n  인용: 9\n  테마: 보라\n');
  const msgs = p.issues.map((i) => i.message).join(' ');
  assert.match(msgs, /인용: 9/);
  assert.match(msgs, /단일 5/);
  assert.match(msgs, /테마는/);
  assert.equal(b.tweets[0].quotedId, null);
  assert.equal(b.singleTweetId, 1);
});

test('X 타임라인: 숫자 줄이기와 @·# 파란 글씨', () => {
  assert.equal(formatXCount(18900), '1.9만');
  assert.equal(formatXCount(3420), '3.4천');
  assert.equal(formatXCount(842), '842');
  assert.deepEqual(xTextParts('hi @dawn_cat #늦방!').map((x) => x.accent), [false, true, false, true, false]);
});

test('X 타임라인: 이상한 값은 정리돼요 (색·인증·인용 자기 자신)', () => {
  const b = normalizeTwitterX({ type: 'twitter_x', theme: 'neon', tweets: [{ id: 1, color: '#ff0000', verified: 'x', quotedId: 1, mentions: [{ color: 'red' }] }] });
  assert.equal(b.theme, 'light');
  assert.equal(b.tweets[0].color, 'blue');
  assert.equal(b.tweets[0].verified, 'none');
  assert.equal(b.tweets[0].quotedId, null);
  assert.equal(b.tweets[0].mentions[0].color, 'red');
});

test('X 타임라인: 추가 도구 양식이 오류 없이 읽혀요', () => {
  const item = groups.flatMap((g) => g.items).find((i) => i.id === 'xTimeline');
  assert.ok(item);
  for (const f of item.forms) assert.deepEqual(parseStory(`# 1화\n${f.lines.join('\n')}\n`).issues, [], f.label);
});

test('X 타임라인: 새 JS에 색 값을 직접 쓰지 않고, CSS 변수는 tokens.css에 있어요', () => {
  for (const f of ['js/engine/twitter-x.js', 'js/reader/blocks/twitter-x.js', 'js/editor/write/x-visual.js']) {
    assert.doesNotMatch(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), /#[0-9a-fA-F]{3,8}\b|\brgba?\(/, f);
  }
  const tokens = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');
  for (const f of ['css/twitter-x.css', 'css/x-visual.css']) {
    const css = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    for (const [, name] of css.matchAll(/var\((--color-[\w-]+)/g)) assert.ok(tokens.includes(`${name}:`), `${f}: ${name}`);
  }
});
