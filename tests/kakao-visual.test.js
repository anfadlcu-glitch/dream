import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory } from '../js/editor/parser.js';
import { readKakaoSource, writeKakaoSource } from '../js/editor/write/kakao-visual.js';

const parse = (src) => parseStory(`# 1\n${src}`);
const blocks = (src) => JSON.stringify(Object.values(parse(src).story.scenes)[0].blocks);

test('카톡 보며 고치기: 글 → 화면 → 글이 그대로(또는 같은 뜻으로) 돌아와요', () => {
  const simple = '[카톡: 켄마, 초록]\n[날짜: 2026년 12월 15일]\n@켄마: 방금 껐어.\n[빠름] [망설임] @나: 수고했어(3초 뒤 읽음)';
  assert.equal(writeKakaoSource(readKakaoSource(simple)), simple);
  assert.equal(writeKakaoSource(readKakaoSource('@은우: 자?\n@나: 아니')), '@은우: 자?\n@나: 아니');
  const messy = '[카톡: 켄마]\n[느림]\n[망설임]\n@켄마: 시끄러\n[동시 발송] @켄마: 진짜로\n[다음 날] [보낸 시각: 09:10] @나: 잘 잤어?\n[마지막 읽음]';
  const out = writeKakaoSource(readKakaoSource(messy));
  assert.equal(blocks(out), blocks(messy), '뜻이 같아요');
  assert.deepEqual(parse(out).issues.map((i) => i.message), parse(messy).issues.map((i) => i.message));
  assert.match(out, /^\[마지막 읽음\]$/m, '모르는 줄은 원문 그대로');
});

test('카톡 보며 고치기: 고친 값이 문법대로 글이 되고 엔진이 그대로 읽어요', () => {
  const m = readKakaoSource('[카톡: 옛 방]\n@켄마: 안녕');
  m.head.room = '새 방'; m.head.look = { ...m.head.look, theme: 'yellow' }; m.head.dirty = true;
  m.rows.push({ kind: 'b', who: '나', text: '반가워', unread: '', speed: 'slow', typing: true, together: false, extra: [] });
  m.rows.push({ kind: 'b', who: '켄마', text: '   ', unread: '', speed: '', typing: false, together: false, extra: [] });
  m.rows.push({ kind: 'date', label: '다음 날' });
  m.rows.push({ kind: 'b', who: '이름:@해킹', text: '줄\n바꿈', unread: '', speed: 'fast', typing: false, together: false, extra: [] });
  const out = writeKakaoSource(m);
  assert.match(out, /^\[카톡: 새 방/);
  assert.match(out, /^\[느림\] \[망설임\] @나: 반가워$/m);
  assert.match(out, /^\[다음 날\]$/m);
  assert.match(out, /^\[빠름\] @이름해킹: 줄 바꿈$/m);
  assert.equal(out.split('\n').filter((l) => l.startsWith('@켄마')).length, 1, '빈 말풍선은 넣지 않아요');
  const p = parse(out);
  assert.equal(p.issues.filter((i) => i.level === 'error').length, 0);
  const b = Object.values(p.story.scenes)[0].blocks.find((x) => x.type === 'messenger');
  assert.equal(b.room, '새 방');
});

test('카톡 보며 고치기: 말풍선이 없으면 열지 않아요, 색은 토큰에서만', () => {
  assert.equal(readKakaoSource('[방송: a | b]'), null);
  const tokens = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');
  for (const f of ['../js/editor/write/kakao-visual.js', '../css/kakao-visual.css']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b|\brgba?\(/, f);
    for (const [, name] of src.matchAll(/var\((--color-[a-z0-9-]+)/g)) assert.match(tokens, new RegExp(`${name}:`), name);
  }
});
