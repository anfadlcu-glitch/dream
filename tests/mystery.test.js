// 추리게임 사건 파일: 방·단서·진술이 서로 맞게 이어져 있는지 (사건을 새로 만들 때도 이 검사가 지켜 줘요)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CASES } from '../js/mystery/cases/index.js';
import { hasPressEvidence, reportState } from '../js/mystery/progression.js';

for (const [id, load] of Object.entries(CASES)) {
  test(`사건 ${id}: 방·단서·진술·조서가 서로 맞아요`, async () => {
    const C = (await load()).default;
    assert.equal(C.id, id);
    const clueIds = new Set(Object.keys(C.clues));
    const floorRooms = C.floors.flatMap((f) => [...f.rooms, ...(f.sticker ?? [])].map((r) => r.id));
    assert.deepEqual(new Set(floorRooms), new Set(Object.keys(C.rooms)), '도면의 방(스티커 포함)과 방 설명이 같아야 해요');
    if (C.startRoom) assert.ok(floorRooms.includes(C.startRoom), '시작 방이 도면에 있어요');
    for (const c of C.startClues) assert.ok(clueIds.has(c), `시작 단서 ${c}`);
    for (const [rid, room] of Object.entries(C.rooms)) for (const c of room.clues) assert.ok(clueIds.has(c), `${rid}의 단서 ${c}`);
    const lines = C.suspects.flatMap((p) => p.statements);
    assert.equal(new Set(lines.map((l) => l.id)).size, lines.length, '진술 id는 겹치면 안 돼요');
    for (const l of lines.filter((x) => x.lie)) {
      assert.ok(Object.keys(l.lie.evidence).length && l.lie.reply, `${l.id}: 거짓말엔 단서와 대답`);
      for (const evidence of Object.keys(l.lie.evidence)) {
        assert.ok(clueIds.has(evidence), `${l.id}: 존재하는 단서 ${evidence}`);
        assert.ok(hasPressEvidence(l.lie, C.clues[evidence].chip, C.clues, new Set([evidence])));
        assert.ok(!hasPressEvidence(l.lie, C.clues[evidence].chip, C.clues, new Set()));
      }
      if (l.lie.clue) assert.ok(clueIds.has(l.lie.clue), `${l.id}의 보상 단서 ${l.lie.clue}`);
    }
    for (const l of lines) if (l.clue) assert.ok(clueIds.has(l.clue), `${l.id}의 진술 단서 ${l.clue}`);
    for (const p of C.suspects) {
      const own = new Set(p.statements.map((x) => x.id));
      const qs = new Set((p.questions ?? []).map((q) => q.id));
      assert.ok(p.statements.some((x) => x.open), `${p.id}: 처음부터 보이는 진술이 하나는 있어야`);
      for (const q of p.questions ?? []) {
        assert.ok(own.has(q.unlocks), `${q.id}가 여는 진술 ${q.unlocks}`);
        if (q.after) assert.ok(qs.has(q.after), `${q.id}의 앞 질문 ${q.after}`);
      }
      for (const x of p.statements) assert.ok(x.open || (p.questions ?? []).some((q) => q.unlocks === x.id), `${x.id}: 열 방법이 있어야`);
    }
    for (const r of C.recipes ?? []) for (const c of [...r.pair, r.result]) assert.ok(clueIds.has(c), `조합 단서 ${c}`);
    if (C.doubt) {
      for (const c of C.doubt.unlockClues) assert.ok(clueIds.has(c), `도면 의심 단서 ${c}`);
      assert.ok(C.rooms[C.doubt.reveal], '도면 의심으로 드러나는 방');
      assert.ok(C.floors.find((f) => f.id === C.doubt.floor)?.sticker?.length, '스티커가 붙은 층');
    }
    if (C.timeline) {
      const places = new Set(C.timeline.places.map((x) => x.id));
      for (const [sid, want] of Object.entries(C.timeline.answer)) {
        assert.ok(C.suspects.some((p) => p.id === sid), `타임라인 용의자 ${sid}`);
        for (const [slot, place] of Object.entries(want)) assert.ok(Number(slot) < C.timeline.slots.length && places.has(place), `타임라인 ${sid}[${slot}]`);
      }
    }
    const stmtIds = new Set(lines.map((l) => l.id));
    for (const q of C.report) {
      assert.ok(q.answers.length, `조서 ${q.id}`);
      for (const k of q.unlock ?? []) {
        const [kind, ref] = k.split(':');
        assert.ok(kind === 'clue' ? clueIds.has(ref) : kind === 'broken' ? stmtIds.has(ref) && lines.find((l) => l.id === ref).lie : false, `조서 ${q.id} 열림 조건 ${k}`);
      }
    }
    if (C.reportSeal) {
      assert.ok(C.reportSeal.clues <= clueIds.size && C.reportSeal.broken <= lines.filter((l) => l.lie).length, '봉인 조건은 해낼 수 있는 만큼');
      assert.ok(C.reportSeal.submits >= 1 && C.failed?.title, '제출 기회와 실패 결말');
    }
    for (const room of C.floors.flatMap((f) => [...f.rooms, ...(f.sticker ?? [])])) {
      const [x, y, w, h] = room.rect;
      assert.ok(x >= 0 && y >= 0 && x + w <= 420 && y + h <= 355, `${room.id}는 도면(420×355) 안에`);
    }
  });
}

const C043 = (await CASES['043']()).default;
const lie = (id) => C043.suspects.flatMap((p) => p.statements).find((line) => line.id === id).lie;

test('확보한 단서 칩과 완전한 별칭만 추궁 근거가 된다', () => {
  const matches = (id, word, ...clues) => hasPressEvidence(lie(id), word, C043.clues, new Set(clues));
  assert.equal(matches('han_s3', '정', 'blackout'), false);
  assert.equal(matches('han_s3', '정전', 'autopsy'), false);
  assert.equal(matches('han_s3', '#정전(10:15)', 'blackout'), true);
  assert.equal(matches('han_s3', ' ２２：１５ ', 'blackout'), true);
  assert.equal(matches('yoon_s2', '한도현:10시30분퇴실', 'han_testimony'), true);
  assert.equal(matches('shin_s3', '2층 비밀 욕실', 'f1_pipe', 'water_noise'), false);
  assert.equal(matches('shin_s3', '2층 비밀 욕실', 'hidden_bath'), true);
  assert.equal(matches('yoon_s3', '무출혈 질식', 'autopsy'), false);
});

test('추궁 소진: 돌파 미달이면 재시작, 단서만 빠지면 추가 조사, 준비되면 제출', () => {
  const st = { left: 0, submitsLeft: 3, over: false, broken: new Set(['han_s3', 'han_s2']),
    clues: new Set(['autopsy', 'blackout', 'study_clock', 'study_safe', 'storage_blood', 'gallery_frame']) };
  assert.equal(reportState(C043, st).recovery, 'restart');
  st.broken.add('baek_s2');
  assert.equal(reportState(C043, st).recovery, 'investigate');
  st.clues.add('hidden_bath');
  assert.equal(reportState(C043, st).ready, true);
  assert.equal(reportState(C043, st).recovery, 'submit');
  st.submitsLeft = 0;
  assert.equal(reportState(C043, st).ready, false);
  assert.equal(reportState(C043, st).recovery, null);
});
