import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory } from '../js/editor/parser.js';
import { readBoardSource, writeBoardSource } from '../js/editor/write/board-visual.js';
import { SCREEN_TEMPLATES } from '../js/editor/write/screen-templates.js';

const boardBlock = (src) => Object.values(parseStory(`# 1\n${src}`).story.scenes)[0].blocks.find((b) => b.type === 'board');

test('게시판 보며 고치기: 글 → 화면 → 글이 그대로 돌아와요', () => {
  for (const id of ['anon', 'school']) {
    const tpl = SCREEN_TEMPLATES.find((t) => t.id === id).text.join('\n');
    assert.equal(writeBoardSource(readBoardSource(tpl)), tpl, id);
  }
  const raw = [
    '[익명게시판: 스퀘어 | 더쿠]', '  말머리: 잡담', '  제목: 제목', '  본문: 한 줄', '  본문: 두 줄', '  공감: 3',
    '  [댓글 쓰기]', '  익명1 #a: 첫 댓글', '  ㄴ[a] 글쓴이: 답글', '  익명2: (삭제된 댓글입니다)', '  아무 말',
    '  [새로고침: 자동 2.5초]', '  나: 내 댓글', '  [댓글 등록 후: 2초]', '  익명3: 등록 뒤',
  ].join('\n');
  assert.equal(writeBoardSource(readBoardSource(raw)), raw);
});

test('게시판 보며 고치기: 고친 값이 문법대로 글이 되고 엔진이 그대로 읽어요', () => {
  const m = readBoardSource('[익명게시판: 대나무숲]\n  제목: 옛 제목\n  본문: 옛 본문\n  익명1: 댓글');
  m.post.find((r) => r.key === '제목').value = '새 제목';
  m.post.push({ kind: 'post', key: '조회', value: '1,204' });
  m.pages[0].rows.splice(1, 0, { kind: 'c', reply: true, pre: '', name: '글쓴이', tag: '', text: '답글' });
  m.pages[0].rows.push({ kind: 'c', reply: false, pre: '', name: '익명9', tag: '', text: '  ' });
  m.pages.push({ marker: 'refresh', raw: '[새로고침]', auto: 5, rows: [{ kind: 'c', reply: false, pre: '', name: '이름: 해킹', tag: '', text: '줄\n바꿈' }] });
  m.compose = true;
  const out = writeBoardSource(m);
  assert.doesNotMatch(out, /익명9/, '빈 댓글은 넣지 않아요');
  assert.match(out, /^ {2}\[새로고침: 자동 5초\]$/m);
  assert.match(out, /^ {2}이름 해킹: 줄\n {2}> 바꿈$/m, '줄 바꿈은 "> " 줄로 이어 써요');
  const b = boardBlock(out);
  assert.equal(b.title, '새 제목');
  assert.equal(b.views, 1204);
  assert.equal(b.compose, true);
  assert.deepEqual(b.pages[0].comments.map((c) => [c.name, c.reply === true, c.op === true]), [['익명1', false, false], ['글쓴이', true, true]]);
  assert.equal(b.pages[1].auto, 5000);
});

test('게시판 보며 고치기: 게시판 머리줄이 아니면 열지 않아요, 색은 토큰에서만', () => {
  assert.equal(readBoardSource('[방송: a | b]'), null);
  const tokens = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');
  for (const f of ['../js/editor/write/board-visual.js', '../css/board-visual.css']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b|\brgba?\(/, f);
    for (const [, name] of src.matchAll(/var\((--color-[a-z0-9-]+)/g)) assert.match(tokens, new RegExp(`${name}:`), name);
  }
});

test('게시판 보며 고치기: 새로고침 탭만 눌러 보고 댓글을 안 넣으면 [새로고침]을 남기지 않아요', () => {
  const raw = '[익명게시판: 숲]\n  제목: 글\n  익명1: 댓글';
  const m = readBoardSource(raw);
  m.pages.push({ marker: 'refresh', raw: '[새로고침]', auto: null, rows: [], virtual: true });
  assert.equal(writeBoardSource(m), raw);
  m.pages[1].rows.push({ kind: 'c', reply: false, pre: '', name: '익명2', tag: '', text: '새 댓글' });
  assert.match(writeBoardSource(m), /\[새로고침\]\n {2}익명2: 새 댓글$/);
});

test('직장인형 게시판: [날짜 · 좋아요 · 초 · 회색]과 "> 다음 줄"을 엔진이 읽고, 보며 고치기도 그대로 지켜요', async () => {
  const { readBoardCommentMeta } = await import('../js/editor/parser.js');
  const { BOARD_LOOK_WORDS } = await import('../js/engine/story.js');
  assert.equal(BOARD_LOOK_WORDS['블라인드'], 'blind');
  assert.deepEqual(readBoardCommentMeta('01.19 · 좋아요 122 · 2초 뒤 · 회색'), { date: '01.19', likes: 122, delay: 2000, gray: true });
  assert.equal(readBoardCommentMeta('a'), null, '댓글 설정 낱말이 아니면 대괄호는 그대로');
  const raw = [
    '[익명게시판: 자유게시판 | 블라인드]', '  제목: 미리보기입니다', '  [01.19 · ♡122] 고양이회사 · *******: 야옹이 좋아', '  > 털이 보들보들해',
    '  [01.21 · 좋아요 1 · 회색] ㄴ햄스터회사 · u*****: ㅋㅋ', '  [새로고침: 자동 3초]', '  [2초 뒤] 강아지회사 · l****: 강아지도 있어요',
  ].join('\n');
  assert.equal(writeBoardSource(readBoardSource(raw)), raw);
  const b = boardBlock(raw);
  assert.equal(b.look, 'blind');
  assert.deepEqual(b.pages[0].comments.map((c) => [c.name, c.text, c.date, c.likes, c.gray === true, c.reply === true]),
    [['고양이회사 · *******', '야옹이 좋아\n털이 보들보들해', '01.19', 122, false, false], ['햄스터회사 · u*****', 'ㅋㅋ', '01.21', 1, true, true]]);
  assert.equal(b.pages[1].comments[0].delay, 2000);
  const m = readBoardSource(raw);
  const c = m.pages[0].rows[0];
  c.meta.likes = 130; c.meta.delay = 1.5; c.meta.date = '이상한 날짜';
  m.pages[0].rows.push({ kind: 'c', reply: false, pre: '', name: '토끼회사 · l***', tag: '', text: '첫 줄\n\n둘째 줄', meta: { date: '01.20', likes: null, delay: null, gray: true, raw: '', orig: '' } });
  const out = writeBoardSource(m);
  assert.match(out, /^ {2}\[좋아요 130 · 1\.5초 뒤\] 고양이회사 · \*{7}: 야옹이 좋아$/m, '틀린 날짜는 빼요');
  assert.match(out, /^ {2}\[01\.20 · 회색\] 토끼회사 · l\*{3}: 첫 줄\n {2}>\n {2}> 둘째 줄$/m);
  const again = boardBlock(out).pages[0].comments;
  assert.equal(again[0].delay, 1500);
  assert.equal(again[2].text, '첫 줄\n\n둘째 줄');
  const parsed = parseStory(`# 1\n${out}`);
  assert.equal(parsed.issues.filter((i) => i.severity === 'error').length, 0);
  const css = readFileSync(new URL('../css/board-blind.css', import.meta.url), 'utf8');
  const tokens = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b|\brgba?\(/);
  for (const [, name] of css.matchAll(/var\((--color-[a-z0-9-]+)/g)) assert.match(tokens, new RegExp(`${name}:`), name);
});
