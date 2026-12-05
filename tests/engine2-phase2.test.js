// Interactive Fiction Engine 2.0 — 2단계: 전화 통화 인터랙션 · 증거 수집 · 추리 조합
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory, evidenceList } from '../js/engine/story.js';
import { newGame, step, choose, blockOptions, isPausing, judgeDeduction, recordTry, triesOf } from '../js/engine/player.js';

const parse = (src) => {
  const r = parseStory(src);
  const p = prepareStory(r.story);
  assert.deepEqual(p.errors, [], '엔진 검사 통과');
  return { ...r, story: p.story, warnings: p.warnings };
};
const sceneOf = (story, title) => Object.values(story.scenes).find((s) => s.title === title);
/** 멈추는 블록이 나올 때까지 읽기 → [보인 블록들, 멈춘 결과] */
const readUntilPause = (story, game) => {
  const seen = [];
  let g = game;
  for (let i = 0; i < 200; i++) {
    const r = step(story, g);
    if (r.kind === 'scene') { g = r.game; continue; }
    if (r.kind !== 'block') return { seen, game: g, end: r };
    if (isPausing(r.block)) return { seen, game: r.game, pause: r };
    seen.push(r.block);
    g = r.game;
    if (r.block.type === 'ending') return { seen, game: g, end: r };
  }
  throw new Error('너무 길어요');
};
const texts = (blocks) => blocks.flatMap((b) => (b.type === 'call' ? b.lines.map((l) => l.text ?? l.note ?? (l.fx ? `[${l.fx}]` : '[pause]')) : b.type === 'callend' ? [b.cut ? '[끊김]' : '[종료]'] : [b.text])).filter((t) => t !== undefined);

const CALL = `# 밤
[전화: 해원]
번호: 010-1234-5678
거절: #거절함
기억: 해원을_믿음

@해원: 여보세요?
[잡음]
@해원: 지금 혼자 있어?
[정적: 2초]
(숨소리)
@나: 응. 무슨 일이야?

? 누구야?
  @해원: 나야, 해원이.
? 무슨 일이야?
-> #용건

@해원: 끊지 마.
[전화종료: 끊김]
통화가 끝났다.
[조건: 전화_해원_받음] 받길 잘했다.
# 용건
용건을 들었다.
# 거절함
[조건: 전화_해원_거절] 전화를 받지 않았다.`;

test('[전화]: 받기·거절 기억, 번호, 통화 줄(대사·잡음·정적·지문), 통화 안 선택지', () => {
  const { story, issues } = parse(CALL);
  assert.deepEqual(issues, []);
  const [call, choice, react, after, end] = sceneOf(story, '밤').blocks;
  assert.equal(call.type, 'call');
  assert.equal(call.number, '010-1234-5678');
  assert.equal(call.open, true);
  assert.deepEqual(call.lines, [{ text: '여보세요?' }, { fx: 'noise' }, { text: '지금 혼자 있어?' }, { pause: 2000 }, { note: '(숨소리)' }, { from: 'me', text: '응. 무슨 일이야?' }]);
  assert.ok(call.accept.effects.some((e) => e.set === '전화_해원_받음'));
  assert.ok(call.accept.effects.some((e) => e.set === '해원을_믿음'));
  assert.ok(call.decline.effects.some((e) => e.set === '전화_해원_거절'));
  assert.equal(story.scenes[call.decline.goto].title, '거절함');
  assert.equal(choice.style, 'call');
  assert.deepEqual(choice.if, { flag: 'l1' }, '통화 안 선택지는 받았을 때만');
  assert.equal(story.scenes[choice.options[1].goto].title, '용건', '? 다음 줄의 -> #장면은 그 선택지의 이동');
  assert.equal(react.cont, true);
  assert.equal(after.cont, true);
  assert.deepEqual(end, { type: 'callend', cut: true, if: { flag: 'l1' } });
});

test('전화 받기 → 통화 → 선택 → 반응 → 끊김, 통화 기록 남음', () => {
  const { story } = parse(CALL);
  let r = readUntilPause(story, newGame(story));
  assert.equal(r.pause.block.type, 'call');
  let g = choose(story, r.game, r.pause.index, 0).game; // 받기
  assert.equal(g.vars.전화_해원_받음, true);
  assert.equal(g.vars.해원을_믿음, true);
  assert.deepEqual(g.calls, [{ from: 'c1', dir: 'in', result: 'answered', scene: 's1', number: '010-1234-5678' }]);
  r = readUntilPause(story, g);
  assert.equal(r.pause.block.style, 'call');
  g = choose(story, r.game, r.pause.index, 0).game; // 누구야?
  r = readUntilPause(story, g);
  assert.deepEqual(texts(r.seen), ['나야, 해원이.', '끊지 마.', '[끊김]', '통화가 끝났다.', '받길 잘했다.', '용건을 들었다.']);
});

test('전화 거절 → 통화 내용은 건너뛰고 거절 장면, 기억과 기록이 다름', () => {
  const { story } = parse(CALL);
  const r = readUntilPause(story, newGame(story));
  const g = choose(story, r.game, r.pause.index, 1).game; // 거절
  assert.equal(g.vars.전화_해원_거절, true);
  assert.equal(g.vars.전화_해원_받음, false);
  assert.equal(g.calls[0].result, 'declined');
  assert.equal(story.scenes[g.sceneId].title, '거절함');
  const rest = readUntilPause(story, g);
  assert.deepEqual(texts(rest.seen), ['전화를 받지 않았다.']);
});

test('거절 장면을 안 정하면: 통화 부분만 건너뛰고 그 자리에서 이어짐', () => {
  const { story } = parse('# 1\n[전화: 은우]\n@은우: 받아\n? 응\n[전화종료]\n다음 이야기');
  const r = readUntilPause(story, newGame(story));
  const g = choose(story, r.game, r.pause.index, 1).game;
  const rest = readUntilPause(story, g);
  assert.deepEqual(texts(rest.seen).slice(0, 1), ['다음 이야기']);
});

test('[전화: 이름, 발신]은 거절 없이 연결, [전화: 이름, 이어서]는 받기 없이 이어짐', () => {
  const { story } = parse('# 1\n[전화: 은우, 발신]\n@은우: 여보세요\n[전화종료]\n# 2\n[전화: 은우, 이어서]\n@은우: 아까 말인데\n[전화종료]');
  const [out] = sceneOf(story, '1').blocks;
  assert.equal(out.outgoing, true);
  assert.equal(out.decline, undefined);
  assert.equal(blockOptions(out).length, 1);
  const [cont] = sceneOf(story, '2').blocks;
  assert.equal(cont.cont, true);
  assert.equal(cont.if, undefined);
  assert.equal(isPausing(cont), false, '이어지는 통화는 멈추지 않음');
  const g = choose(story, readUntilPause(story, newGame(story)).game, 0, 0).game;
  assert.equal(g.calls[0].dir, 'out');
});

test('통화 중 침묵도 통화 화면 안에서', () => {
  const { story } = parse('# 1\n[전화: 해원]\n@해원: 기억해?\n[침묵: 5초, 해원]\n? 응\n[침묵했다면] @해원: …왜 말이 없어?\n[전화종료]');
  const blocks = sceneOf(story, '1').blocks;
  const silent = blocks.find((b) => b.silence);
  assert.equal(silent.style, 'call');
  const react = blocks.find((b) => b.type === 'call' && b.cont);
  assert.deepEqual(react.lines, [{ text: '…왜 말이 없어?' }]);
  assert.ok(JSON.stringify(react.if).includes('"s1"'));
});

test('예전 전화 블록(받기만)도 그대로', () => {
  const raw = {
    meta: { id: 'x', title: 't' }, schemaVersion: 6, start: 's', variables: {}, endings: {},
    characters: { a: { name: '가' } },
    scenes: { s: { blocks: [{ type: 'call', from: 'a', lines: [{ from: 'a', text: '안녕', evil: '<b>' }] }, { type: 'narration', text: '끝' }] } },
  };
  const { story, errors } = prepareStory(raw);
  assert.deepEqual(errors, []);
  assert.deepEqual(story.scenes.s.blocks[0].lines, [{ text: '안녕', from: 'a' }]);
  assert.equal(blockOptions(story.scenes.s.blocks[0]).length, 1);
  const g = choose(story, newGame(story), 0, 0).game;
  assert.equal(step(story, g).block.text, '끝');
});

test('통화 줄은 정해진 모양만 남김', () => {
  const raw = {
    meta: { id: 'x', title: 't' }, schemaVersion: 14, start: 's', variables: {}, endings: {}, characters: { a: { name: '가' } },
    scenes: { s: { blocks: [{ type: 'call', from: 'a', open: 'yes', number: 'x'.repeat(50), lines: [{ fx: 'explode' }, { pause: 999999 }, { note: 'n' }, 'str'] }] } },
  };
  const b = prepareStory(raw).story.scenes.s.blocks[0];
  assert.equal(b.open, undefined);
  assert.equal(b.number.length, 20);
  assert.deepEqual(b.lines, [{ pause: 10000 }, { note: 'n' }]);
});

/* ---------- 증거 · 추리 ---------- */
const EVID = `# 사물함
[증거수집: 해원의 사진]
설명: 사진 뒤편에 0417이라는 숫자가 적혀 있다.
이미지: 교복 입은 해원
분류: 사진

[증거수집: 사물함 메모]
설명: 네 자리.
분류: 문서
위치: 4층 복도

[증거수집: 열쇠고리]

[추리조합: 비밀번호]
필요한증거: 해원의 사진, 사물함 메모
결론: 사진 뒤 숫자가 비밀번호다.
실패: 아직 설명되지 않은 부분이 있다.
힌트: 숫자를 봐.
최대시도: 3

[조건: 추리_비밀번호] 알았다.
[조건: 증거수 >= 3] 다 모았다.
끝`;

test('[증거수집]: 분류·사진 설명·발견 장소, 자동 기억 증거_이름 / 증거수', () => {
  const { story, issues } = parse(EVID);
  assert.deepEqual(issues, []);
  const [photo, memo] = sceneOf(story, '사물함').blocks;
  assert.equal(photo.kind, 'evidence');
  assert.equal(photo.category, 'photo');
  assert.equal(photo.image, '교복 입은 해원');
  assert.equal(photo.place, '사물함', '위치를 안 쓰면 장면 이름');
  assert.equal(memo.place, '4층 복도');
  assert.deepEqual(photo.effects, [{ set: '증거_해원의_사진', value: true }, { add: '증거수', value: 1 }]);
  assert.deepEqual(evidenceList(story).map((e) => e.name), ['해원의 사진', '사물함 메모', '열쇠고리']);
});

test('같은 증거를 두 번 지나가도 증거수는 한 번만', () => {
  const { story } = parse('# 1\n[증거수집: 칼]\n\n-> #2\n# 2\n[증거수집: 칼]\n\n[조건: 증거수 = 1] 하나뿐\n끝');
  let g = newGame(story);
  const seen = [];
  for (let r = step(story, g); r.kind !== 'deadEnd' && !g.endingId; r = step(story, g)) {
    g = r.game;
    if (r.kind === 'block') seen.push(r.block.text ?? r.block.type);
  }
  assert.equal(g.vars.증거수, 1);
  assert.equal(g.items.length, 1);
  assert.ok(seen.includes('하나뿐'));
});

test('[추리조합]: 판정은 순서 상관없이 묶음으로, 부분은 partial', () => {
  const { story } = parse(EVID);
  const ded = sceneOf(story, '사물함').blocks.find((b) => b.type === 'deduce');
  assert.deepEqual(ded.need, ['해원의 사진', '사물함 메모']);
  assert.equal(judgeDeduction(ded, ['사물함 메모', '해원의 사진']), 'correct');
  assert.equal(judgeDeduction(ded, ['해원의 사진']), 'partial');
  assert.equal(judgeDeduction(ded, ['해원의 사진', '열쇠고리']), 'wrong');
  assert.equal(judgeDeduction(ded, ['해원의 사진', '사물함 메모', '열쇠고리']), 'wrong');
});

test('추리 성공 → 추론이 수첩·보드에, 기억 추리_이름, 틀린 횟수는 지움', () => {
  const { story } = parse(EVID);
  const r = readUntilPause(story, newGame(story));
  assert.equal(r.pause.block.type, 'deduce');
  assert.equal(r.game.vars.증거수, 3);
  const tried = recordTry(r.game, r.pause.index);
  assert.equal(triesOf(tried, r.pause.index), 1, '틀린 횟수는 저장됨 (새로고침해도)');
  const g = choose(story, tried, r.pause.index, 0).game;
  assert.equal(g.vars.추리_비밀번호, true);
  assert.deepEqual(g.items.at(-1), { kind: 'deduction', name: '사진 뒤 숫자가 비밀번호다.', from: ['해원의 사진', '사물함 메모'] });
  assert.equal(triesOf(g, r.pause.index), 0);
  assert.deepEqual(texts(readUntilPause(story, g).seen), ['알았다.', '다 모았다.', '끝']);
});

test('추리 포기(1번)는 늘 있어서 막히지 않음', () => {
  const { story } = parse(EVID);
  const r = readUntilPause(story, newGame(story));
  assert.equal(blockOptions(r.pause.block).length, 2);
  const g = choose(story, r.game, r.pause.index, 1).game;
  assert.equal(g.vars.추리_비밀번호, false);
  assert.deepEqual(texts(readUntilPause(story, g).seen).slice(0, 2), ['다 모았다.', '끝']);
});

test('없는 증거로 추리 조합을 만들면 에디터 경고', () => {
  const r = parseStory('# 1\n[증거수집: 칼]\n\n[추리조합]\n필요한증거: 칼, 없는 증거');
  assert.ok(r.issues.some((i) => i.message.includes('없는 증거')));
  const one = parseStory('# 1\n[증거수집: 칼]\n\n[추리조합]\n필요한증거: 칼');
  assert.ok(one.issues.some((i) => i.severity === 'error' && i.message.includes('2개 이상')));
});

test('엔진은 증거·추리의 이상한 값을 버림', () => {
  const raw = {
    meta: { id: 'x', title: 't' }, schemaVersion: 14, start: 's', variables: {}, endings: {}, characters: {},
    scenes: { s: { blocks: [
      { type: 'item', kind: 'evidence', name: 'a', category: 'bomb', image: 'x'.repeat(500) },
      { type: 'item', kind: 'clue', name: 'b', category: 'photo' },
      { type: 'deduce', need: ['a', 'a', 5, ' b '], maxTries: 99, correct: 'x' },
    ] } },
  };
  const [ev, clue, ded] = prepareStory(raw).story.scenes.s.blocks;
  assert.equal(ev.category, undefined);
  assert.equal(ev.image.length, 120);
  assert.equal(clue.category, undefined);
  assert.deepEqual(ded.need, ['a', 'b']);
  assert.equal(ded.maxTries, 20);
  assert.equal(ded.correct, undefined);
});
