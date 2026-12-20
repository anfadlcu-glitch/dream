import { getClient } from './api.js';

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

export function isPublishedSequel(id) {
  return (publishedSeries(id)?.no ?? 1) > 1 || separateSequels.has(id);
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

// No story content is needed to display a linked table of contents.
export async function getPublicEpisodeInfo(ids) {
  const client = getClient();
  if (!client) return null;
  const { data, error } = await client.from('works').select('id,author_id,visibility,blinded,chars,created_at')
    .in('id', ids).eq('visibility', 'public').eq('blinded', false);
  if (error) throw error;
  return data ?? [];
}
