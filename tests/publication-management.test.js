import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStorage } from '../js/engine/storage.js';
import { parseStory } from '../js/editor/parser.js';
import { loadWork, saveWork, listWorks } from '../js/editor/works.js';
import { forgetPause, openOwnedPublicationDraft, openPublicationDraft, pausePublication, wasPausedHere, publicationNeedsSync } from '../js/editor/publication-management.js';
import { studioEditKey } from '../js/editor/studio.js';

const id = 'd9e98ff8-12ea-4c56-9b53-d7586eea0c79';
const fresh = () => createStorage({backend: {
  data: new Map(),
  getItem(key) { return this.data.get(key) ?? null; }, setItem(key, val) { this.data.set(key, val); },
  removeItem(key) { this.data.delete(key); },
}});
const remote = () => ({ id, visibility: 'public', format:'interactive', updated_at: 'before',
  story: parseStory('# 열람실\n아직 문이 열려 있다.\n\n[엔딩: 귀가]', { id: 'draft_a' }).story,
  cover_path:'cover.webp', comments_off: true,
});

test('발행 취소는 원고, 표지, 주소를 바꾸거나 삭제하지 않고 독자 접근만 막는다', async () => {
  const store = fresh();
  const work = remote();
  const calls = [];
  const result = await pausePublication({
    getOwnWorkStatus: async (workId, owner) => { calls.push(['status', workId, owner]); return work; },
    setWorkPassword: async (workId, code) => { calls.push(['password', workId, code]); },
    updateWork: async (workId, patch, compare) => {
      calls.push(['update', workId, patch, compare]);
      return { id, visibility: 'private', updated_at:'after' };
    },
  }, store, id, 'owner');
  assert.deepEqual(calls, [
    ['status', id, 'owner'], ['password', id, ''], ['update', id, { visibility: 'private' }, { userId:'owner', updatedAt:'before' }],
  ]);
  assert.equal(result.cover_path, work.cover_path);
  assert.equal(result.story, work.story);
  assert.equal(wasPausedHere(store, result), true);
  assert.equal(wasPausedHere(store, { ...result, updated_at: 'newer' }), false);
  forgetPause(store, id);
  assert.equal(wasPausedHere(store, result), false);
});

test('소유권이 없거나 서버 확인이 실패하면 발행 취소를 성공 처리하지 않는다', async () => {
  const store = fresh();
  await assert.rejects(pausePublication({ getOwnWorkStatus: async () => null }, store, id, 'owner'), /작품을 찾지/);
  await assert.rejects(pausePublication({ getOwnWorkStatus: async () => remote(),
    setWorkPassword: async () => {}, updateWork: async () => null }, store, id, 'owner'), /상태가 바뀌었/);
  assert.equal(wasPausedHere(store, { ...remote(), visibility:'private' }), false);
});

test('수정은 기존 초안을 다시 열고, 같은 발행 주소를 연결한다', () => {
  const store = fresh();
  const work = remote();
  assert.equal(openPublicationDraft(store, work), 'write.html?id=draft_a');
  assert.equal(store.get('editor:publish:draft_a').remoteId, id);
  assert.equal(store.get('editor:publish:draft_a').coverPath, 'cover.webp');
  const draft = loadWork(store, 'draft_a');
  draft.meta.title = '미발행 수정 원고';
  saveWork(store, draft);
  assert.equal(openPublicationDraft(store, work), 'write.html?id=draft_a');
  assert.equal(loadWork(store, 'draft_a').meta.title, '미발행 수정 원고');
  store.set('write:doc:draft_a', { text: '쓰던 원고' });
  assert.equal(openPublicationDraft(store, work), 'write.html?id=draft_a');
  store.set(studioEditKey('draft_a'), true);
  assert.equal(openPublicationDraft(store, { ...work, visibility:'private' }), 'write.html?id=draft_a');
  assert.equal(store.get('editor:publish:draft_a').visibility, 'private');
});

const workIdAt = (href) => new URL(href, 'https://example.test/').searchParams.get('id');

test('원고 ID가 같아도 연결을 확인하지 못한 글과 발행 원고는 분리한다', () => {
  for (const flavor of ['studio', 'writer-only', 'another-publication', 'list-only']) {
    const store = fresh();
    const work = remote();
    if (flavor === 'studio') saveWork(store, parseStory('# 내 원고\n발행하지 않은 다른 글.', { id: 'draft_a' }).story);
    if (flavor === 'writer-only') store.set('write:doc:draft_a', { text: '별도로 쓰던 글' });
    if (flavor === 'another-publication') store.set('editor:publish:draft_a', { remoteId: 'another' });
    if (flavor === 'list-only') store.set('editor:works', [{id:'draft_a', title:'기존 목록', updatedAt:1}]);
    const untouched = ['editor:work:draft_a','write:doc:draft_a','editor:publish:draft_a'].map((key) => store.get(key));
    const href = openPublicationDraft(store, work);
    assert.match(href, /^write[.]html[?]id=work-/);
    const copy = workIdAt(href);
    assert.notEqual(copy, 'draft_a');
    assert.equal(loadWork(store, copy).meta.id, copy);
    assert.equal(loadWork(store, copy).meta.title, work.story.meta.title);
    assert.deepEqual(loadWork(store, copy).scenes, work.story.scenes);
    assert.equal(work.story.meta.id, 'draft_a');
    assert.equal(store.get('editor:publish:'+copy).remoteId, id);
    assert.deepEqual(['editor:work:draft_a','write:doc:draft_a','editor:publish:draft_a'].map((key) => store.get(key)), untouched);
    assert.equal(openPublicationDraft(store, work), href, '다음 수정부터는 같은 발행 작품의 전용 초안을 다시 엶');
  }
});

test('기존 버전을 알 수 없는 원고는 보관하고 최신 발행 원고를 연다', () => {
  const store = fresh();
  store.set('write:doc:draft_a', { text:'아직 올리지 않은 수정' });
  store.set('editor:publish:draft_a', { remoteId:id });
  const href = openPublicationDraft(store, remote());
  const next = workIdAt(href);
  assert.notEqual(next, 'draft_a');
  assert.equal(new URL(href, 'https://example.test').searchParams.get('synced'), '1');
  assert.equal(store.get('write:doc:draft_a').text, '아직 올리지 않은 수정');
  assert.equal(store.get('editor:publish:draft_a').archived, true);
  assert.equal(store.get('editor:publish:'+next).baseRevision, 'before');
  assert.ok(listWorks(store).some(w => w.id === 'draft_a'));
  assert.equal(openPublicationDraft(store, remote()), 'write.html?id='+next);
});


test('작품 상세에서 수정할 때 정확한 발행 ID와 소유자를 다시 확인하고 기존 원고를 유지한다', async () => {
  const store = fresh();
  const work = { ...remote(), author_id: 'owner' };
  const fetched = [];
  const api = { getWork: async (requested) => { fetched.push(requested); return work; } };
  const href = await openOwnedPublicationDraft(api, store, id, 'owner');
  assert.equal(href, 'write.html?id=draft_a');
  assert.equal(store.get('editor:publish:draft_a').remoteId, id);
  store.set('write:doc:draft_a', { text: '아직 발행하지 않은 원고' });
  assert.equal(await openOwnedPublicationDraft(api, store, id, 'owner'), href);
  assert.equal(store.get('write:doc:draft_a').text, '아직 발행하지 않은 원고');
  assert.deepEqual(fetched, [id, id]);
});

test('다른 작가의 작품, 바뀐 작품 ID, 조회 실패는 수정 연결을 만들지 않는다', async () => {
  for (const row of [null, { ...remote(), author_id: 'other' }, { ...remote(), id: 'wrong', author_id: 'owner' }]) {
    const store = fresh();
    await assert.rejects(openOwnedPublicationDraft({ getWork: async () => row }, store, id, 'owner'), /내 작품 원고/);
    assert.equal(loadWork(store, 'draft_a'), null);
    assert.equal(store.get('editor:publish:draft_a'), null);
  }
  const store = fresh();
  await assert.rejects(openOwnedPublicationDraft({ getWork: async () => { throw new Error('network'); } }, store, id, 'owner'), /network/);
  assert.equal(loadWork(store, 'draft_a'), null);
});

test('다른 기기에서 공개 원고가 바뀌면 원본 링크를 유지한 최신 사본을 열고 미발행 수정과 타임머신을 보관한다', () => {
 const store=fresh(), first=remote();
 const localId=workIdAt(openPublicationDraft(store,first));
 const draft=loadWork(store,localId);draft.scenes[draft.start].blocks[0].text='내가 수정 중인 문장';
 saveWork(store,draft);store.set('write:doc:'+localId,{text:'내가 수정 중인 원문',meta:{title:'미발행'}});
 store.set(studioEditKey(localId),true);store.set('write:snaps:'+localId,[{text:'이전 문장'}]);
 const second={...first,updated_at:'after',story:parseStory('# 새 버전\n다른 기기에서 공개한 문장.\n\n[엔딩: 귀가]',{id:'other-device-draft'}).story};
 const href=openPublicationDraft(store,second),latest=workIdAt(href);
 assert.notEqual(latest,localId);assert.equal(loadWork(store,latest).scenes[second.story.start].blocks[0].text,'다른 기기에서 공개한 문장.');
 assert.deepEqual(loadWork(store,localId),draft);assert.equal(store.get('write:doc:'+localId).text,'내가 수정 중인 원문');
 assert.equal(store.get('editor:publish:'+localId).archived,true);
 assert.equal(store.get('editor:publish:'+latest).remoteId,id);
 assert.equal(store.get('editor:publish:'+latest).baseRevision,'after');
 assert.equal(store.get('write:doc:'+latest),null);assert.equal(store.get(studioEditKey(latest)),null);
 assert.equal(openPublicationDraft(store,second),'write.html?id='+latest);
 assert.equal(listWorks(store).length,2);
 assert.equal(publicationNeedsSync(store.get('editor:publish:'+localId),second),true);
 assert.equal(publicationNeedsSync(store.get('editor:publish:'+latest),second),false);
});

test('같은 발행 버전의 미발행 수정은 유지하고 오래 열린 탭의 발행은 차단한다', () => {
 const work=remote(), store=fresh();const local=workIdAt(openPublicationDraft(store,work));
 const link=store.get('editor:publish:'+local);
 assert.equal(publicationNeedsSync(link,work),false);
 assert.equal(publicationNeedsSync(link,{...work,updated_at:'after'}),true);
 assert.equal(publicationNeedsSync({remoteId:id},work),true);
 assert.equal(publicationNeedsSync({...link,archived:true},work),true);
});

test('최신 사본 저장 실패 시 기존 원고와 기존 연결을 건드리지 않는다', () => {
 const store=fresh(),work=remote();const local=workIdAt(openPublicationDraft(store,work));const old=loadWork(store,local);
 const failed={...store,set(k,v){ if(k.startsWith('editor:work:')&&k!=='editor:work:'+local)return false;return store.set(k,v);}};
 assert.throws(()=>openPublicationDraft(failed,{...work,updated_at:'new'}),/저장할 공간/);
 assert.deepEqual(loadWork(store,local),old);
 assert.equal(store.get('editor:publish:'+local).archived,false);
});

test('같은 발행 버전에서 폼에 저장한 설정은 유지하고 새 발행 버전에서는 서버 설정으로 교체한다', () => {
  const store = fresh();
  const work = { ...remote(), genres: ['공포'], cover_source: 'self', appearance: 'none', links: [{ label: '전', url: 'https://example.test/prev' }] };
  const current = workIdAt(openPublicationDraft(store, work));
  const key = 'editor:publish:' + current;
  const draft = { genres: ['로맨스'], commentsOff: false, coverSource: 'free', appearance: 'described', links: [], readingMode: 'none', installmentMode: 'standalone' };
  store.set(key, { ...store.get(key), ...draft });
  assert.equal(workIdAt(openPublicationDraft(store, work)), current);
  for (const [name, value] of Object.entries(draft)) assert.deepEqual(store.get(key)[name], value);
  const next = { ...work, updated_at: 'after', genres: ['판타지'], comments_off: true, cover_path: 'new.webp', cover_source: 'ai' };
  const newer = workIdAt(openPublicationDraft(store, next));
  assert.notEqual(newer, current);
  const old = store.get(key), saved = store.get('editor:publish:' + newer);
  assert.equal(old.archived, true);
  for (const [name, value] of Object.entries(draft)) assert.deepEqual(old[name], value);
  assert.deepEqual(saved.genres, ['판타지']);
  assert.equal(saved.commentsOff, true);
  assert.equal(saved.coverPath, 'new.webp');
  assert.equal(saved.coverSource, 'ai');
  assert.equal(saved.remoteId, id);
  assert.equal(saved.baseRevision, 'after');
});
