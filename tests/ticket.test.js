import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { ticketColors, ticketInk, ticketLanes, setTicketSourceColors } from '../js/engine/ticket.js';
import { TICKET_EXAMPLE, ticketRowsFromEditor } from '../js/editor/write/ticket-editor.js';
import { boardUnits, changeBoardSource } from '../js/editor/write/block-board.js';

test('티켓 색은 왼쪽·오른쪽 별도로 보존하고, 제목·안내·항목은 그대로 읽는다', () => {
  const source = ['# 시작', ...TICKET_EXAMPLE, '', '다음 문단.'].join('\n');
  const p = parseStory(source);
  assert.deepEqual(p.issues, []);
  const { story, errors } = prepareStory(p.story);
  assert.deepEqual(errors, []);
  const [t, next] = story.scenes[story.start].blocks;
  assert.equal(t.type, 'receipt');
  assert.equal(t.style, 'ticket');
  assert.equal(t.title, '밤의 식물원');
  assert.equal(t.footer, '첫 번째 종이 울리면 입장하세요.');
  assert.equal(t.rows.length, 4);
  assert.deepEqual(ticketLanes(t.rows).stub.map(x => x.value), ['B 07', '019']);
  assert.equal(next.text, '다음 문단.');
  const units = boardUnits(p, source);
  const u = units.find(x => x.type === 'receipt');
  assert.equal(u.label, '티켓');
  assert.equal(u.blocked, false);
  const changed = setTicketSourceColors(u.raw, { left:'#1A2534',right:'#eebf6c' });
  const result = changeBoardSource(p, source, u, changed, 0);
  assert.ok(result);
  const updated = parseStory(result.text);
  assert.deepEqual(updated.issues, []);
  const [newTicket, nextLine] = updated.story.scenes[updated.story.start].blocks;
  assert.deepEqual(newTicket, { ...t, ticketColors:{ left:'#1a2534', right:'#eebf6c' }});
  assert.deepEqual(nextLine, next);
});

test('왼쪽·오른쪽 색을 독립적으로 확인하고 배경 대비에 맞춰 글씨를 고른다', () => {
  assert.deepEqual(ticketColors({ left:'#002432', right:'url(bad)' }), { left:'#002432', right:'#b9c7b6' });
  assert.equal(ticketInk('#002432'), '#ffffff');
  assert.equal(ticketInk('#ffeccc'), '#000000');
  assert.equal(ticketInk('#777777'), '#000000');
  assert.equal(ticketRowsFromEditor('오른쪽 색: #aabbcc'), null);
  assert.deepEqual(ticketRowsFromEditor('일시: 21:30\n좌석: B 07'), [{ label:'일시',value:'21:30' },{ label:'좌석',value:'B 07' }]);
  assert.ok(parseStory('# 시작\n[티켓]\n왼쪽색: invalid').issues.some(x=>x.severity==='error'));
});
