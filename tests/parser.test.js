// 텍스트 에디터 파서 + 드림주 일괄 치환 + 대표색 보정
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory, SAMPLE_TEXT, formatStats, textStats, PAUSE_MS, SPEEDS } from '../js/editor/parser.js';
import { replaceDreamName, normalizeDreamTokens } from '../js/editor/dream.js';
import { dominantColor, noirTone, paleTone, rgbToHsl, hslToRgb } from '../js/platform/color.js';
import { prepareStory } from '../js/engine/story.js';
import { checkStory } from '../js/engine/check.js';
import { newGame, step, choose } from '../js/engine/player.js';

const blocksOf = (r, id = 's1') => r.story.scenes[id].blocks;

test('10줄 샘플: 오류 없이 엔진이 그대로 읽고, 두 갈래 모두 끝까지 감', () => {
  const r = parseStory(SAMPLE_TEXT);
  assert.deepEqual(r.issues, []);
  const { story, errors, warnings } = prepareStory(r.story);
  assert.deepEqual(errors, []);
  assert.deepEqual(warnings, []);
  const { issues, stats } = checkStory(story);
  assert.deepEqual(issues, []);
  assert.deepEqual([...stats.reachedEndings], ['end']);
  // 두 버튼 모두 엔딩까지 가는지 직접 플레이
  for (const pick of [0, 1]) {
    let g = newGame(story);
    let ended = false;
    for (let i = 0; i < 30 && !ended; i++) {
      const s = step(story, g);
      if (s.kind === 'scene') { g = s.game; continue; }
      if (!s.block) break;
      if (s.block.type === 'ending') ended = true;
      else if (s.block.type === 'system' && s.block.buttons) g = choose(story, s.game, s.index, pick).game;
      else g = s.game;
    }
    assert.ok(ended, `${pick}번 버튼`);
  }
  assert.deepEqual(r.characters, ['나', '은우']);
  assert.ok(SAMPLE_TEXT.split('\n').length <= 12);
});

test('지문: 붙은 줄은 한 문단, 빈 줄이면 새 문단', () => {
  const r = parseStory('첫 줄\n둘째 줄\n\n새 문단');
  assert.deepEqual(blocksOf(r).slice(0, 2), [
    { type: 'narration', text: '첫 줄\n둘째 줄' },
    { type: 'narration', text: '새 문단' },
  ]);
});

test('카톡: @이름은 한 대화창, @나는 오른쪽(me), 인물 자동 등록', () => {
  const r = parseStory('@은우: 자?\n@나: 아니\n@은우: 다행이다');
  const [chat] = blocksOf(r);
  assert.equal(chat.type, 'messenger');
  assert.equal(chat.room, '은우');
  assert.deepEqual(chat.messages.map((m) => m.from), ['c1', 'me', 'c1']);
  assert.equal(r.story.characters.c1.name, '은우');
  assert.match(r.story.characters.c1.color, /^#[0-9A-F]{6}$/i);
});

test('[느림]·[빠름]·[망설임]은 바로 다음 말풍선에만, 줄 앞에 붙여도 됨', () => {
  const r = parseStory('[느림]\n@은우: 하나\n[빠름] @은우: 둘\n[망설임] @은우: 셋\n@은우: 넷');
  const m = blocksOf(r)[0].messages;
  assert.equal(m[0].delay, SPEEDS.느림);
  assert.equal(m[1].delay, SPEEDS.빠름);
  assert.equal(m[2].hesitate, true);
  assert.equal(m[3].delay, undefined);
  assert.equal(m[3].hesitate, undefined);
});

test('[다음 날]·[날짜: …]: 대화 안이면 가운데 구분선, 대화 밖이면 시간 구분선', () => {
  const inside = blocksOf(parseStory('@은우: 잘 자\n[다음 날]\n@은우: 좋은 아침'))[0].messages;
  assert.deepEqual(inside[1], { divider: '다음 날' });
  const before = blocksOf(parseStory('[날짜: 3월 2일] @은우: 안녕'))[0].messages;
  assert.deepEqual(before[0], { divider: '3월 2일' });
  const alone = blocksOf(parseStory('지문\n[다음 날]\n지문 둘'));
  assert.deepEqual(alone[1], { type: 'break', style: 'time', text: '다음 날' });
});

test('[멈춤]은 0.8초 쉬는 블록', () => {
  assert.deepEqual(blocksOf(parseStory('가\n[멈춤]\n나'))[1], { type: 'pause', ms: PAUSE_MS });
});

test('[시스템]은 화면 가운데 팝업, 바로 아래 ? 줄은 창 안의 버튼', () => {
  const r = parseStory('[시스템: 의뢰] 받을까요?\n? 수락\n? 거절\n지문');
  const [sys, after] = blocksOf(r);
  assert.equal(sys.type, 'system');
  assert.equal(sys.display, 'popup');
  assert.equal(sys.title, '의뢰');
  assert.deepEqual(sys.buttons.map((b) => b.text), ['수락', '거절']);
  assert.equal(after.type, 'narration');
});

test('선택지: 자동 ID, 들여쓴 반응은 고른 사람에게만 보이고 본문으로 합류', () => {
  const r = parseStory('? 웃는다\n  은우도 따라 웃었다.\n? 운다\n  은우가 당황했다.\n다시 본문');
  const { story } = prepareStory(r.story);
  const game = newGame(story);
  const atChoice = step(story, game);
  assert.equal(atChoice.block.type, 'choice');
  const picked = choose(story, atChoice.game, atChoice.index, 1).game;
  const seen = [];
  let g = picked;
  for (let i = 0; i < 5; i++) {
    const s = step(story, g);
    if (!s.block || s.block.type === 'ending') break;
    seen.push(s.block.text);
    g = s.game;
  }
  assert.deepEqual(seen, ['은우가 당황했다.', '다시 본문']);
  assert.deepEqual(r.choices.map((c) => c.flag), ['c1', 'c2']);
});

test('? 선택지 -> #장면: 장면 이름으로 이동, 없는 장면은 그 줄 번호와 함께 오류', () => {
  const ok = parseStory('? 간다 -> #옥상\n# 옥상\n바람이 불었다.');
  assert.equal(blocksOf(ok)[0].options[0].goto, 's2');
  const bad = parseStory('? 간다 -> #없는곳');
  assert.deepEqual(bad.issues.map((i) => [i.line, i.severity]), [[1, 'error']]);
});

test('[선택했다면: 문장]은 변수 이름 없이 선택지 문장으로 연결', () => {
  const r = parseStory('? 우산을 빌려준다\n? 그냥 간다\n지문\n[선택했다면: 우산을 빌려준다] 은우가 우산을 돌려줬다.');
  const last = blocksOf(r).find((b) => b.text === '은우가 우산을 돌려줬다.');
  assert.deepEqual(last.if, { flag: 'c1' });
  const typo = parseStory('? 우산\n[선택했다면: 우산 줌] 글');
  assert.equal(typo.issues[0].severity, 'error');
});

test('[폰: 1205] + 들여쓴 앱 줄: 잠금·힌트·알림·기억', () => {
  const r = parseStory('[폰: 1205]\n  힌트: 생일\n  알림: 지하실로 와\n  메모: 열쇠는 화분 아래\n  기억: 열쇠 위치\n  사진: 바닷가\n끝');
  const phone = blocksOf(r)[0];
  assert.deepEqual(phone.lock, { code: '1205', hint: '생일' });
  assert.equal(phone.notification.text, '지하실로 와');
  assert.deepEqual(phone.apps.map((a) => a.app), ['notes', 'gallery']);
  assert.equal(phone.apps[0].memory, '열쇠 위치');
  assert.equal(blocksOf(r)[1].text, '끝');
  assert.deepEqual(parseStory('[폰: 12ab]').issues.map((i) => i.severity), ['warning']);
});

test('장면은 다음 장면으로 이어지고, 마지막은 엔딩. [엔딩: 제목]도 됨', () => {
  const r = parseStory('# 하나\n가\n# 둘\n나\n[엔딩: 다시 만난 날]');
  assert.deepEqual(blocksOf(r).at(-1), { type: 'goto', scene: 's2' });
  assert.deepEqual(blocksOf(r, 's2').at(-1), { type: 'ending', endingId: 'e1' });
  assert.equal(r.story.endings.e1.title, '다시 만난 날');
  assert.equal(r.story.endings.end, undefined, '엔딩을 직접 썼으면 자동 엔딩 없음');
});

test('[스포]·작가 메모(//)·모르는 태그', () => {
  const r = parseStory('[스포] 범인은 은우\n// 나만 보는 메모\n[이상한태그] 글');
  assert.deepEqual(blocksOf(r)[0], { type: 'narration', text: '범인은 은우', spoiler: true });
  assert.equal(blocksOf(r)[1].text, '[이상한태그] 글');
  assert.equal(r.issues[0].line, 3);
});

test('같은 장면 이름 두 번, 빈 선택지는 오류 (줄 번호 포함)', () => {
  const r = parseStory('# 밤\n# 밤\n?');
  assert.deepEqual(r.issues.map((i) => [i.line, i.severity]), [[2, 'error'], [3, 'error']]);
});

test('작가가 HTML·스크립트를 써도 글자로만 저장', () => {
  const r = parseStory('<img src=x onerror=alert(1)>\n@<b>은우</b>: <script>');
  assert.equal(blocksOf(r)[0].text, '<img src=x onerror=alert(1)>');
  assert.equal(blocksOf(r)[1].messages[0].text, '<script>');
});

test('글자 수·예상 읽기 시간 (문법 기호는 빼고 셈)', () => {
  const r = parseStory('# 장면\n가나다\n@은우: 라마\n? 바사');
  assert.equal(r.stats.chars, 3 + 2 + 2);
  assert.deepEqual(textStats(2400), { chars: 2400, minutes: 4 });
  assert.equal(formatStats(textStats(2400)), '2,400자 · 약 4분');
  assert.deepEqual(textStats(0), { chars: 0, minutes: 0 });
});

test('드림주 일괄 치환: ㅇㅇ/OOO → {이름} + 뒤 조사까지', () => {
  const r = replaceDreamName('ㅇㅇ는 웃었다. OOO이랑 갔다. ㅇㅇ아! ㅇㅇ이다. ㅇㅇ의 손');
  assert.equal(r.text, '{이름:는} 웃었다. {이름:이랑} 갔다. {이름:아}! {이름}이다. {이름}의 손');
  assert.equal(r.count, 5);
  assert.equal(replaceDreamName('바꿀 것 없음').count, 0);
});

test('{{name}} 문법도 받아 줌', () => {
  assert.equal(normalizeDreamTokens('{{name}}은 {{이름}}과'), '{이름:은} {이름:과}');
  assert.equal(blocksOf(parseStory('{{name}}는 웃었다'))[0].text, '{이름:는} 웃었다');
});

test('대표색: 가장 많은 색, 투명·검정·흰색은 무시', () => {
  const px = [];
  const add = (rgba, n) => { for (let i = 0; i < n; i++) px.push(...rgba); };
  add([200, 40, 60, 255], 30); // 빨강 많이
  add([30, 90, 200, 255], 10);
  add([255, 255, 255, 255], 100); // 흰 배경
  add([0, 0, 0, 255], 100); // 검정
  add([0, 255, 0, 0], 100); // 투명
  assert.deepEqual(dominantColor(px), [200, 40, 60]);
  assert.equal(dominantColor([255, 255, 255, 255]), null);
});

test('누아르 톤: 아주 어둡게 보정돼서 흰 글씨 대비 7:1 이상, 색상은 유지', () => {
  const lum = (rgb) => {
    const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const color of [[255, 220, 0], [200, 40, 60], [240, 240, 255], [30, 90, 200]]) {
    const { base, deep } = noirTone(color);
    assert.ok(1.05 / (lum(base) + 0.05) >= 7, `${color} → ${base}`);
    assert.ok(lum(deep) <= lum(base));
    if (rgbToHsl(color)[1] > 0.2) assert.ok(Math.abs(rgbToHsl(base)[0] - rgbToHsl(color)[0]) < 12, '색상(hue) 유지');
  }
  assert.deepEqual(hslToRgb(rgbToHsl([120, 60, 200])), [120, 60, 200]);
});

test('8버전: [멈춤] 시간은 0.1~3초로 맞춤, 대화 구분선은 인물 경고 없음', () => {
  const { story, warnings } = prepareStory({
    schemaVersion: 8, meta: { id: 't', title: 't' }, start: 's',
    scenes: { s: { blocks: [{ type: 'pause', ms: 99999 }, { type: 'messenger', messages: [{ divider: '다음 날' }] }, { type: 'ending', endingId: 'e' }] } },
    endings: { e: { title: 'e' } },
  });
  assert.equal(story.scenes.s.blocks[0].ms, 3000);
  assert.deepEqual(warnings, []);
});

test('목록 숫자는 짧게 (만 단위)', async () => {
  const { compactCount } = await import('../js/engine/summary.js');
  assert.deepEqual([0, 999, 1234, 12345, 99999, 1230000, -5, 'x'].map(compactCount), ['0', '999', '1,234', '1.2만', '9.9만', '123만', '0', '0']);
});

test('회차 목록·엔딩 수집률', async () => {
  const { episodeList, endingProgress, endingCounter, sceneChars } = await import('../js/engine/summary.js');
  const story = {
    start: 'b',
    scenes: { a: { title: '두 번째', blocks: [{ type: 'narration', text: '가나다' }] }, b: { blocks: [{ type: 'narration', text: '{이름}아' }] } },
    endings: { e1: { title: '1' }, e2: { title: '2' }, e3: { title: '3' } },
  };
  assert.deepEqual(episodeList(story), [
    { id: 'b', no: 1, title: '1화', chars: 3 },
    { id: 'a', no: 2, title: '두 번째', chars: 3 },
  ]);
  assert.equal(sceneChars(undefined), 0);
  const p = endingProgress(story, ['e2', 'old', 'e3']);
  assert.deepEqual(p, { got: 2, total: 3, rate: 2 / 3 });
  assert.equal(endingCounter(p), '02 / 03');
  assert.deepEqual(endingProgress({ endings: {} }, []), { got: 0, total: 0, rate: 0 });
});

test('[경고]는 붉은 경고 시스템창 (진동), [시스템]은 보통 알림', () => {
  const { story } = parseStory('# 시작\n[경고: 위험] 호감도 0\n[시스템] 안내\n[엔딩: 끝]');
  const [warn, info] = story.scenes[story.start].blocks;
  assert.equal(warn.style, 'warning');
  assert.equal(warn.title, '위험');
  assert.equal(warn.text, '호감도 0');
  assert.equal(info.style, 'alert');
  assert.equal(info.title, undefined);
});

test('종이 기믹 문법: 접힌쪽지·구겨진종이·비밀잉크', async () => {
  const { prepareStory } = await import('../js/engine/story.js');
  const src = [
    '# 시작',
    '[접힌쪽지: 위] 책상 위 쪽지 | 오늘 밤 12시 옥상으로 와.',
    '[접힌쪽지] 그냥 쪽지',
    '[구겨진종이] 미안해. 다 내 잘못이야.',
    '[비밀잉크: 시약] 평범한 장보기 목록 | 지하 3층, 금고 번호 0412',
    '[봤다면: 지하 3층, 금고 번호 0412] 번호를 외웠다.',
    '[엔딩: 끝]',
  ].join('\n');
  const { story, issues } = parseStory(src);
  const [n1, n2, cr, ink, seen] = story.scenes[story.start].blocks;
  assert.deepEqual(n1, { type: 'note', direction: 'up', title: '책상 위 쪽지', text: '오늘 밤 12시 옥상으로 와.' });
  assert.equal(n2.direction, 'right');
  assert.equal(n2.text, '그냥 쪽지');
  assert.ok(issues.some((i) => i.line === 3), '| 가 없으면 안내');
  assert.deepEqual(cr, { type: 'crumple', text: '미안해. 다 내 잘못이야.' });
  assert.equal(ink.tool, 'reagent');
  assert.equal(ink.text, '평범한 장보기 목록');
  assert.equal(ink.secret, '지하 3층, 금고 번호 0412');
  assert.match(ink.memory, /^기억의 조각/);
  const flag = ink.effects[0].set;
  assert.equal(story.variables[flag].type, 'flag');
  assert.deepEqual(seen.if, { flag });
  const r = prepareStory(story);
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.warnings, []);
});

test('비밀잉크: 비밀 글이 없으면 오류, 모르는 방향·도구는 안내 후 기본값', () => {
  const { story, issues } = parseStory('# 시작\n[비밀잉크: 레이저] 겉만 있음\n[접힌쪽지: 대각선] 겉 | 안\n[엔딩: 끝]');
  assert.ok(issues.some((i) => i.severity === 'error' && i.line === 2));
  assert.ok(issues.some((i) => i.severity === 'warning' && i.line === 3));
  const [ink, note] = story.scenes[story.start].blocks;
  assert.equal(ink.tool, 'uv');
  assert.equal(note.direction, 'right');
});

test('대표색: 밝은 화면용은 같은 색상의 아주 옅은 파스텔 (글자가 잘 읽히게)', () => {
  const { base, deep } = paleTone([31, 111, 120]);
  assert.ok(rgbToHsl(base)[2] >= 0.85 && rgbToHsl(deep)[2] >= 0.94);
  assert.ok(Math.abs(rgbToHsl(base)[0] - rgbToHsl([31, 111, 120])[0]) < 3);
});
