import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { isPausing } from '../js/engine/player.js';
import { normalizeDisasterAlert, writeDisasterSource } from '../js/engine/disaster-alert.js';
import { normalizeCutCard, writeCutCard } from '../js/engine/cut-presets.js';
import { readDisasterSource, readCutSource } from '../js/editor/write/cinema-visual.js';
import { NOTICE_TEMPLATES } from '../js/editor/write/notice-templates.js';

const blocks = (src) => {
  const p = parseStory(`# a\n${src}\n끝`);
  assert.deepEqual(p.issues, [], src);
  const r = prepareStory(p.story);
  assert.deepEqual(r.errors, []);
  return Object.values(r.story.scenes)[0].blocks;
};

test('재난문자 경보: 양식과 종류를 읽고, 진행은 멈추지 않아요', () => {
  const [b] = blocks('[공지: 재난 · 경보] 해월시청 | 통행 제한.\n  종류: 위급재난문자');
  assert.deepEqual({ style: b.style, look: b.look, kind: b.kind, label: b.label }, { style: 'disaster', look: 'alarm', kind: 'critical', label: '해월시청' });
  assert.ok(!isPausing(b));
  const [plain] = blocks('[공지: 재난] 해월시 | 내용');
  assert.equal(plain.look, undefined);
  assert.ok(parseStory('[공지: 재난 · 폭발] 해월시 | 내용').issues.some((i) => /경보/.test(i.message)));
});

test('재난문자 저장 정리: 정해진 양식·종류만', () => {
  const b = normalizeDisasterAlert({ type: 'notice', style: 'disaster', look: 'boom', kind: 'evil' });
  assert.equal(b.look, undefined);
  assert.equal(b.kind, undefined);
  assert.equal(normalizeDisasterAlert({ style: 'push', kind: 'critical' }).kind, undefined);
});

test('재난문자 보며 고치기: 읽고 다시 쓰면 같아요', () => {
  const raw = '[공지: 재난 · 경보] 해월시청 | 통행 제한.\n  종류: 위급재난문자';
  const d = readDisasterSource(raw);
  assert.equal(writeDisasterSource(d), raw);
  d.look = 'basic';
  assert.equal(writeDisasterSource(d), '[공지: 재난] 해월시청 | 통행 제한.');
});

test('장면 전환 타이틀·웹툰칸: 칸을 읽고 다시 써요', () => {
  const [title, panel, night] = blocks('[전환: 타이틀] 사흘 뒤 | CHAPTER 03 | 해월고\n[전환: 웹툰칸 · 비] 그날 밤…\n[전환: 웹툰칸] 다음 날');
  assert.deepEqual({ ...title }, { type: 'cut', style: 'title', text: '사흘 뒤', kicker: 'CHAPTER 03', sub: '해월고' });
  assert.equal(panel.scene, 'rain');
  assert.equal(night.scene, undefined);
  assert.equal(writeCutCard(title), '[전환: 타이틀] 사흘 뒤 | CHAPTER 03 | 해월고');
  assert.equal(writeCutCard(panel), '[전환: 웹툰칸 · 비] 그날 밤…');
  assert.equal(writeCutCard({ style: 'title', text: '다음 날' }), '[전환: 타이틀] 다음 날');
  assert.ok(parseStory('[전환: 타이틀]').issues.length);
  assert.ok(parseStory('[전환: 웹툰칸]').issues.length);
  const quiet = normalizeCutCard({ type: 'cut', style: 'quiet', text: 'x', kicker: 'y', scene: 'rain' });
  assert.deepEqual(quiet, { type: 'cut', style: 'quiet' });
  assert.equal(readCutSource('[전환: 웹툰칸 · 노을] 저녁').block.scene, 'dusk');
  assert.equal(readCutSource('[전환: 정적]'), null);
});

test('공지 툴바 재난문자: 기본 카드 + 화면 경보 양식이 오류 없이 읽혀요', () => {
  const t = NOTICE_TEMPLATES.find((x) => x.mode === '재난');
  assert.equal(t.forms.length, 2);
  for (const f of t.forms) blocks(f.lines.join('\n'));
});

test('새 CSS·JS는 토큰 색만 써요', () => {
  for (const f of ['css/cinema-cards.css', 'js/reader/blocks/cinema-cuts.js', 'js/reader/blocks/disaster-alarm.js', 'js/editor/write/cinema-visual.js', 'js/engine/disaster-alert.js']) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), /#[0-9a-fA-F]{3,8}\b|\brgba?\(/, f);
  }
});
