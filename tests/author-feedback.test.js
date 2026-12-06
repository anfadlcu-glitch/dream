import test from 'node:test';
import assert from 'node:assert/strict';

test('author comment requests require sign-in and scope the relation before sorting and paging', async () => {
  const calls = [];
  let current = null;
  const chain = {
    select(columns) { calls.push(['select', columns]); return this; },
    eq(...args) { calls.push(['eq', ...args]); return this; },
    order(column) { calls.push(['order', column]); return this; },
    range(...args) { calls.push(['range', ...args]); return Promise.resolve({data: [], error: null}); },
  };
  globalThis.supabase = { createClient: () => ({
    auth: { getSession: async () => ({data:{session:current}}) },
    from(table) { calls.push(['table', table]); return chain; },
  }) };
  try {
    const api = await import('../js/platform/api.js?author-feedback-test');
    await assert.rejects(api.listReceivedComments(), /로그인한 작가/);
    assert.deepEqual(calls, []);
    current = {user:{id:'active-author'}};
    await api.listReceivedComments({workId:'picked-work',page:1});
    assert.equal(calls[0][1], 'comments');
    assert.match(calls[1][1], /work:works!comments_work_id_fkey!inner/);
    assert.doesNotMatch(calls[1][1], /(?:^|,\s*)user_id\b/);
    assert.deepEqual(calls.slice(2), [
      ['eq','work.author_id','active-author'], ['eq','work_id','picked-work'],
      ['order','created_at'], ['order','id'], ['range',16,32],
    ]);
    calls.length = 0;
    await api.cheerInbox({page:0});
    assert.equal(calls[0][1],'cheer_notes');
    assert.doesNotMatch(calls[1][1], /sender_id|user_id/);
    assert.deepEqual(calls.at(-1),['range',0,16]);
  } finally { delete globalThis.supabase; }
});
