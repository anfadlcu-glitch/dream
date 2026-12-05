// 텍스트 에디터(write.html)의 두뇌: 툴바 버튼, 조건 넣기, 타임머신
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyTool, insertAtLineStart, conditionOptions, pushSnapshot, buildStory, SNAPSHOT_MAX } from '../js/editor/write/doc.js';
import { parseStory } from '../js/editor/parser.js';

test('줄 앞 문법: 커서가 있는 줄에 붙이고, 이미 있으면 또 붙이지 않는다', () => {
  const r = applyTool('첫 줄\n은우가 웃었다\n끝', 6, 6, 'spoiler');
  assert.equal(r.text, '첫 줄\n[스포] 은우가 웃었다\n끝');
  assert.equal(applyTool(r.text, 6, 6, 'spoiler').text, r.text);
});

test('여러 줄을 고르면 줄마다 붙이고 빈 줄은 그대로', () => {
  const text = '가\n\n나';
  assert.equal(applyTool(text, 0, text.length, 'system').text, '[시스템] 가\n\n[시스템] 나');
});

test('카톡 버튼: 고른 인물의 말풍선으로, 이미 말풍선이면 말하는 사람만 바꿈', () => {
  assert.equal(applyTool('안녕', 0, 0, 'kakao', { speaker: '은우' }).text, '@은우: 안녕');
  assert.equal(applyTool('[망설임] @나: 안녕', 3, 3, 'kakao', { speaker: '은우' }).text, '[망설임] @은우: 안녕');
});

test('종이 기믹 버튼: 고른 글을 안쪽/비밀 글로 감싸고, 앞뒤 글과 줄을 나눈다', () => {
  const text = '앞 글 오늘 밤 옥상 뒤';
  const s = text.indexOf('오늘');
  const e = s + '오늘 밤 옥상'.length;
  const note = applyTool(text, s, e, 'note');
  assert.equal(note.text, '앞 글 \n[접힌쪽지: 오른쪽] 겉면 제목 | 오늘 밤 옥상\n 뒤');
  const parsed = parseStory('[구겨진종이] x\n' + applyTool('', 0, 0, 'ink').text);
  assert.equal(parsed.issues.filter((i) => i.severity === 'error').length, 0);
});

test('종이 기믹 버튼: 고른 글이 없으면 자리 글을 골라 둬서 바로 덮어쓸 수 있다', () => {
  const r = applyTool('', 0, 0, 'crumple');
  assert.equal(r.text, '[구겨진종이] 펼쳐질 편지 내용');
  assert.equal(r.text.slice(r.start, r.end), '펼쳐질 편지 내용');
  const ink = applyTool('', 0, 0, 'ink');
  assert.equal(ink.text.slice(ink.start, ink.end), '비밀 글');
});

test('조건 드롭다운: 선택지는 [선택했다면], 비밀 잉크는 [봤다면]', () => {
  const parsed = parseStory('? 답장한다\n? 잔다\n[비밀잉크: 시약] 영수증 | 열쇠는 화분 밑');
  const opts = conditionOptions(parsed);
  assert.deepEqual(opts.map((o) => o.tag), ['[선택했다면: 답장한다] ', '[선택했다면: 잔다] ', '[봤다면: 열쇠는 화분 밑] ']);
  const r = insertAtLineStart('위\n은우가 왔다', 4, opts[0].tag);
  assert.equal(r.text, '위\n[선택했다면: 답장한다] 은우가 왔다');
  // 넣은 조건이 실제로 연결되는지 (문제 없음)
  const again = parseStory(`? 답장한다\n? 잔다\n${r.text}`);
  assert.equal(again.issues.filter((i) => i.severity === 'error').length, 0);
});

test('타임머신: 최근 5개만, 바로 앞과 같은 글은 안 넣음, 깨진 값은 버림', () => {
  let list = [{ broken: true }];
  for (let i = 0; i < 8; i++) list = pushSnapshot(list, `글 ${i}`, i);
  assert.equal(list.length, SNAPSHOT_MAX);
  assert.equal(list[0].text, '글 7');
  assert.deepEqual(pushSnapshot(list, '글 7', 99), list);
});

test('작품 정보는 글을 다시 읽어도 남는다 (같은 객체를 씀)', () => {
  const doc = { text: '# 첫 장면\n안녕', meta: {}, reader: null };
  const a = buildStory(doc, 'w1');
  assert.equal(a.story.meta.title, '첫 장면');
  a.story.meta.title = '바꾼 제목';
  a.story.meta.theme = 'paper';
  doc.text += '\n더 씀';
  const b = buildStory(doc, 'w1');
  assert.equal(b.story.meta.title, '바꾼 제목');
  assert.equal(b.story.meta.theme, 'paper');
  assert.equal(b.story.meta.id, 'w1');
});

test('제목: 직접 바꾸기 전에는 첫 장면 이름을 따라간다', () => {
  const doc = { text: '# 비 오는 밤\n안녕', meta: {}, reader: null };
  buildStory(doc, 'w2');
  doc.text = '# 새 이야기\n시작';
  assert.equal(buildStory(doc, 'w2').story.meta.title, '새 이야기');
});

test('[카톡] 설정 창: 방 밖이면 방 줄을 넣고 고른 줄을 말풍선으로', async () => {
  const { applyRoom } = await import('../js/editor/write/doc.js');
  const r = applyRoom('지문\n안녕\n잘 자', 3, 9, { room: '은우', look: { theme: 'green' } }, '은우');
  assert.equal(r.text, '지문\n[카톡: 은우, 초록]\n@은우: 안녕\n@은우: 잘 자');
  const empty = applyRoom('지문\n', 3, 3, {}, '나');
  assert.equal(empty.text, '지문\n[카톡]\n@나: ');
  assert.equal(empty.start, empty.text.length);
});

test('[카톡] 설정 창: 방 안이면 그 방의 줄만 바꾸고 말풍선은 그대로', async () => {
  const { applyRoom, findRoom } = await import('../js/editor/write/doc.js');
  const text = '지문\n[카톡: 은우]\n@은우: 안녕\n[느림] @나: 응\n\n@은우: 자?(3초 뒤 읽음)\n끝';
  const at = text.indexOf('응');
  assert.deepEqual(findRoom(text, at)?.room, '은우');
  assert.equal(findRoom(text, text.indexOf('끝')), null);
  assert.equal(findRoom(text, 1), null);
  const r = applyRoom(text, at, at, { room: '은우', look: { font: 'hand', read: false } });
  assert.equal(r.text, text.replace('[카톡: 은우]', '[카톡: 은우, 손글씨, 1 숨김]'));
  assert.equal(r.text.slice(r.start, r.start + 1), '응');
  // 그냥 [카톡]도 찾음
  assert.equal(findRoom('[카톡]\n@나: 하이', 8)?.room, '');
});
