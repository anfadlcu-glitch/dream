import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialPublishGenres, isDefiniteWriteRejection, validWorkId, verifiedWorkUrl } from '../js/editor/views/publication-state.js';

test('처음 발행할 때만 원고의 유효한 장르를 다섯 개까지 중복 없이 가져옴', () => {
  const meta = { genres: [' 공포 ', '추리·미스터리', '공포', '없는 장르', '일상', '판타지', '로맨스', 'SF', null] };
  assert.deepEqual(initialPublishGenres({}, meta), ['공포', '추리·미스터리', '일상', '판타지', '로맨스']);
  assert.deepEqual(initialPublishGenres({ genres: [] }, meta), []);
  assert.deepEqual(initialPublishGenres({ genres: ['GL'] }, meta), ['GL']);
  assert.deepEqual(initialPublishGenres({ remoteId: 'old' }, meta), []);
  assert.deepEqual(initialPublishGenres({}, meta, { genres: ['BL'] }), ['BL']);
});

test('서버 작품 주소는 UUID만 받으며 GitHub Pages 저장소 경로를 보존함', () => {
  const id = '4e60c93e-6225-4cb3-bf17-6562905ba32b';
  assert.equal(validWorkId(id), true);
  assert.equal(verifiedWorkUrl(id, 'https://anfadlcu-glitch.github.io/dream/editor.html?id=draft#publish'),
    `https://anfadlcu-glitch.github.io/dream/work.html?id=${id}`);
  for (const fake of [null, '../bad', '1&next=https://example.com']) {
    assert.equal(verifiedWorkUrl(fake, 'https://example.com/'), null);
  }
});

test('명확히 거절된 경우와 성공했지만 응답이 끊겼을 수 있는 경우가 다름', () => {
  assert.equal(isDefiniteWriteRejection({ code: '42501' }), true);
  assert.equal(isDefiniteWriteRejection({ code: '23514' }), true);
  assert.equal(isDefiniteWriteRejection(new Error('Failed to fetch')), false);
  assert.equal(isDefiniteWriteRejection({ code: 'PGRST000' }), false);
});
