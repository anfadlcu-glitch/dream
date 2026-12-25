import { draftFromPlain } from '../engine/plain-prose.js';
import { prepareStory } from '../engine/story.js?v=wir1';
import { randomWorkId } from './model.js?v=wir1';
import { listWorks, loadWork, saveWork } from './works.js?v=wir1';
import { studioEditKey } from './studio.js?v=wir1';

const linkKey = (id) => `editor:publish:${id}`;
const pauseKey = (id) => `editor:paused-publication:${id}`;

export function wasPausedHere(store, work) {
  return work?.visibility === 'private' && Boolean(work.updated_at) &&
    store.get(pauseKey(work.id)) === work.updated_at;
}

export function forgetPause(store, id) { store.remove(pauseKey(id)); }

/** Existing private visibility and password endpoint are enough to hide a work; never delete the work or its cover. */
export async function pausePublication(api, store, id, userId) {
  const current = await api.getOwnWorkStatus(id, userId);
  if (!current?.updated_at) throw new Error('내 작품을 찾지 못했어요. 목록을 새로고침해 주세요.');
  // Don't leave an old access code usable when the work switches to private.
  await api.setWorkPassword(id, '');
  const saved = await api.updateWork(id, { visibility: 'private' }, { userId, updatedAt: current.updated_at });
  if (saved?.id !== id || saved.visibility !== 'private' || !saved.updated_at) {
    throw new Error('다른 곳에서 작품 상태가 바뀌었어요. 새로고침해서 다시 확인해 주세요.');
  }
  store.set(pauseKey(id), saved.updated_at);
  return { ...current, ...saved };
}

/** Re-check ownership and fetch the current publication before opening its local draft. */
export async function openOwnedPublicationDraft(api, store, id, userId) {
  if (!id || !userId) throw new Error('내 작품 원고를 불러오지 못했어요.');
  const remote = await api.getWork(id);
  if (!remote || remote.id !== id || remote.author_id !== userId) {
    throw new Error('내 작품 원고를 불러오지 못했어요.');
  }
  return openPublicationDraft(store, remote);
}

/** Edit the linked local draft when present; otherwise bring down the exact published draft once. */
export function openPublicationDraft(store, remote) {
  const { story, errors } = prepareStory(remote?.story);
  if (!story || !remote.id) throw new Error(errors?.[0] || '발행 원고를 읽을 수 없어요.');
  if (!store.isPersistent()) throw new Error('이 브라우저에 원고를 저장할 수 없어요. 기본 브라우저에서 다시 열어 주세요.');
  const original = story.meta.id;
  const savedIds = new Set(listWorks(store).map(({ id }) => id));
  const writeDraft = (id) => store.get(`write:doc:${id}`);
  const linked = [original, ...savedIds].find((id) =>
    store.get(linkKey(id))?.remoteId === remote.id && (loadWork(store, id) || typeof writeDraft(id)?.text === 'string'));
  const occupied = (id) => savedIds.has(id) || loadWork(store, id) || writeDraft(id)
    || store.get(linkKey(id)) || store.get(studioEditKey(id));
  let id = linked ?? original;
  // Local IDs can be shared by different JSON exports. Only a confirmed matching
  // publication link can reuse a local draft; an unlinked file is not ours to bind.
  if (!linked && occupied(id)) {
    do { id = randomWorkId(); } while (occupied(id));
  }
  const localLink = store.get(linkKey(id), {});
  const write = writeDraft(id);
  const local = loadWork(store, id);
  if (!local && !saveWork(store, { ...story, meta: { ...story.meta, id } })) {
    throw new Error('원고를 보관할 공간이 부족해요. 브라우저 저장 공간을 확인해 주세요.');
  }
  const plain = !write && !store.get(studioEditKey(id)) && draftFromPlain(local ?? story);
  if (plain) {
    plain.meta.id = id;
    if (!store.set(`write:doc:${id}`, plain)) throw new Error('일반 글을 저장할 공간이 부족해요.');
  }
  // If a block copy is already marked, never redirect to a stale text copy.
  const paused = wasPausedHere(store, remote);
  const link = {
    ...localLink,
    remoteId: remote.id, visibility: remote.visibility, hadPassword: remote.visibility === 'private' && !paused && localLink.hadPassword === true,
    passwordPending: false, pendingInsert: false,
    format: remote.format, genres: remote.genres, coverPath: remote.cover_path, coverSource: remote.cover_source,
    appearance: remote.appearance, links: remote.links ?? [], commentsOff: remote.comments_off === true,
  };
  if (!store.set(linkKey(id), link)) throw new Error('발행 연결을 보관할 공간이 부족해요. 원고를 열지 않았어요.');
  return `write.html?id=${encodeURIComponent(id)}`;
}
