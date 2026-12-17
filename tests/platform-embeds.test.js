import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getWork, listComments, friendlyError } from '../js/platform/api.js';

test('작품과 댓글에서 각각 작성자 관계를 명시하고 응답 별칭은 그대로 둔다', async () => {
  const requests = [];
  const result = { id: '111', author: { nickname: '작가' } };
  globalThis.supabase = { createClient: () => ({
    from(table) {
      return { select(columns) {
        requests.push([table, columns]);
        return {
          eq() { return this; },
          order() { return this; },
          async maybeSingle() { return { data: result }; },
          async range() { return { data: [result] }; },
        };
      } };
    },
  }) };
  try {
    assert.equal((await getWork('111')).author.nickname, '작가');
    assert.equal((await listComments('111'))[0].author.nickname, '작가');
    assert.deepEqual(requests, [
      ['works','*, author:profiles!works_author_id_fkey(nickname)'],
      ['comments','id, body, created_at, user_id, author:profiles!comments_user_id_fkey(nickname), anonymous_nickname'],
    ]);
    assert.match(friendlyError({code:'PGRST201',message:'multiple relationships'}), /작품 정보를/);
  } finally {
    delete globalThis.supabase;
  }
});
