import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { decodePaperStyles, encodePaperStyles, setPaperStyle, hasPaperStyle, PAPER_STYLE_GROUPS, normalizePaperboard, normalizePaper, readPaperMeta, writePaperMeta, readPaperText, writePaperText, paperTextParts, paperClip } from '../js/engine/paperboard.js';
import { readPaperboardSource, writePaperboardSource } from '../js/editor/write/paperboard-visual.js';
import { TOOL_GROUPS } from '../js/editor/write/groups.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const BLOCK = [
  '[3D 종이: 자유 종이 스튜디오 | 코르크]',
  '  [종이 · 바랜 · 테이프 · 위치 28,18 · 크기 300×155 · 기울기 -0.5 · 접기 0,0,0,20 · 층 1]',
  '  제목(명조 · 16): 야간 자율학습 안내',
  '  본문: 밤 10시 이후에는 4층 복도에 가지 마세요.',
  '  > 불이 꺼지면 [[검열: 절대]] 뒤를 돌아보지 마세요.',
  '  [종이 · 노랑 · 빨간 압정 · 위치 118,58 · 크기 175×130 · 기울기 -2 · 접기 0,14,0,16 · 층 2 · 떨어짐 · 팔랑임]',
  '  본문(손글씨 · 16 · 기울임 · 가운데): 가리고 있는 포스트잇!',
].join('\n');
const parse = (block) => {
  const r = parseStory(`# 시작\n${block}\n\n끝.\n`);
  const scene = Object.values(r.story.scenes)[0];
  return { r, block: scene.blocks[0] };
};

test('3D 종이: 원고 글 → 종이 보드 블록', () => {
  const { r, block } = parse(BLOCK);
  assert.deepEqual(r.issues, []);
  assert.equal(block.type, 'paperboard');
  assert.equal(block.name, '자유 종이 스튜디오');
  assert.equal(block.boardBg, 'cork');
  assert.equal(block.papers.length, 2);
  const [a, b] = block.papers;
  assert.deepEqual([a.color, a.pin, a.x, a.y, a.widthPx, a.minHeight, a.tilt, a.z], ['aged', 'tape', 28, 18, 300, 155, -0.5, 1]);
  assert.deepEqual(a.fold, { tl: 0, tr: 0, bl: 0, br: 20 });
  assert.equal(a.title, '야간 자율학습 안내');
  assert.equal(a.titleFont, 'serif');
  assert.equal(a.body, '밤 10시 이후에는 4층 복도에 가지 마세요.\n불이 꺼지면 [[검열: 절대]] 뒤를 돌아보지 마세요.');
  assert.deepEqual([b.color, b.pin, b.dropOnTap, b.flutter, b.title], ['yellow', 'pin-red', true, true, '']);
  assert.deepEqual([b.bodyFont, b.bodySize, b.bodyItalic, b.bodyAlign], ['hand', 16, true, 'center']);
  const { story, errors } = prepareStory(r.story);
  assert.deepEqual(errors, []);
  assert.deepEqual(Object.values(story.scenes)[0].blocks[0].papers, block.papers);
});

test('3D 종이: 모르는 말·범위 밖 값은 경고하고 정해진 값으로', () => {
  const { r, block } = parse('[3D 종이: 보드 | 무지개]\n  [종이 · 금색 · 크기 999×5 · 기울기 40]\n  본문(궁서 · 40): 가');
  const texts = r.issues.map((i) => i.message).join('\n');
  assert.match(texts, /보드는/);
  assert.match(texts, /모르는 말: 금색/);
  assert.match(texts, /궁서/);
  assert.match(texts, /11~24/);
  const p = prepareStory(r.story).story;
  const paper = Object.values(p.scenes)[0].blocks[0].papers[0];
  assert.deepEqual([paper.widthPx, paper.minHeight, paper.tilt, paper.bodySize, paper.color], [360, 100, 10, 24, 'white']);
  assert.equal(block.boardBg, 'cork');
});

test('3D 종이: 엔진은 정해진 값만 남긴다 (CSS·HTML을 넣을 수 없음)', () => {
  const b = normalizePaperboard({
    type: 'paperboard', name: 'x'.repeat(200), boardBg: 'url(evil)', papers: [
      { color: 'red; background:url(x)', pin: '<img>', titleFont: 'Comic Sans', bodyAlign: 'justify', x: 'NaN', fold: { tl: 999, br: -5 }, title: '줄\n바꿈', body: 7, onclick: 'alert(1)', style: 'color:red' },
      ...Array.from({ length: 20 }, () => ({})),
    ],
  });
  assert.equal(b.name.length, 60);
  assert.equal(b.boardBg, 'cork');
  assert.equal(b.papers.length, 12);
  const p = b.papers[0];
  assert.deepEqual([p.color, p.pin, p.titleFont, p.bodyAlign], ['white', 'tape', 'gothic', 'left']);
  assert.deepEqual(p.fold, { tl: 46, tr: 0, bl: 0, br: 0 });
  assert.equal(p.title, '줄 바꿈');
  assert.equal(p.body, '7');
  assert.equal('onclick' in p, false);
  assert.equal('style' in p, false);
  assert.ok(Number.isFinite(p.x));
});

test('3D 종이: 종이 줄·글 줄을 쓰고 다시 읽으면 같다', () => {
  const p = normalizePaper({ color: 'pink', pin: 'pin-silver', x: 12, y: -4, widthPx: 220, minHeight: 140, tilt: 3.5, fold: { tl: 4, tr: 0, bl: 9, br: 0 }, z: 7, flutter: true, dropOnTap: true,
    title: '제목', titleFont: 'round', titleSize: 20, titleItalic: true, titleAlign: 'right', body: '첫 줄\n둘째 줄', bodyFont: 'serif', bodySize: 12 });
  const meta = writePaperMeta(p);
  assert.equal(meta, '[종이 · 분홍 · 은 압정 · 위치 12,-4 · 크기 220×140 · 기울기 3.5 · 접기 4,0,9,0 · 층 7 · 팔랑임 · 떨어짐]');
  const back = readPaperMeta(meta).paper;
  for (const k of ['color', 'pin', 'x', 'y', 'widthPx', 'minHeight', 'tilt', 'fold', 'z', 'flutter', 'dropOnTap']) assert.deepEqual(back[k], p[k], k);
  assert.deepEqual(writePaperText(p, 'title'), ['제목(둥근 · 20 · 기울임 · 오른쪽): 제목']);
  assert.deepEqual(writePaperText(p, 'body', '  '), ['  본문(명조 · 12): 첫 줄', '  > 둘째 줄']);
  assert.deepEqual(readPaperText('본문(명조 · 12): 첫 줄'), { field: 'body', font: 'serif', size: 12, italic: false, text: '첫 줄', bad: [] });
});

test('3D 종이 보며 고치기: 안 고치면 원고 그대로, 고치면 같은 문법으로', () => {
  const m = readPaperboardSource(BLOCK);
  assert.ok(m);
  assert.equal(writePaperboardSource(m), BLOCK);
  m.sheets[1].paper.x = 40;
  m.sheets[1].paper.body = '바뀐 글\n둘째';
  m.head.bg = 'chalk';
  const out = writePaperboardSource(m);
  const lines = out.split('\n');
  assert.equal(lines[0], '[3D 종이: 자유 종이 스튜디오 | 칠판]');
  assert.deepEqual(lines.slice(1, 5), BLOCK.split('\n').slice(1, 5), '안 고친 종이는 원래 줄 그대로');
  assert.match(lines[5], /^ {2}\[종이 · 노랑 · 빨간 압정 · 위치 40,58 /);
  const { r, block } = parse(out);
  assert.deepEqual(r.issues, []);
  assert.equal(block.boardBg, 'chalk');
  assert.equal(block.papers[1].body, '바뀐 글\n둘째');
  assert.equal(readPaperboardSource('[DM: 누구]'), null);
});

test('3D 종이: 종이 글 속 숨김은 기존 [스포]·[[검열]] 이름 그대로', () => {
  assert.deepEqual(paperTextParts('가 [[스포: 나]] 다 [[검열: 라]]'), [{ text: '가 ' }, { text: '나', hide: 'tap' }, { text: ' 다 ' }, { text: '라', hide: 'rub' }]);
  assert.deepEqual(paperTextParts('그냥 글'), [{ text: '그냥 글' }]);
  assert.match(paperClip({ tl: 1, tr: 2, bl: 3, br: 4 }), /^polygon\(1px 0, calc\(100% - 2px\) 0/);
});

test('3D 종이: 추가 도구 예시가 오류 없이 들어가고, 안내문·포스트잇 자리를 대신한다', () => {
  const paper = TOOL_GROUPS.find((g) => g.id === 'paper').items;
  const item = paper.find((i) => i.id === 'paperboard');
  assert.ok(item);
  assert.equal(paper.some((i) => i.id === 'poster' || i.id === 'postit'), false);
  for (const form of item.forms) {
    const r = parseStory(`# 시작\n${form.lines.join('\n')}\n\n끝.\n`);
    assert.deepEqual(r.issues, [], form.label);
    assert.deepEqual(prepareStory(r.story).errors, [], form.label);
  }
});

test('예전 [안내문]·[포스트잇] 원고도 그대로 읽힌다', () => {
  const r = parseStory('# 시작\n[안내문: 수칙]\n1. 가\n\n[포스트잇: 게시판]\n  노랑: 메모\n\n끝.\n');
  assert.deepEqual(r.issues, []);
  assert.deepEqual(Object.values(r.story.scenes)[0].blocks.map((b) => b.type).slice(0, 2), ['poster', 'postit']);
});

test('3D 종이 코드: 색 값은 tokens.css에만, 쓰는 변수는 모두 있다', () => {
  const tokens = read('css/tokens.css');
  for (const file of ['js/engine/paperboard.js', 'js/reader/blocks/paperboard.js', 'js/editor/write/paperboard-visual.js']) {
    assert.equal(/#[0-9a-fA-F]{3,8}\b|\brgba?\(/.test(read(file)), false, file);
  }
  for (const file of ['css/paperboard.css', 'css/paperboard-visual.css']) {
    for (const [, name] of read(file).matchAll(/var\((--color-[\w-]+)/g)) assert.ok(tokens.includes(`${name}:`), `${file}: ${name}`);
  }
  // 금지: 아래 고정 검은 툴바, 흰 input 칸, 종이 본체(clip-path) 안 선택 테두리
  const visual = read('css/paperboard-visual.css');
  assert.equal(/position:\s*fixed/.test(visual), false);
  assert.equal(/\.pbd-paper[^{]*\{[^}]*outline/.test(visual), false);
  assert.match(visual, /\.pbd-pw\.is-sel \{ outline: 2\.5px solid var\(--color-pbv-select\); outline-offset: 4px;/);
  assert.equal(/el\('input', \{ type: 'text'/.test(read('js/editor/write/paperboard-visual.js')), false);
});

test('3D 종이 글꾸미기: 드래그한 구간에 떨림·타자 같은 등장 연출과 글 모양을 켜고 끈다', () => {
  const groups = PAPER_STYLE_GROUPS.map((g) => g.label);
  assert.deepEqual(groups, ['등장', '모양', '크기', '글자색', '형광펜']);
  const { text, spans } = decodePaperStyles('밤 {{글꾸: 떨림, 빨강}}10시{{/글꾸}} 이후');
  assert.equal(text, '밤 10시 이후');
  assert.deepEqual(spans, [{ start: 2, end: 5, format: { anim: 'tremble', tone: 'red' } }]);
  let next = setPaperStyle(text, spans, 0, 5, 'anim', 'typewriter');
  assert.equal(encodePaperStyles(text, next), '{{글꾸: 타자}}밤 {{/글꾸}}{{글꾸: 타자, 빨강}}10시{{/글꾸}} 이후');
  assert.equal(hasPaperStyle(next, 0, 5, 'anim', 'typewriter'), true);
  next = setPaperStyle(text, next, 0, 5, 'anim', null);
  assert.equal(encodePaperStyles(text, next), '밤 {{글꾸: 빨강}}10시{{/글꾸}} 이후');
  assert.equal(encodePaperStyles(text, setPaperStyle(text, next, 0, 8, null, null)), '밤 10시 이후');
  // 여러 줄에 걸치면 줄마다 따로 감싸요 (원고 한 줄 문법)
  const two = '가나\n다라';
  assert.equal(encodePaperStyles(two, setPaperStyle(two, [], 1, 4, 'bold', true)), '가{{글꾸: 굵게}}나{{/글꾸}}\n{{글꾸: 굵게}}다{{/글꾸}}라');
  // 모르는 이름은 꾸미지 않고 글자 그대로
  assert.equal(decodePaperStyles('{{글꾸: 반짝반짝}}가{{/글꾸}}').text, '{{글꾸: 반짝반짝}}가{{/글꾸}}');
});

test('3D 종이 글꾸미기: 원고에 쓰면 그대로 읽히고, 모르는 이름은 경고', () => {
  const { r, block } = parse('[3D 종이: 보드]\n  [종이 · 노랑]\n  본문: {{글꾸: 타자 소리, 노란 형광펜}}쾅{{/글꾸}} 문이 닫혔다\n  > {{글꾸: 반짝}}x{{/글꾸}}');
  assert.equal(block.papers[0].body, '{{글꾸: 타자 소리, 노란 형광펜}}쾅{{/글꾸}} 문이 닫혔다\n{{글꾸: 반짝}}x{{/글꾸}}');
  assert.match(r.issues.map((i) => i.message).join('\n'), /모르는 이름: 반짝/);
  const story = prepareStory(r.story).story;
  assert.equal(Object.values(story.scenes)[0].blocks[0].papers[0].body, block.papers[0].body);
  const m = readPaperboardSource('[3D 종이: 보드]\n  [종이 · 노랑 · 위치 24,24 · 크기 200×130 · 층 1]\n  본문: {{글꾸: 떨림}}가{{/글꾸}}나');
  assert.equal(m.sheets[0].paper.body, '{{글꾸: 떨림}}가{{/글꾸}}나');
});
