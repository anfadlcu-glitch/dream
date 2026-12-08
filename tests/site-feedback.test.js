import { test } from 'node:test';
import assert from 'node:assert/strict';
import { feedbackAvailable, sendSiteFeedback, validateFeedback } from '../js/platform/site-feedback.js';

test('익명 피드백은 공백만 있는 글이나 범위를 벗어난 글을 전송하지 않는다', () => {
  assert.equal(validateFeedback('   ').body, '');
  assert.ok(validateFeedback(' 짧은 글 ').error);
  assert.equal(validateFeedback(' 불편한 점을 여기 적어볼게요. ').body, '불편한 점을 여기 적어볼게요.');
  assert.ok(validateFeedback('가'.repeat(1001)).error);
});
test('세션 토큰·쿠키 없이 내용과 재시도 키만 보낸다', async () => {
  const id = '9d41f9f1-656b-47be-b964-e78c93fde526';
  await sendSiteFeedback(id, '   글쓰기에 작은 개선점이 있어요. ', async (url, options) => {
    assert.match(url, /\/rpc\/dream_submit_feedback$/);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'no-referrer');
    assert.deepEqual(Object.keys(options.headers).sort(), ['Content-Type', 'apikey']);
    assert.deepEqual(JSON.parse(options.body), { p_id:id, p_body:'글쓰기에 작은 개선점이 있어요.' });
    return { ok:true };
  });
});
test('백엔드 연결 공개 상태가 확인될 때만 버튼을 열며, 과부하 오류를 알려준다', async () => {
  assert.equal(await feedbackAvailable(async () => ({ ok: true, json: async () => true })), true);
  assert.equal(await feedbackAvailable(async () => ({ ok: false, json: async () => ({ code:'PGRST202' }) })), false);
  assert.equal(await feedbackAvailable(async () => { throw new TypeError(); }), false);
  await assert.rejects(sendSiteFeedback('test','글쓰기에 작은 개선점이 있어요.', async () => ({
    ok:false, json:async () => ({ message:'DREAM_FEEDBACK_RATE' }),
  })),/1분 뒤/);
});
