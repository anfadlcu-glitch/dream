import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory, CURRENT_SCHEMA_VERSION } from '../js/engine/story.js';
import { newGame, step, choose, isPausing, blockOptions } from '../js/engine/player.js';
import { normalizeQuestNotice, questGoalParts, hasQuestButtons } from '../js/engine/quest-notice.js';
import { readQuestSource, writeQuestSource } from '../js/editor/write/quest-visual.js';
import { NOTICE_TEMPLATES } from '../js/editor/write/notice-templates.js';
import { checkStory } from '../js/engine/check.js';

const SRC = [
  '# 시작',
  '[공지: 퀘스트 · 홀로그램] 3층 음악실의 피아노 | 자정 전에 피아노를 확인하세요.',
  '  표시: 긴급',
  '  목표: 음악실 문 열기',
  '  목표: 피아노 뚜껑 열기 (0/1)',
  '  보상: 호감도 +1',
  '  제한: 00:59:59',
  '  실패: ???',
  '  대사: 나한테만 보이는 거야?',
  '? 수락한다',
  '? 거절한다',
  '-> #끝',
  '다음 지문.',
  '# 끝',
  '끝.',
].join('\n');
const questOf = (story) => Object.values(story.scenes).flatMap((s) => s.blocks).find((b) => b.type === 'notice');

test('퀘스트 양식: 원고의 칸과 ? 줄이 한 블록(창 안의 버튼)이 돼요', () => {
  const p = parseStory(SRC);
  assert.deepEqual(p.issues, []);
  const b = questOf(p.story);
  assert.equal(b.look, 'holo');
  assert.deepEqual(b.goals, ['음악실 문 열기', '피아노 뚜껑 열기 (0/1)']);
  assert.equal(b.tag, '긴급');
  assert.equal(b.reward, '호감도 +1');
  assert.equal(b.limit, '00:59:59');
  assert.equal(b.fail, '???');
  assert.equal(b.line, '나한테만 보이는 거야?');
  assert.deepEqual(b.buttons.map((o) => o.text), ['수락한다', '거절한다']);
  assert.ok(b.buttons[1].goto);
  // ? 줄이 따로 선택지 블록이 되지 않아요
  assert.equal(Object.values(p.story.scenes).flatMap((s) => s.blocks).filter((x) => x.type === 'choice').length, 0);
});

test('퀘스트 양식: 버튼이 있으면 멈추고, 누른 버튼대로 진행해요', () => {
  const { story, errors } = prepareStory(parseStory(SRC).story);
  assert.deepEqual(errors, []);
  assert.equal(story.schemaVersion, CURRENT_SCHEMA_VERSION);
  const b = questOf(story);
  assert.ok(isPausing(b));
  assert.equal(blockOptions(b).length, 2);
  let game = newGame(story);
  const r = step(story, game);
  assert.equal(r.block.type, 'notice');
  const next = choose(story, r.game, r.index, 1).game;
  assert.equal(next.sceneId, b.buttons[1].goto);
  // 끝 장면이 버튼으로 이어져 '연결 안 된 장면' 경고가 없어요
  const report = checkStory(story);
  assert.ok(!JSON.stringify(report).includes('연결 안 된'), JSON.stringify(report).slice(0, 300));
});

test('퀘스트 양식: 버튼이 없으면 멈추지 않고, 기본 퀘스트는 예전 그대로예요', () => {
  const plain = parseStory('[공지: 퀘스트] 첫 규칙 | 안내문을 읽어라.\n? 읽는다').story;
  const b = questOf(plain);
  assert.equal(b.look, undefined);
  assert.equal(b.buttons, undefined);
  assert.ok(!isPausing(b));
  const noButtons = questOf(parseStory('[공지: 퀘스트 · 웹툰] 제목 | 내용\n  보상: 단서').story);
  assert.ok(!isPausing(noButtons));
  assert.ok(!hasQuestButtons(noButtons));
});

test('퀘스트 양식: 모르는 양식·다른 공지의 양식은 오류로 알려 줘요', () => {
  assert.ok(parseStory('[공지: 퀘스트 · 레이저] 제목 | 내용').issues.some((i) => /홀로그램/.test(i.message)));
  assert.ok(parseStory('[공지: 재난 · 영화] 해월시 | 내용').issues.some((i) => /양식/.test(i.message)));
});

test('퀘스트 양식: 저장 정리는 정해진 양식과 짧은 글만 남겨요', () => {
  const b = normalizeQuestNotice({ type: 'notice', style: 'quest', look: 'evil', goals: ['x'], reward: 'y', css: 'z' });
  assert.equal(b.look, undefined);
  assert.equal(b.goals, undefined);
  assert.equal(b.reward, undefined);
  const ok = normalizeQuestNotice({ type: 'notice', style: 'quest', look: 'comic', goals: ['a', '', 'b', 'c', 'd', 'e', 7], reward: 'r'.repeat(99), buttons: [{ text: '1' }, 'bad', null] });
  assert.deepEqual(ok.goals, ['a', 'b', 'c', 'd']);
  assert.equal(ok.reward.length, 40);
  assert.deepEqual(ok.buttons, [{ text: '1' }]);
  assert.deepEqual(questGoalParts('피아노 (1/2)'), { text: '피아노', done: 1, total: 2 });
});

test('보며 고치기: 원고를 읽고 다시 쓰면 같은 블록이 돼요 (버튼 반응·이동 보존)', () => {
  const raw = SRC.split('\n').slice(1, 12).join('\n');
  const read = readQuestSource(raw);
  assert.equal(read.block.look, 'holo');
  assert.equal(read.buttons[1].tail.length, 1);
  assert.equal(writeQuestSource(read), raw);
  read.block.look = 'cinema';
  read.block.goals.push('새 목표');
  read.buttons.splice(0, 1);
  const out = writeQuestSource(read);
  assert.match(out, /^\[공지: 퀘스트 · 영화\]/);
  assert.match(out, /목표: 새 목표/);
  assert.doesNotMatch(out, /수락한다/);
  assert.match(out, /\? 거절한다\n-> #끝/);
  read.block.look = 'basic';
  assert.doesNotMatch(writeQuestSource(read), /보상:/);
});

test('공지 툴바: 퀘스트에 기본 + 세 양식이 있고 모두 오류 없이 읽혀요', () => {
  const quest = NOTICE_TEMPLATES.find((t) => t.mode === '퀘스트');
  assert.deepEqual(quest.forms.map((f) => f.label), ['기본 퀘스트 창', 'A 홀로그램 창', 'B 영화 HUD', 'C 웹툰 칸']);
  for (const form of quest.forms) {
    const p = parseStory(`# 시작\n${form.lines.join('\n')}\n뒤 문장`);
    assert.deepEqual(p.issues, [], form.label);
    assert.deepEqual(prepareStory(p.story).errors, [], form.label);
  }
});

test('퀘스트 양식 CSS는 토큰 색만 써요', () => {
  for (const f of ['css/quest-notice.css', 'css/quest-visual.css', 'js/reader/blocks/quest-notice.js', 'js/editor/write/quest-visual.js', 'js/engine/quest-notice.js']) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), /#[0-9a-fA-F]{3,8}\b|\brgba?\(/, f);
  }
});

test('퀘스트 장면 글꼴: 이름을 바꾼 OFL 글꼴 3개가 있고 라이선스가 함께 있어요', () => {
  const license = readFileSync('css/fonts/quest/LICENSE', 'utf8');
  for (const name of ['Black Han Sans', 'Orbitron', 'JetBrains Mono']) assert.match(license, new RegExp(name));
  for (const f of ['display', 'mono', 'comic']) assert.equal(readFileSync(`css/fonts/quest/${f}.woff2`).subarray(0, 4).toString(), 'wOF2');
  const css = readFileSync('css/quest-notice.css', 'utf8');
  for (const family of ['Dream Quest Display', 'Dream Quest Mono', 'Dream Quest Comic']) assert.match(css, new RegExp(`@font-face \\{ font-family: '${family}'`));
});
