import { GENRES } from './catalog.js';

const knownGenres = new Set(GENRES);
export const DISCOVERY_PAGE = 6;

/** Only show genres actually present in the public rows returned for this view. */
export function availableGenres(rows, limit = 4) {
  const counts = new Map();
  for (const row of rows) {
    for (const genre of new Set(Array.isArray(row?.genres) ? row.genres : [])) {
      if (knownGenres.has(genre)) counts.set(genre, (counts.get(genre) ?? 0) + 1);
    }
  }
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([genre]) => genre);
}

/** A sparse or almost-unplayed shelf is an ordinary list, not a league table. */
export function meaningfulRanking(rows, by = 'likes') {
  const key = by === 'popular' ? 'plays' : 'likes';
  return rows.length >= 5 && rows.filter((row) => Number(row?.[key]) > 0).length >= 3;
}

/** Request DISCOVERY_PAGE + 1 so '다른 문장' only appears if cards were omitted. */
export function splitFirstLines(rows) {
  const cards = rows.filter((row) => typeof row?.hook === 'string' && row.hook.trim());
  return { cards: cards.slice(0, DISCOVERY_PAGE), hasMore: cards.length > DISCOVERY_PAGE };
}
