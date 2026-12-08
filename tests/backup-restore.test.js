import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseReplacement, publishedReplacement, readReplacementFile } from '../js/editor/backup-restore.js';

test('동일 작품 JSON을 BOM과 .json.txt여도 읽고, 다른 작품 또는 압축 파일은 거부', async () => {
  const data = { meta: { id: 'nekoma' }, scenes: { sample: { blocks: [] } } };
  assert.deepEqual(parseReplacement(await readReplacementFile({
    name: 'backup.json.txt', size: 100, text: async () => '\uFEFF' + JSON.stringify(data),
  }), 'nekoma'), data);
  assert.throws(() => parseReplacement(JSON.stringify(data), 'other'), /ID가 달라/);
  assert.throws(() => parseReplacement('PK', 'nekoma'), /압축 파일이면 먼저 풀고/);
});

test('발행본 가져오기는 소유자가 맞고 같은 작품일 때만 기기용 원고를 만들며 서버와 저장소를 쓰지 않음', async () => {
  const api = {
    getUser: async () => ({ id: 'owner' }),
    getWork: async () => ({ id: 'public-id', author_id: 'owner', updated_at: 't', story: { meta: {id:'remote-draft'}, scenes: {} } }),
    findOwnDraftPublications: async () => [{ id: 'public-id' }],
  };
  const linked = { get: () => ({ remoteId: 'public-id' }) };
  assert.equal((await publishedReplacement(api, linked, 'device-draft')).story.meta.id,'device-draft');
  await assert.rejects(publishedReplacement(api, { get: () => null }, 'not-matching'), /찾지 못했어요/);
  await assert.rejects(publishedReplacement({ ...api, getUser: async () => ({ id: 'visitor' }) }, linked, 'device-draft'), /찾지 못했어요/);
  await assert.rejects(publishedReplacement({ ...api, getUser: async () => null }, linked, 'device-draft'), /로그인/);
  await assert.rejects(publishedReplacement({ ...api, findOwnDraftPublications: async () => [{ id:'a' },{id:'b'}] }, { get: () => null }, 'device-draft'), /하나로 확인/);
  assert.equal((await publishedReplacement(api, { get: () => null }, 'remote-draft')).story.meta.id, 'remote-draft');
});
