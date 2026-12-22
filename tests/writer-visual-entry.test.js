import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { libraryItems } from '../js/editor/write/effect-library.js';
import { boardUnits, insertBoardBlock, changeBoardSource } from '../js/editor/write/block-board.js';
import { openVisualAfterInsert, visualBlockTitle } from '../js/editor/write/visual-blocks.js';
import { readDmSource } from '../js/editor/write/dm-visual.js';
import { readLiveSource } from '../js/editor/write/live-visual.js';
import { readGuildSource } from '../js/editor/write/guild-visual.js';
import { readAlertSource, writeAlertSource } from '../js/editor/write/alert-visual.js';

test('제목이 없는 DM·서버 채팅·방송도 원문 대신 시각 편집 모델로 열린다', () => {
  assert.ok(readDmSource('[DM]\n  @나: 잘 자'));
  assert.ok(readGuildSource('[디코]\n  나: 잘 자'));
  assert.ok(readLiveSource('[방송]\n  나: 잘 자'));
});

test('선택한 채팅·게시판·방송·종이 양식은 새 원고에서 추가한 블록을 곧바로 편집할 수 있다', () => {
  for (const term of ['입금 확인','앱 푸시 알림','토스트 알림','시간 위젯','중고거래','배달 주문','DM 쪽지','익명게시판','게임 방송','X 타임라인','카톡 알림','서버 채팅','서류','여권 도장','3D 종이','실시간 게시판','전화 수신','학교게시판']) {
    const actionable = libraryItems('home', term).filter(item => openVisualAfterInsert(item, 'form', false));
    assert.ok(actionable.length, term);
    for (const item of actionable) {
      assert.equal(openVisualAfterInsert(item, 'form', true), false);
      for (const form of item.forms) {
        const source = insertBoardBlock('', 0, form.lines.join('\n'));
        const unit = boardUnits(parseStory(source.text), source.text).find(u => u.start === source.begin);
        assert.ok(unit && visualBlockTitle(unit), form.label);
      }
    }
  }
});

test('카톡 시각 편집으로 바꾼 알림만 적용하고 다음 지문은 보존한다', () => {
  const original = '[알림: 카톡] 은우 | 확인해 줘 | 17:05\n\n다음 장면.';
  const parsed = parseStory(original);
  const unit = boardUnits(parsed, original)[0];
  const write = (change) => writeAlertSource({ ...readAlertSource(unit.raw), ...change, dirty: true });
  const after = write({ label: '켄마', text: '어디야?', time: '7:05' });
  const edit = changeBoardSource(parsed, original, unit, after);
  assert.equal(edit.text, '[알림: 카톡] 켄마 | 어디야? | 07:05\n\n다음 장면.');
  assert.equal(write({ text: '' }), null);
  assert.equal(write({ time: '27:05' }), null);
  assert.equal(write({ time: '' }), '[알림: 카톡] 은우 | 확인해 줘');
  assert.equal(writeAlertSource(readAlertSource('[알림: 카카오톡]  은우|안녕')), '[알림: 카카오톡]  은우|안녕');
});

test('기본 시스템창·경고창도 넣으면 바로 고치는 화면이 열려요', () => {
  for (const id of ['notice:기본', 'notice:경고']) assert.equal(openVisualAfterInsert({ id }, 'form', false), true);
});
