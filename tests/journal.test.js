import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { newGame, step, choose } from '../js/engine/player.js';
import { rememberJournal } from '../js/engine/journal.js';
import { puzzleCopyLines } from '../js/editor/write/puzzle-copy.js';
import { effectResults } from '../js/editor/write/effect-library.js';
import { journalPace } from '../js/reader/blocks/journal.js';

const TWO_DAYS = `# 첫날
[일지: 연습 노트 | 4월 12일]
서브 연습 10회. 9회 성공.
토스가 하나 더 올라왔다.

그날 밤은 길었다.
-> #둘째 날

# 둘째 날
[일지: 연습 노트 | 4월 13일 | 위]
비가 왔다.
[엔딩: 끝]`;

test('[일지]는 노트 이름·날짜·넘김 방향과 빈 줄 전까지의 내용을 읽는다', () => {
  const p = parseStory(TWO_DAYS);
  assert.deepEqual(p.issues, []);
  const { story, errors } = prepareStory(p.story);
  assert.deepEqual(errors, []);
  const [first, second] = Object.values(story.scenes).map((s) => s.blocks[0]);
  assert.deepEqual(first, { type: 'journal', book: '연습 노트', date: '4월 12일', flip: 'left', text: '서브 연습 10회. 9회 성공.\n토스가 하나 더 올라왔다.' });
  assert.equal(second.flip, 'up');
  assert.equal(story.meta.hasSound, true);
  assert.equal(Object.values(story.scenes)[0].blocks[1].type, 'narration', '빈 줄 뒤는 본문');
});

test('다 쓴 일지는 노트 이름별로 기억돼서, 다음 날 일지에서 지난 장으로 쓰인다', () => {
  const { story } = prepareStory(parseStory(TWO_DAYS).story);
  let game = newGame(story);
  let r = step(story, game);
  assert.equal(r.block.type, 'journal');
  assert.equal(r.game.journals, undefined, '쓰기 전에는 지난 장이 없다');
  game = choose(story, r.game, r.game.index, 0).game;
  assert.deepEqual(game.journals, { '연습 노트': { text: '서브 연습 10회. 9회 성공.\n토스가 하나 더 올라왔다.', date: '4월 12일' } });
  for (let i = 0; i < 5; i++) {
    r = step(story, game);
    game = r.game;
    if (r.block?.type === 'journal') break;
  }
  assert.equal(r.block.date, '4월 13일');
  assert.equal(game.journals['연습 노트'].date, '4월 12일', '오늘 장을 쓰는 동안 지난 장은 어제 것');
  game = choose(story, game, game.index, 0).game;
  assert.equal(game.journals['연습 노트'].text, '비가 왔다.');
});

test('노트는 12권까지만 기억하고, 잘못된 입력을 알려 준다', () => {
  let j = {};
  for (let i = 0; i < 15; i++) j = rememberJournal(j, { book: `노트${i}`, text: 'x' });
  assert.equal(Object.keys(j).length, 12);
  assert.ok(!('노트0' in j) && '노트14' in j);
  assert.equal(parseStory('# 시작\n[일지: 노트]\n\n[엔딩: 끝]').issues[0].line, 2);
  const flip = parseStory('# 시작\n[일지: 노트 | 1일 | 아래]\n글\n\n[엔딩: 끝]');
  assert.equal(flip.issues[0].severity, 'warning');
  assert.equal(flip.story.scenes[flip.story.start].blocks[0].flip, 'left');
  assert.ok(parseStory(`# 시작\n[일지: ${'가'.repeat(41)}]\n글\n[엔딩: 끝]`).issues.length);
});

test('글쓰기 도구의 일지 양식과 직접 쓰기는 경고 없이 읽힌다', () => {
  const item = effectResults('home', '일지').find(({ id }) => id === 'paper:journal');
  assert.ok(item);
  for (const { lines } of item.forms) assert.deepEqual(parseStory(['# 시작', ...lines, '', '[엔딩: 끝]'].join('\n')).issues, []);
  const lines = puzzleCopyLines('paper:journal', { book: '교환일기', text: '오늘은 맑음\n내일은 비', up: true });
  const p = parseStory(['# 시작', ...lines, '', '[엔딩: 끝]'].join('\n'));
  assert.deepEqual(p.issues, []);
  const block = p.story.scenes[p.story.start].blocks[0];
  assert.deepEqual([block.book, block.flip, block.text], ['교환일기', 'up', '오늘은 맑음\n내일은 비']);
  assert.equal(puzzleCopyLines('paper:journal', { book: '노트', text: '# 장면처럼' }), null);
  assert.equal(puzzleCopyLines('paper:journal', { book: '노|트', text: '글' }), null);
});

test('손글씨 속도는 짧은 글은 천천히, 긴 글은 빠르게 (글자당 26~70ms)', () => {
  assert.equal(journalPace(10), 75);
  assert.equal(journalPace(600), 45);
  assert.ok(journalPace(150) > 45 && journalPace(150) < 75);
});

test('낙서: 줄은 지난 장에 보일 다른 글씨 낙서가 되고, 정해진 글씨만 남는다', () => {
  const p = parseStory(`# 하루
[일지: 매니저 노트 | 4월 14일]
블로킹 연습 두 시간.
낙서: 흘림 | 오야오야, 이 주장의 마음을 몰라주다니 슬퍼~
낙서: 빨간펜 | 물 마셔라.
낙서: 리에프 왔다감
낙서: 무지개 | 이건 흘림으로
[엔딩: 끝]`);
  const block = p.story.scenes[Object.keys(p.story.scenes)[0]].blocks[0];
  assert.equal(block.text, '블로킹 연습 두 시간.');
  assert.deepEqual(block.doodles, [
    { hand: 'loose', text: '오야오야, 이 주장의 마음을 몰라주다니 슬퍼~' },
    { hand: 'red', text: '물 마셔라.' },
    { hand: 'loose', text: '리에프 왔다감' },
  ]);
  assert.ok(p.issues.some((i) => /3개까지/.test(i.message)), '네 번째 낙서는 경고');
  const { story } = prepareStory({ ...p.story, scenes: { a: { blocks: [{ type: 'journal', book: 'x', text: 'y', doodles: [{ hand: 'css', text: '  hi ' }, { text: '' }, 'bad'] }, { type: 'ending', endingId: Object.keys(p.story.endings)[0] }] } }, start: 'a' });
  assert.deepEqual(story.scenes.a.blocks[0].doodles, [{ hand: 'loose', text: 'hi' }]);
  const lines = puzzleCopyLines('paper:journal', { book: '매니저 노트', date: '', text: '오늘', doodle: '꾹꾹 | 켄마 왔다감\n그냥 낙서' });
  assert.deepEqual(lines, ['[일지: 매니저 노트]', '오늘', '낙서: 꾹꾹 | 켄마 왔다감', '낙서: 그냥 낙서']);
});

test('눈물: 줄과 ~~지운 말~~, [젖은 시야]를 읽고 정해진 범위만 남긴다', async () => {
  const { journalSegments, journalTearSpots, journalPlainText } = await import('../js/engine/journal.js');
  const p = parseStory(`# 밤
[일지: 매니저 노트 | 3월 1일]
~~선배들 없이 할 수 있을까~~
할 거다.
눈물: 2

[젖은 시야: 3] 앞이 잘 안 보였다.
[젖은 시야] 그래도 웃었다.
[눈물 시야: 9] 너무 많이.
[엔딩: 끝]`);
  const [journal, a, b, c] = p.story.scenes[Object.keys(p.story.scenes)[0]].blocks;
  assert.equal(journal.text, '~~선배들 없이 할 수 있을까~~\n할 거다.');
  assert.equal(journal.tears, 2);
  assert.deepEqual([a.type, a.blinks, a.text], ['teary', 3, '앞이 잘 안 보였다.']);
  assert.equal(b.blinks, 2);
  assert.equal(c.blinks, 5);
  assert.ok(p.issues.some((i) => /1~5번/.test(i.message)));
  const { story } = prepareStory(p.story);
  assert.equal(story.scenes[Object.keys(story.scenes)[0]].blocks[0].tears, 2);
  assert.deepEqual(journalSegments('a ~~b~~ c'), [{ text: 'a ', strike: false }, { text: 'b', strike: true }, { text: ' c', strike: false }]);
  assert.deepEqual(journalSegments('__포도__ 맛 __'), [{ text: '포도', strike: false, under: true }, { text: ' 맛 __', strike: false }]);
  assert.equal(journalPlainText('~~무서워~~ 괜찮아'), '무서워(지움) 괜찮아');
  assert.deepEqual(journalTearSpots('하나\n둘\n셋\n넷', 2), [5, 7]);
  assert.deepEqual(journalTearSpots('짧다', 0), []);
  assert.deepEqual(rememberJournal({}, { book: 'x', text: 'y', tears: 9 }), { x: { text: 'y', tears: 5 } });
  assert.deepEqual(puzzleCopyLines('fx:teary', { text: '흐렸다', blinks: '3' }), ['[젖은 시야: 3] 흐렸다']);
  assert.deepEqual(puzzleCopyLines('paper:journal', { book: '노트', text: '오늘', tears: '2' }), ['[일지: 노트]', '오늘', '눈물: 2']);
});

test('일지의 눈물 선택은 꺼짐 또는 작가가 고른 방울 수로 원고에 반영된다', () => {
  for (const [value, count] of [['', undefined], ['2', 2], ['3', 3], ['5', 5]]) {
    const lines = puzzleCopyLines('paper:journal', { book: '노트', text: '편지는 꺼내지 못했다.', tears: value });
    const parsed = parseStory(lines.join('\n'));
    assert.deepEqual(parsed.issues, []);
    const journal = parsed.story.scenes[parsed.story.start].blocks[0];
    assert.equal(journal.tears, count);
    assert.equal(journal.text, '편지는 꺼내지 못했다.');
  }
});
