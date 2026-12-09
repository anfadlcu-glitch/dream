// 추리게임 사건 파일: 방·단서·진술이 서로 맞게 이어져 있는지 (사건을 새로 만들 때도 이 검사가 지켜 줘요)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CASES } from '../js/mystery/cases/index.js';

for (const [id, load] of Object.entries(CASES)) {
  test(`사건 ${id}: 방·단서·진술·조서가 서로 맞아요`, async () => {
    const C = (await load()).default;
    assert.equal(C.id, id);
    const clueIds = new Set(Object.keys(C.clues));
    const floorRooms = C.floors.flatMap((f) => f.rooms.map((r) => r.id));
    assert.deepEqual(new Set(floorRooms), new Set(Object.keys(C.rooms)), '도면의 방과 방 설명이 같아야 해요');
    assert.ok(floorRooms.includes(C.startRoom), '시작 방이 도면에 있어요');
    for (const c of C.startClues) assert.ok(clueIds.has(c), `시작 단서 ${c}`);
    for (const [rid, room] of Object.entries(C.rooms)) for (const c of room.clues) assert.ok(clueIds.has(c), `${rid}의 단서 ${c}`);
    const lines = C.suspects.flatMap((p) => p.statements);
    assert.equal(new Set(lines.map((l) => l.id)).size, lines.length, '진술 id는 겹치면 안 돼요');
    for (const l of lines.filter((x) => x.lie)) {
      assert.ok(l.lie.keywords.length && l.lie.reply, `${l.id}: 거짓말엔 키워드와 대답`);
      if (l.lie.clue) assert.ok(clueIds.has(l.lie.clue), `${l.id}의 보상 단서 ${l.lie.clue}`);
    }
    for (const q of C.report) assert.ok(q.answers.length && q.hint, `조서 ${q.id}`);
    for (const room of C.floors.flatMap((f) => f.rooms)) {
      const [x, y, w, h] = room.rect;
      assert.ok(x >= 0 && y >= 0 && x + w <= 420 && y + h <= 355, `${room.id}는 도면(420×355) 안에`);
    }
  });
}
