import test from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { newBlock } from '../js/editor/model.js';
import { puzzleCopyLines } from '../js/editor/write/puzzle-copy.js';

function parsed(id, values) {
  const lines = puzzleCopyLines(id, values);
  assert.ok(lines);
  const { story, issues } = parseStory(lines.join('\n'));
  assert.deepEqual(issues, []);
  const checked = prepareStory(story);
  assert.deepEqual([...checked.errors, ...checked.warnings], []);
  return checked.story.scenes[checked.story.start].blocks[0];
}

test('손전등 직접 입력은 예시 대신 작성한 설명·단서·금기만 넣는다', () => {
  const b = parsed('device:flashlight', { text: '불빛을 낮췄다.\n눈에 익은 흔적이었다.', clue: '접힌 출입 기록', taboo: '서랍 위 사진' });
  assert.equal(b.text, '불빛을 낮췄다.\n눈에 익은 흔적이었다.');
  assert.equal(b.clue, '접힌 출입 기록');
  assert.equal(b.taboo, '서랍 위 사진');
  assert.equal(parsed('device:flashlight', { clue: '종이' }).taboo, undefined);
  assert.equal(puzzleCopyLines('device:flashlight', { text: '설명만' }), null);
});

test('조각 퍼즐, 라디오, 숨 고르기 직접 입력은 저장값 그대로 읽힌다', () => {
  const b = parsed('device:jigsaw', { text: '첫 줄\n둘째 줄' });
  assert.equal(b.title, '');
  assert.equal(b.text, '첫 줄\n둘째 줄');
  assert.equal(puzzleCopyLines('device:jigsaw', { title: '닫는 기호]', text: '내용' }), null);
  assert.equal(parsed('device:tune', { target: '101.2', line: '계단 쪽으로 와.' }).line, '계단 쪽으로 와.');
  assert.equal(parsed('fx:breath', { text: '잠깐 숨을 쉬었다.' }).text, '잠깐 숨을 쉬었다.');
});

test('스튜디오의 새 퍼즐은 작가 문구를 자동 입력하지 않는다', () => {
  const story = { characters: {}, meta: {} };
  assert.deepEqual(newBlock('redact', story).parts, [{ text: '' }, { secret: '' }]);
  for (const t of ['flashlight','jigsaw','breath']) assert.equal(newBlock(t, story).text, '');
  assert.equal(newBlock('tune', story).line, '');
});

test('포스트잇·안내문·경고·공지는 작가가 쓴 문구 그대로 넣고, 파서가 그대로 읽는다', () => {
  const postit = parsed('paper:postit', { title: '다락 게시판', yellow: '첫 장\n둘째 장', sky: '하늘 메모' });
  assert.equal(postit.name, '다락 게시판');
  assert.deepEqual(postit.notes.map((n) => [n.color, n.text]), [['yellow', '첫 장'], ['yellow', '둘째 장'], ['sky', '하늘 메모']]);
  const poster = parsed('paper:poster', { title: '보관소 규칙', lines: '1. 폰은 두고 간다.\n2. 한 줄 남긴다.', old: true });
  assert.equal(poster.style, 'old');
  assert.equal(poster.title, '보관소 규칙');
  assert.equal(poster.lines.length, 2);
  const warning = parsed('fx:warning', { title: '주의', text: '앞문은 세 번 틀리면 처음으로.' });
  assert.equal(warning.style, 'warning');
  assert.equal(warning.title, '주의');
  assert.equal(warning.text, '앞문은 세 번 틀리면 처음으로.');
  assert.equal(parsed('fx:system', { text: '보관 만료까지 3시간' }).text, '보관 만료까지 3시간');
  assert.equal(parsed('notice:기본', { text: '열람 시간이 끝났습니다.' }).notice, 'basic');
  assert.equal(parsed('notice:경고', { text: '접근 금지' }).notice, 'warning');
  for (const [id, values, style] of [
    ['notice:푸시', { label: '메시지', text: '언니 어디야?' }, 'push'],
    ['notice:토스트', { text: '기록했다.' }, 'toast'],
    ['notice:위젯', { label: '03:02', text: '부재중 1건' }, 'widget'],
    ['notice:재난', { label: '해월시', text: '외출을 삼가십시오.' }, 'disaster'],
    ['notice:퀘스트', { label: '첫 메모', text: '메모장을 열어라.' }, 'quest'],
  ]) {
    const b = parsed(id, values);
    assert.equal(b.style, style, id);
    assert.equal(b.text, values.text, id);
    if (style !== 'toast') assert.equal(b.label, values.label, id);
  }
  const clock = parsed('notice:시계', { time: '03:02', status: '배터리 3%' });
  assert.deepEqual([clock.time, clock.date, clock.status], ['03:02', undefined, '배터리 3%']);
});

test('문구 직접 쓰기는 문법을 깨는 입력을 넣지 않는다', () => {
  assert.equal(puzzleCopyLines('paper:postit', {}), null);
  assert.equal(puzzleCopyLines('paper:postit', { yellow: '# 장면처럼 읽힘' }), null);
  assert.equal(puzzleCopyLines('paper:postit', { title: '노랑', yellow: '가' }), null);
  assert.equal(puzzleCopyLines('paper:postit', { yellow: Array(13).fill('가').join('\n') }), null);
  assert.equal(puzzleCopyLines('paper:poster', { title: '제목]', lines: '가' }), null);
  assert.equal(puzzleCopyLines('paper:poster', { title: '제목', lines: '? 선택지처럼' }), null);
  assert.equal(puzzleCopyLines('fx:warning', { text: '두 줄\n경고' }), null);
  assert.equal(puzzleCopyLines('notice:푸시', { label: '앱|이름', text: '가' }), null);
  assert.equal(puzzleCopyLines('notice:위젯', { label: '1:02', text: '가' }), null);
  assert.equal(puzzleCopyLines('notice:시계', { time: '25:00' }), null);
  assert.equal(puzzleCopyLines('notice:기본', { text: '  ' }), null);
});
