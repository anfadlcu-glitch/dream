/** A work can belong to multiple shelves. Dream is a category; BL/GL are genres. */
export const FAN_SHELVES = /** @type {const} */ ([['all', '전체'], ['dream', '드림'], ['bl', 'BL'], ['gl', 'GL']]);
export const FAN_CATEGORIES = ['fanfic', 'dream'];

export function fanShelfId(value) {
  return FAN_SHELVES.some(([id]) => id === value) ? value : 'all';
}

export function fanShelfState(params) {
  return params.get('tab') === 'dream' ? 'dream' : fanShelfId(params.get('section'));
}

/** Add membership before pagination, keeping the reader's separate genre filter intact. */
export function filterFanShelf(query, value) {
  const shelf = fanShelfId(value);
  if (shelf === 'dream') return query.eq('category', 'dream');
  const fanWorks = query.in('category', FAN_CATEGORIES);
  if (shelf === 'bl' || shelf === 'gl') return fanWorks.contains('genres', [shelf.toUpperCase()]);
  return fanWorks;
}
