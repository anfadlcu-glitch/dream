import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory, CURRENT_SCHEMA_VERSION, SCREEN_LIMITS } from '../js/engine/story.js';
import { isPausing, blockOptions } from '../js/engine/player.js';
import { SCREEN_TEMPLATES } from '../js/editor/write/screen-templates.js';
import { insertScreenTemplate } from '../js/editor/write/doc.js';

const first = (src) => {
  const r = parseStory(`# 1\n${src}`);
  return { r, block: Object.values(r.story.scenes)[0].blocks[0], blocks: Object.values(r.story.scenes)[0].blocks };
};

test('스키마 10버전 이상', () => assert.ok(CURRENT_SCHEMA_VERSION >= 10));

test('추가 도구 예시는 모두 경고 없이 화면 블록이 된다', () => {
  const types = { anon: 'board', school: 'board', communityTalk: 'board', fanLounge: 'board', postit: 'postit', market: 'market', dm: 'dm', story: 'story', delivery: 'delivery', lock: 'input', silence: 'choice', call: 'call', evidence: 'item', deduce: 'item', timer: 'choice', glitch: 'narration', redact: 'redact', tune: 'tune', walkie: 'tune', flashlight: 'flashlight', jigsaw: 'jigsaw', breath: 'breath' };
  for (const t of SCREEN_TEMPLATES) {
    const { r, block } = first(t.text.join('\n'));
    assert.deepEqual(r.issues, [], t.label);
    assert.equal(block.type, types[t.id], t.label);
    assert.deepEqual(prepareStory(r.story).errors, [], t.label);
  }
});

test('게시판: [새로고침]으로 댓글 묶음이 나뉘고, 자동 시간은 범위 안으로', () => {
  const { block } = first('[익명게시판: 대숲]\n  제목: 안녕\n  익명1: 하나\n  ㄴ글쓴이: 둘\n  [새로고침]\n  나: 셋\n  [새로고침: 자동 99초]\n  익명2: (삭제된 댓글입니다)\n본문으로');
  assert.equal(block.style, 'anon');
  assert.equal(block.pages.length, 3);
  assert.deepEqual(block.pages[0].comments[1], { name: '글쓴이', text: '둘', reply: true, op: true });
  assert.equal(block.pages[1].comments[0].me, true);
  assert.equal(block.pages[2].comments[0].deleted, true);
  const { story } = prepareStory(first('[학교게시판: 게시판]\n  익명1: a\n  [새로고침: 자동 99초]\n  익명2: b').r.story);
  assert.equal(Object.values(story.scenes)[0].blocks[0].pages[1].auto, SCREEN_LIMITS.autoMs[1]);
});

test('들여쓰지 않은 줄이 나오면 화면이 끝나고 보통 글로 돌아온다', () => {
  const { blocks } = first('[포스트잇: 판]\n  분홍: 메모\n\n그냥 지문');
  assert.equal(blocks[0].type, 'postit');
  assert.equal(blocks[0].notes[0].color, 'pink');
  assert.equal(blocks[1].type, 'narration');
});

test('스토리 투표는 선택지처럼 멈추고, [선택했다면: 보기]로 이어진다', () => {
  const { r, blocks } = first('[스토리: eunwoo.s]\n  글: 안녕\n  투표: 갈래? | 간다 | 안 간다\n[선택했다면: 간다] 좋아');
  assert.deepEqual(r.issues, []);
  const story = blocks[0];
  assert.equal(story.poll.options.length, 2);
  assert.equal(isPausing(story), true);
  assert.equal(blockOptions(story).length, 2);
  assert.ok(blocks[1].if, '선택했다면 줄에 조건이 붙음');
  const plain = first('[스토리: a]\n  글: 투표 없음').block;
  assert.equal(isPausing(plain), false);
});

test('정해진 값만 남긴다 (모르는 배경·색·상태·필드는 버림)', () => {
  const raw = {
    meta: { id: 'x', title: 't', schemaVersion: 10 }, start: 's', characters: {}, variables: {}, endings: {},
    scenes: { s: { title: 's', blocks: [
      { type: 'story', account: 'a', slides: [{ backdrop: 'url(evil)', style: 'color:red', text: 'hi' }] },
      { type: 'postit', notes: [{ color: '#f00', text: 'x', css: 'a' }] },
      { type: 'market', item: { name: 'n', status: 'stolen' }, messages: [] },
      { type: 'delivery', items: [{ name: 'n', qty: 500, price: -3 }], step: 99 },
      { type: 'board', style: 'evil', pages: [{ comments: [{ name: 'a', text: 'b', html: '<b>' }] }] },
    ] } },
  };
  const { story } = prepareStory(raw);
  const [st, pi, mk, dv, bd] = story.scenes.s.blocks;
  assert.deepEqual(st.slides[0], { backdrop: 'night', text: 'hi' });
  assert.deepEqual(pi.notes[0], { color: 'yellow', text: 'x' });
  assert.equal(mk.item.status, 'selling');
  assert.deepEqual(dv.items[0], { name: 'n', qty: 99, price: 0 });
  assert.equal(dv.step, 3);
  assert.equal(bd.style, 'anon');
  assert.deepEqual(bd.pages[0].comments[0], { name: 'a', text: 'b' });
});

test('추가 도구: 빈 줄이면 그 자리에, 글이 있으면 다음 줄에 빈 줄을 두고 넣는다', () => {
  const lines = ['[포스트잇: 판]', '  노랑: 메모'];
  const a = insertScreenTemplate('', 0, lines);
  assert.equal(a.text, '[포스트잇: 판]\n  노랑: 메모\n');
  const b = insertScreenTemplate('첫 줄\n끝 줄', 2, lines);
  assert.equal(b.text, '첫 줄\n\n[포스트잇: 판]\n  노랑: 메모\n\n끝 줄');
  const { blocks } = first(b.text);
  assert.deepEqual(blocks.map((x) => x.type).slice(0, 3), ['narration', 'postit', 'narration']);
});

test('포스트잇: 색 이름은 제목이 아니고, 들여쓰지 않아도 빈 줄까지 메모', () => {
  const { block } = first('[포스트잇: 분홍]\n수행평가 금요일까지\n노랑: 우산 두고 간 사람?\n하늘\n여러 줄\n메모');
  assert.equal(block.name, '');
  assert.deepEqual(block.notes, [
    { color: 'pink', text: '수행평가 금요일까지' },
    { color: 'yellow', text: '우산 두고 간 사람?' },
    { color: 'sky', text: '여러 줄\n메모' },
  ]);
});

test('안내문·벽보·공지: 머리말·제목·낡은 모양·줄 목록, 정해진 값만', () => {
  const { r, blocks } = first('[안내문: 자정 이후 수칙]\n1. 창문을 열지 마십시오.\n2. *절대* 대답하지 마십시오.\n\n그는 읽었다.\n[공지: 낡은, 심야 본관]\n  1. 소리가 들려도');
  assert.deepEqual(r.issues, []);
  assert.deepEqual(blocks[0], { type: 'poster', label: '안내문', style: 'clean', title: '자정 이후 수칙', lines: ['1. 창문을 열지 마십시오.', '2. *절대* 대답하지 마십시오.'] });
  assert.equal(blocks[1].type, 'narration');
  assert.equal(blocks[2].style, 'old');
  assert.equal(blocks[2].label, '공지');
  const raw = { meta: { id: 'x', title: 't' }, schemaVersion: 12, start: 's', characters: {}, variables: {}, endings: {},
    scenes: { s: { title: 's', blocks: [{ type: 'poster', label: '<b>', style: 'evil', title: 't', lines: ['a', 3, { x: 1 }] }] } } };
  const p = prepareStory(raw).story.scenes.s.blocks[0];
  assert.deepEqual(p, { type: 'poster', label: '안내문', style: 'clean', title: 't', lines: ['a'] });
});

test('실시간 게시판: 댓글 등록과 새로고침, 번호로 대댓글 연결', () => {
  const { r } = first(`[커뮤게시판: 자유토크]
  제목: 소문
  말머리: 목격담
  밤샘 #1: 봤어
  [새로고침]
  ㄴ [1] 새벽: 확실함?
  [댓글 등록 후: 2초]
  ㄴ [내댓글] 글쓴이: 사진 확인 중`);
  assert.deepEqual(r.issues, []);
  const { story, errors } = prepareStory(r.story);
  assert.deepEqual(errors, []);
  const [b] = story.scenes[story.start].blocks;
  assert.equal(b.style, 'talk');
  assert.equal(b.compose, true);
  assert.equal(b.category, '목격담');
  assert.deepEqual(b.pages.map((p) => p.comments.map((c) => [c.name, c.id, c.parent])), [
    [['밤샘', '1', undefined]], [['새벽', undefined, '1']], [['글쓴이', undefined, 'reader']],
  ]);
  assert.equal(b.pages[2].afterPost, true);
  assert.equal(b.pages[2].auto, 2000);
  assert.equal(first('[팬게시판: 대기실]\n  제목: 소문').block.style, 'fan');
  assert.equal(isPausing(b), false);
});

test('게시판: 등록 전에 내댓글을 대상으로 쓰거나 없는 번호를 연결하면 알려 준다', () => {
  const { r } = first(`[익명게시판: 자유토크]
  제목: 소문
  ㄴ [내댓글] 작성자: a
  ㄴ [missing] 작성자: b
  익명 #1: 첫 댓글
  익명 #1: 중복`);
  assert.equal(r.issues.length, 3);
  assert.match(r.issues[0].message, /대댓글 대상/);
  assert.match(r.issues[2].message, /두 번/);
});

test('익명게시판 모양: 더쿠·인스티즈·에타 (머리 줄 | 또는 들여쓴 모양: 줄), 다른 게시판엔 안 붙음', () => {
  const look = (src) => first(src).block;
  assert.equal(look('[익명게시판: 스퀘어 | 더쿠]\n  제목: a').look, 'qoo');
  assert.equal(look('[익명게시판: 스퀘어 | 더쿠]\n  제목: a').name, '스퀘어');
  assert.equal(look('[익명게시판: 이슈 | 모양: 인스티즈]\n  제목: a').look, 'instiz');
  assert.equal(look('[익명게시판: 자유게시판]\n  모양: 에타\n  제목: a').look, 'everytime');
  assert.equal(look('[익명게시판: 자유게시판 | 에타]\n  말머리: 잡담').category, '잡담');
  assert.equal(look('[익명게시판: 3학년 | 기본]\n  제목: a').look, undefined);
  const { r } = first('[익명게시판: 3학년 | 모양: 없는곳]\n  제목: a');
  assert.ok(r.issues.some((i) => /게시판 모양/.test(i.message ?? i.text ?? String(i))));
  // 저장된 작품에서도: 익명게시판이 아니거나 모르는 모양이면 지워요
  const story = (b) => prepareStory({ ...first('[익명게시판: a]\n  제목: a').r.story, scenes: { s1: { title: '1', blocks: [b] } }, start: 's1' }).story.scenes.s1.blocks[0];
  assert.equal(story({ type: 'board', style: 'anon', look: 'qoo', pages: [{ comments: [] }] }).look, 'qoo');
  assert.equal(story({ type: 'board', style: 'school', look: 'qoo', pages: [{ comments: [] }] }).look, undefined);
  assert.equal(story({ type: 'board', style: 'anon', look: 'evil', pages: [{ comments: [] }] }).look, undefined);
});
