import { getClient, getSeriesRows } from './api.js?v=st1';
import { seriesTitle, episodeOwnTitle } from '../engine/episode-reads.js?v=ep1';
import { loadAuto } from '../engine/saves.js?v=series1';
import { prosePositionKey, proseEpisodeKey } from '../engine/plain-prose.js?v=proseserial1';

// Separately published installments keep their existing URLs, comments and saves.
// Membership is explicit: a similar title is not enough to join a series.
const streamer = {
  complete: true,
  ids: [
    '388c0cc9-07f3-41b0-baed-c2730373d3f1',
    '32e9273b-590c-411f-b2de-fd1e62a76780',
    'b3a694da-27af-4632-af02-71e9c2dd6536',
    '2a5feba1-3f74-4ba2-b455-fa0dd50133e4',
    'ee82560c-85d2-4ba2-81be-0a016ba84ea9',
    'b7b2dd9d-ac8f-4fa1-a935-387b16d5f93c',
    '96d6d2aa-572f-4254-9f44-c74964d8fd39',
  ],
};
const separateSequels = new Set([
  '99f9fea3-9b32-4e09-840e-5efbbed46a86', // 나미모리 시설관리과 2화
  '7e03bcb4-f162-44be-8e32-fd2c50ca2b27', // 나미모리 시설관리과 3화
]);

export function publishedSeries(id) {
  const index = streamer.ids.indexOf(id);
  return index < 0 ? null : { ...streamer, no: index + 1 };
}

export function isPublishedSequel(id, work = null) {
  return Boolean(work?.series_id) || (publishedSeries(id)?.no ?? 1) > 1 || separateSequels.has(id);
}

export function publicEpisodeRows(series, current, rows) {
  const visible = new Map([...rows, current]
    .filter(row => row.author_id === current.author_id && row.visibility === 'public' && row.blinded === false)
    .map(row => [row.id, row]));
  return series.ids.flatMap((id, index) => visible.has(id)
    ? [{ id, no: index + 1, title: `${index + 1}화`, chars: Number(visible.get(id).chars) || 0, date: visible.get(id).created_at ?? '' }]
    : []);
}

/** 따로 올린 회차 묶음의 '읽음' 기록 이름 (첫 화 번호로) */
export const seriesReadScope = (series) => `series:${series.ids[0]}`;

export const publishedEpisodeUrl = (id) => `read.html?id=${encodeURIComponent(id)}&start=1`;

/** A normal episode selection must not silently discard an unfinished local save.
 * The reader checks validity against the freshly fetched manuscript before resuming.
 * Explicit "처음부터" actions continue to use publishedEpisodeUrl.
 */
export function publishedEpisodeEntry(storage, id) {
  const workId = `w-${id}`;
  const auto = loadAuto(storage, workId);
  const last = storage.get('plain-last:' + workId);
  const prose = storage.get(prosePositionKey(typeof last === 'string' ? proseEpisodeKey(workId, last) : workId));
  const partialProse = typeof prose?.version === 'string' && Number.isFinite(prose.ratio) && prose.ratio > 0 && prose.ratio < 1;
  const resume = Boolean((auto && !auto.game.endingId) || partialProse);
  return { resume, href: resume ? `read.html?id=${encodeURIComponent(id)}&continue=1` : publishedEpisodeUrl(id) };
}

// No story content is needed to display a linked table of contents.
export async function getPublicEpisodeInfo(ids) {
  const client = getClient();
  if (!client) return null;
  const { data, error } = await client.from('works').select('id,author_id,visibility,blinded,chars,created_at')
    .in('id', ids).eq('visibility', 'public').eq('blinded', false);
  if (error) throw error;
  return data ?? [];
}

/** 회차 제목에서 작품 이름과 "N화"를 떼고 남는 부제 (예: "시설관리과 3화 그날 밤" → "그날 밤") */
export function episodeSubtitle(title, name, no) {
  let text = String(title ?? '').trim();
  if (name && text.startsWith(name)) text = text.slice(name.length).trim();
  text = text.replace(/^[-–—·:|]\s*/u, '');
  const head = /^(?:제\s*)?(\d+)\s*화\.?\s*(?:[-–—·:|]\s*)?/u.exec(text);
  if (head && Number(head[1]) === no) text = text.slice(head[0].length).trim();
  return episodeOwnTitle(text, no);
}

/**
 * 이 작품이 속한 연재 묶음. 서버의 회차 묶기(series_id)가 먼저, 없으면 예전에 코드로 묶어 둔 목록.
 * 같은 작가의 공개 회차만 목록에 넣어요 (남의 작품·비공개·가려진 회차는 빠져요).
 * @returns {Promise<null | { rootId, name, rows: {id,no,title,chars,date}[], complete, no, scope }>}
 */
export async function loadSeries(work) {
  if (!work || work.visibility !== 'public' || work.blinded) return null;
  const rootId = work.series_id ?? work.id;
  if (Object.hasOwn(work, 'series_id')) {
    const rows = await getSeriesRows(rootId).catch(() => null);
    const root = rows?.find(row => row.id === rootId);
    const linked = (rows ?? []).filter(row => row.series_id === rootId);
    if (root && linked.length) {
      const name = seriesTitle(root.title);
      const visible = [root, ...linked].filter(row => row.author_id === root.author_id && row.visibility === 'public' && row.blinded === false);
      const ordered = visible.map(row => ({ row, no: row.id === rootId ? 1 : Number(row.series_no) }))
        .filter(({ no }) => Number.isInteger(no) && no >= 1).sort((a, b) => a.no - b.no);
      const current = ordered.find(({ row }) => row.id === work.id);
      if (current && ordered.length > 1) {
        return {
          rootId, name, complete: root.series_done === true, no: current.no, scope: `series:${rootId}`,
          rows: ordered.map(({ row, no }) => ({ id: row.id, no, title: episodeSubtitle(row.title, name, no), chars: Number(row.chars) || 0, date: row.created_at ?? '' })),
        };
      }
    }
  }
  const legacy = publishedSeries(work.id);
  if (!legacy) return null;
  const rows = await getPublicEpisodeInfo(legacy.ids).catch(() => null);
  if (!rows) return null;
  const visible = publicEpisodeRows(legacy, work, rows);
  if (visible.length < 1) return null;
  return { rootId: legacy.ids[0], name: seriesTitle(work.title), complete: legacy.complete, no: legacy.no, scope: seriesReadScope(legacy), rows: visible };
}
