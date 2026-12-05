import { GENRES, MAX_GENRES } from '../../platform/catalog.js';

const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const validWorkId = (id) => typeof id === 'string' && UUID.test(id);

export function initialPublishGenres(saved, meta, alreadyPublished = false) {
  const values = Array.isArray(saved.genres) ? saved.genres
    : Array.isArray(alreadyPublished?.genres) ? alreadyPublished.genres
    : !alreadyPublished && !saved.remoteId && Array.isArray(meta?.genres) ? meta.genres : [];
  return [...new Set(values.filter((name) => typeof name === 'string').map((name) => name.trim()))]
    .filter((name) => GENRES.includes(name)).slice(0, MAX_GENRES);
}

export function verifiedWorkUrl(id, here) {
  if (!validWorkId(id)) return null;
  const url = new URL('work.html', here);
  url.searchParams.set('id', id);
  return url.href;
}

/** 서버가 요청 자체를 거절한 경우와, 응답만 끊겼을 수 있는 경우를 구분합니다. */
export const isDefiniteWriteRejection = (error) =>
  ['42501', '23502', '23503', '23505', '23514', '22P02'].includes(error?.code);
