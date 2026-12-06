import { prepareStory } from '../engine/story.js';
import { listWorks, loadWork, saveWork } from './works.js';
import { studioEditKey } from './studio.js';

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

/** Edit the linked local draft when present; otherwise bring down the exact published draft once. */
export function openPublicationDraft(store, remote) {
  const { story, errors } = prepareStory(remote?.story);
  if (!story || !remote.id) throw new Error(errors?.[0] || '발행 원고를 읽을 수 없어요.');
  const original = story.meta.id;
  const linked = [original, ...listWorks(store).map(({ id }) => id)]
    .find((id) => store.get(linkKey(id), {}).remoteId === remote.id && loadWork(store, id));
  const id = linked ?? original;
  const localLink = store.get(linkKey(id), {});
  if (localLink.remoteId && localLink.remoteId !== remote.id) {
    throw new Error('이 원고는 이 브라우저에서 다른 발행 작품과 연결돼 있어요. 다른 원고를 덮어쓰지 않았어요.');
  }
  const write = store.get(`write:doc:${id}`);
  const local = loadWork(store, id);
  if (!local && !saveWork(store, story)) throw new Error('원고를 보관할 공간이 부족해요. 브라우저 저장 공간을 확인해 주세요.');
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
  const writing = typeof write?.text === 'string' && !store.get(studioEditKey(id));
  return `${writing ? 'write' : 'editor'}.html?id=${encodeURIComponent(id)}`;
}
