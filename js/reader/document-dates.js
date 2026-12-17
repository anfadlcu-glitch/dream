// Dates are civil days in the reader's timezone, not 24-hour intervals.
const DATE_FIELD = /\{날짜\+([0-9]{1,3})일\}/g;
const pad = n => String(n).padStart(2, '0');

function civilDay(date) {
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
}

function validDay(day) {
  return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
    && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day;
}

export function openDocumentDate(story, { preview = false, now = new Date() } = {}) {
  const today = civilDay(now);
  if (preview || !story?.meta?.id || !Object.values(story.scenes ?? {}).some(scene =>
    scene.blocks?.some(block => block.type === 'document_sheet' && /\{날짜\+\d{1,3}일\}/.test(JSON.stringify(block)))))
    return today;
  try {
    const key = 'dream:document-date:' + story.meta.id;
    const saved = localStorage.getItem(key);
    if (validDay(saved)) return saved;
    localStorage.setItem(key, today);
  } catch { /* Private browsing may disable storage. Keep today's date for this session. */ }
  return today;
}

export function resolveDocumentDates(text, day) {
  if (!validDay(day)) return text;
  return text.replace(DATE_FIELD, (_match, offset) => {
    const date = new Date(day);
    date.setUTCDate(date.getUTCDate() + Number(offset));
    return pad(date.getUTCMonth() + 1) + '월 ' + pad(date.getUTCDate()) + '일';
  });
}
