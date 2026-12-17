/**
 * 내 작품 목록 (브라우저에만 저장)
 *
 *   editor:works          → [{ id, title, updatedAt }]  목록
 *   editor:work:<id>      → 작품 JSON
 *
 * 서버가 없어서 이 브라우저에만 남아요. 그래서 '백업' 탭에서 JSON으로 내려받아 두는 게 중요해요.
 */
import { prepareStory } from '../engine/story.js?v=reservation1';
import { randomWorkId } from './model.js?v=menu1';

const LIST = 'editor:works';
const key = (id) => `editor:work:${id}`;

export function listWorks(storage) {
  const list = storage.get(LIST, []);
  return (Array.isArray(list) ? list : [])
    .filter((w) => w && typeof w.id === 'string')
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
}

/** 저장. 브라우저에 진짜 저장되면 true, 메모리에만 남으면 false */
export function saveWork(storage, story, now = Date.now()) {
  const id = story.meta.id;
  const ok = storage.set(key(id), story);
  const list = listWorks(storage).filter((w) => w.id !== id);
  list.push({ id, title: story.meta.title, updatedAt: now });
  storage.set(LIST, list);
  return ok;
}

export function loadWork(storage, id) {
  const story = storage.get(key(id));
  return story && typeof story === 'object' && story.meta ? story : null;
}

export function deleteWork(storage, id) {
  storage.remove(key(id));
  storage.set(LIST, listWorks(storage).filter((w) => w.id !== id));
}

/**
 * JSON(백업 파일)을 새 작품으로 불러오기.
 * 같은 id의 작품이 이미 있으면 덮어쓰지 않고 사본(새 id)으로 만듭니다.
 */
export function importWork(storage, raw, now = Date.now(), { persistentOnly = false } = {}) {
  const result = prepareStory(raw);
  if (!result.story) return { ...result, copied: false };
  const story = result.story;
  // A text draft or its publication link may survive without a Studio JSON copy.
  // Do not activate an existing link when importing a backup as a new draft.
  const occupied = (id) => loadWork(storage, id) || storage.get(`write:doc:${id}`)
    || storage.get(`editor:publish:${id}`) || listWorks(storage).some((w) => w.id === id);
  const copied = Boolean(occupied(story.meta.id));
  if (copied) {
    do { story.meta.id = randomWorkId(); } while (occupied(story.meta.id));
    story.meta.title = `${story.meta.title} (사본)`;
  }
  if (persistentOnly) {
    // The writing entry navigates to another page; a memory-only result would be lost.
    const failed = () => ({ ...result, story: null, copied: false,
      errors: ['이 브라우저에 원고를 저장할 수 없어요. 저장 공간을 확인하거나 기본 브라우저에서 다시 열어 주세요.'] });
    if (!storage.isPersistent()) return failed();
    const previous = listWorks(storage);
    if (!storage.set(key(story.meta.id), story)) {
      storage.remove(key(story.meta.id));
      return failed();
    }
    if (!storage.set(LIST, [...previous, { id: story.meta.id, title: story.meta.title, updatedAt: now }])) {
      storage.remove(key(story.meta.id));
      storage.set(LIST, previous);
      return failed();
    }
  } else {
    saveWork(storage, story, now);
  }
  return { ...result, story, copied };
}

const previousKey = (id) => `editor:previous-work:${id}`;

export function previousWork(storage, id) {
  return storage.get(previousKey(id));
}

/** 같은 브라우저 초안만 교체합니다. 발행 ID와 발행 설정은 건드리지 않아요. */
export function replaceWork(storage, current, raw, now = Date.now()) {
  const id = current?.meta?.id;
  if (!id || raw?.meta?.id !== id) {
    return { story: null, errors: ['이 작품의 백업 파일만 사용할 수 있어요. 다른 작품은 목록에서 별도로 불러와 주세요.'] };
  }
  const result = prepareStory(raw);
  if (!result.story) return result;
  if (!storage.isPersistent() || !storage.set(previousKey(id), current)) {
    return { story: null, errors: ['이전 원고를 이 브라우저에 저장할 수 없어 교체하지 않았어요.'] };
  }
  if (!saveWork(storage, result.story, now)) {
    return { story: null, errors: ['새 원고를 저장할 공간이 부족해요. 공개 작품은 그대로예요.'] };
  }
  return result;
}
