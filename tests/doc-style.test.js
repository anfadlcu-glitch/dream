// 글꾸미기 문단: 메모장 파일 · 공문서
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';

const narrations = (r) => Object.values(r.story.scenes).flatMap((s) => s.blocks).filter((b) => b.type === 'narration');

test('[메모장: 이름]·[공문: 기관]은 제목을 달고, 들여쓴 줄을 한 문서로 이어요', () => {
  const r = parseStory('# 서재\n[메모장: 일기.txt] 3월 2일.\n  오늘도 왔다.\n다음 문단.\n[공문: 경찰서] 수신: 강태오\n  제목: 도면 변경\n[글꾸미기: 공문서] 이름 없는 공문');
  assert.deepEqual(r.issues, []);
  const [memo, after, official, plain] = narrations(r);
  assert.deepEqual([memo.text, memo.format, memo.docTitle], ['3월 2일.\n오늘도 왔다.', { layout: 'notepad' }, '일기.txt']);
  assert.equal(after.text, '다음 문단.');
  assert.deepEqual([official.text, official.docTitle], ['수신: 강태오\n제목: 도면 변경', '경찰서']);
  assert.deepEqual([plain.format, plain.docTitle], [{ layout: 'official' }, undefined]);
});

test('제목은 문서 모양 문단에만 남아요', () => {
  const raw = parseStory('# 서재\n[메모장: 일기.txt] 글\n그냥 글').story;
  const blocks = Object.values(raw.scenes)[0].blocks;
  blocks[1].docTitle = '몰래 넣은 제목';
  const { story } = prepareStory(raw);
  const [memo, plain] = Object.values(story.scenes)[0].blocks;
  assert.equal(memo.docTitle, '일기.txt');
  assert.equal(plain.docTitle, undefined);
});

test('본문 공문서의 그림 사진도 발행에 따라가요', async () => {
  const { usedImageIds } = await import('../js/engine/image-assets.js');
  const r = parseStory('# 서재\n[공문: 경찰서]\n  제목: 도면\n  표: 번호 | 내용\n  그림: img-abc123 | 현장\n  발행: 경찰서장');
  assert.deepEqual(r.issues, []);
  assert.ok(usedImageIds(r.story).has('img-abc123'));
  const doc = narrations(r)[0];
  assert.equal(doc.text, '제목: 도면\n표: 번호 | 내용\n그림: img-abc123 | 현장\n발행: 경찰서장');
});
