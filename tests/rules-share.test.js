import test from 'node:test';
import assert from 'node:assert/strict';
import { wrapRulesLine } from '../js/reader/card-image.js';
import { RULES_WORK_ID, pickShareableRules } from '../js/platform/rules-share.js';

const poster = {
  type: 'poster', title: '지하 3층 유실물 보관소 야간 근무 수칙',
  lines: ['1. *열지 마십시오*.', '2) 라디오를 끄십시오.', '3. 불을 비추지 마십시오.', '4. 지시에 따르십시오.'],
};
const story = { scenes: { s_apply: { blocks: [poster] }, later: { blocks: [{ ...poster, lines: ['1. 결말 스포일러'] }] } },
  endings: { x: { title: '결말 스포일러' } } };
const work = { id: RULES_WORK_ID, visibility: 'public' };

test('실제 게시 작품의 초반 안내문 네 줄만 추출하고 강조 구문은 제거', () => {
  const chosen = pickShareableRules(work, story);
  assert.equal(chosen.poster, poster);
  assert.deepEqual(chosen.rules, ['열지 마십시오.', '라디오를 끄십시오.', '불을 비추지 마십시오.', '지시에 따르십시오.']);
  assert.doesNotMatch(JSON.stringify(chosen), /결말 스포일러/);
});

test('비공개·블라인드·다른 작품이나 원문과 다른 블록에서는 노출하지 않음', () => {
  for (const w of [{ ...work, visibility: 'private' }, { ...work, blinded: true }, { ...work, id: 'other' }, null]) {
    assert.equal(pickShareableRules(w, story), null);
  }
  assert.equal(pickShareableRules(work, { scenes: { other: story.scenes.s_apply } }), null);
  assert.equal(pickShareableRules(work, { scenes: { s_apply: { blocks: [{ ...poster, lines: ['1. x'] }] } } }), null);
});

test('공유 이미지가 한국어 어절을 줄 끝에서 쪼개지 않음', () => {
  assert.deepEqual(wrapRulesLine('열지 마십시오.', 6, (s) => s.length), ['열지', '마십시오.']);
  assert.deepEqual(wrapRulesLine('너무긴단일어절', 4, (s) => s.length), ['너무긴단', '일어절']);
});
