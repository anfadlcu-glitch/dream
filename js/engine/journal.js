// @ts-check
/** [일지]: 탭하면 손글씨로 써지는 노트. 같은 이름의 노트는 다음에 지난 장을 넘기고 이어 써요. */
export const JOURNAL_LIMITS = Object.freeze({ book: 40, date: 30, text: 600 });
/** 지난 장이 넘어가는 방향 */
export const JOURNAL_FLIPS = Object.freeze(['left', 'up']);
export const JOURNAL_FLIP_WORDS = Object.freeze({ 왼쪽: 'left', 옆: 'left', left: 'left', 위: 'up', 위쪽: 'up', up: 'up' });

/** 독자가 다 읽은 일지를 노트 이름별로 한 장씩 기억 (다음 일지에서 '어제 장'으로 보여요) */
export function rememberJournal(journals, block) {
  const book = String(block?.book ?? '').trim() || '일지';
  const entry = { text: String(block?.text ?? '') };
  if (block?.date) entry.date = String(block.date);
  const next = { ...(journals && typeof journals === 'object' ? journals : {}) };
  delete next[book];
  next[book] = entry;
  // 노트는 12권까지만 (오래된 것부터 지움)
  const names = Object.keys(next);
  for (const name of names.slice(0, Math.max(0, names.length - 12))) delete next[name];
  return next;
}
