// [링크] 단추: 우리 사이트 안 페이지만 걸려요
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sitePageLink } from '../js/engine/story.js';
import { parseStory } from '../js/editor/parser.js';

test('링크 주소는 우리 사이트 안 페이지만', () => {
  assert.equal(sitePageLink('mystery.html?case=043'), 'mystery.html?case=043');
  assert.equal(sitePageLink('./mystery.html'), 'mystery.html');
  for (const bad of ['https://evil.com/a.html', 'javascript:alert(1)', '//evil.com/x.html', '../x.html', 'a/b.html', 'mystery.html?x="<>"', '']) {
    assert.equal(sitePageLink(bad), null, bad);
  }
});

test('[링크: 이름 | 주소]를 단추 블록으로 읽어요', () => {
  const ok = parseStory('# 프롤로그\n그날 밤.\n[링크: 추리하러 가기 | mystery.html?case=043]');
  const blocks = Object.values(ok.story.scenes).flatMap((s) => s.blocks);
  assert.deepEqual(blocks.find((b) => b.type === 'link'), { type: 'link', label: '추리하러 가기', href: 'mystery.html?case=043' });
  const bad = parseStory('# 프롤로그\n[링크: 가기 | https://evil.com]');
  assert.ok(bad.issues.some((m) => JSON.stringify(m).includes('우리 사이트 안')));
});
