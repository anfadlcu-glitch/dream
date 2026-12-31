import { draftFromPlain } from '../engine/plain-prose.js';
import { prepareStory } from '../engine/story.js?v=stg19';
import { randomWorkId } from './model.js?v=stg19';
import { listWorks, loadWork, saveWork } from './works.js?v=stg19';
import { studioEditKey } from './studio.js?v=stg19';

const linkKey = (id) => `editor:publish:${id}`;
const pauseKey = (id) => `editor:paused-publication:${id}`;

export function wasPausedHere(store, work) {
  return work?.visibility === 'private' && Boolean(work.updated_at) &&
    store.get(pauseKey(work.id)) === work.updated_at;
}

export function forgetPause(store, id) { store.remove(pauseKey(id)); }

/** Existing private visibility and password endpoint are enough to hide a work; never delete the work or its cover. */
export async function pausePublication(api, store, id, userId, expectedRevision = null) {
  const current = await api.getOwnWorkStatus(id, userId);
  if (!current?.updated_at) throw new Error('내 작품을 찾지 못했어요. 목록을 새로고침해 주세요.');
  if (expectedRevision && current.updated_at !== expectedRevision) throw new Error('다른 곳에서 작품 상태가 바뀌었어요. 최신 원고를 열어 주세요.');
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

export const publicationLink = (store, id) => store.get(linkKey(id), {});
export const isArchivedPublicationDraft = (store, id) => publicationLink(store, id).archived === true;

// A previously opened revision may keep its unpublished edits. A changed or
// legacy/unknown revision must not silently overwrite the newer published work.
export function publicationNeedsSync(link, remote) {
  return Boolean(remote?.id && (link?.archived === true ||
    (remote.updated_at && link?.baseRevision !== remote.updated_at)));
}

/** Edit the latest publication. When a device's linked draft is stale, keep it
 * intact as a local backup and open a new linked draft. Even another open tab
 * can only write its old draft ID, not the new one. */
export function openPublicationDraft(store, remote) {
  const { story, errors } = prepareStory(remote?.story);
  if (!story || !remote.id) throw new Error(errors?.[0] || '발행 원고를 읽을 수 없어요.');
  if (!store.isPersistent()) throw new Error('이 브라우저에 원고를 저장할 수 없어요. 기본 브라우저에서 다시 열어 주세요.');
  const original = story.meta.id;
  const savedIds = new Set(listWorks(store).map(({ id }) => id));
  const writeDraft = (id) => store.get(`write:doc:${id}`);
  const active = [...new Set([original, ...savedIds])].filter(id => {
    const link = publicationLink(store, id);
    return link.remoteId === remote.id && !link.archived && (loadWork(store, id) || typeof writeDraft(id)?.text === 'string');
  });
  const linked = active.find(id => !publicationNeedsSync(publicationLink(store, id), remote)) ?? active[0];
  const stale = linked && publicationNeedsSync(publicationLink(store, linked), remote);
  const occupied = (id) => savedIds.has(id) || loadWork(store, id) || writeDraft(id)
    || store.get(linkKey(id)) || store.get(studioEditKey(id));
  let id = stale ? null : linked ?? original;
  if (!id || (!linked && occupied(id))) {
    do { id = randomWorkId(); } while (occupied(id));
  }
  const localLink = publicationLink(store, linked ?? id);
  const write = writeDraft(id);
  const local = loadWork(store, id);
  const freshStory = { ...story, meta: { ...story.meta, id } };
  if (!local && (!saveWork(store, freshStory) || !store.isPersistent())) {
    throw new Error('최신 원고를 저장할 공간이 부족해요. 이전 원고는 그대로 남아 있어요.');
  }
  const plain = !write && !store.get(studioEditKey(id)) && draftFromPlain(local ?? freshStory);
  if (plain && !store.set(`write:doc:${id}`, plain)) {
    throw new Error('일반 글을 저장할 공간이 부족해요. 이전 원고는 그대로 남아 있어요.');
  }
  const paused = wasPausedHere(store, remote);
  // The same remote revision may have locally saved, not-yet-published form
  // edits. Keep them with the same draft; a new revision must hydrate from the
  // server instead. Visibility and password state are always handled below.
  const sameRevision = Boolean(linked && !stale && remote.updated_at && localLink.baseRevision === remote.updated_at);
  const preference = (name, published) => sameRevision && localLink[name] !== undefined
    ? localLink[name] : published;
  const link = {
    ...localLink, archived: false,
    remoteId: remote.id, baseRevision: remote.updated_at ?? localLink.baseRevision ?? null,
    visibility: remote.visibility, hadPassword: remote.visibility === 'private' && !paused && localLink.hadPassword === true,
    passwordPending: false, pendingInsert: false,
    format: preference('format', remote.format), genres: preference('genres', remote.genres),
    coverPath: preference('coverPath', remote.cover_path), coverSource: preference('coverSource', remote.cover_source),
    appearance: preference('appearance', remote.appearance), links: preference('links', remote.links ?? []),
    commentsOff: preference('commentsOff', remote.comments_off === true),
    installmentMode: preference('installmentMode', story.meta.installmentMode),
    readingMode: preference('readingMode', story.meta.readingMode),
  };
  // The latest copy must be safely saved before retiring any old link.
  if (!store.set(linkKey(id), link) || !store.isPersistent()) throw new Error('발행 연결을 보관할 공간이 부족해요. 원고를 열지 않았어요.');
  let archived = false;
  for (const oldId of active.filter(oldId => oldId !== id)) {
    const old = publicationLink(store, oldId);
    // A legacy raw-only draft may not be on the local list. Make the preserved
    // copy discoverable before retiring its publication link.
    if (!listWorks(store).some(w => w.id === oldId)) {
      const title = loadWork(store, oldId)?.meta?.title ?? writeDraft(oldId)?.meta?.title ?? story.meta.title;
      if (!store.set('editor:works', [...listWorks(store), { id: oldId, title, updatedAt: 0 }])) throw new Error('이전 원고를 목록에 보관하지 못했어요.');
    }
    if (!store.set(linkKey(oldId), { ...old, archived: true })) {
      // Do not open a partially linked copy. The previous manuscripts still exist.
      throw new Error('이전 원고를 보관하지 못했어요. 저장 공간을 확인하고 다시 시도해 주세요.');
    }
    archived = true;
  }
  return `write.html?id=${encodeURIComponent(id)}${archived ? '&synced=1' : ''}`;
}
