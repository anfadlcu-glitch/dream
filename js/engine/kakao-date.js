// Interpret calendar dates, not instants. UTC keeps the weekday independent of the reader's zone.
export function formatKakaoDate(value) {
  const raw = String(value ?? '');
  const text = raw.trim();
  const ko = text.match(/^(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일(?:\s*[일월화수목금토]요일)?$/);
  const iso = text.match(/^(\d{4})\s*([.\/-])\s*(\d{1,2})\s*\2\s*(\d{1,2})\s*\.?(?:\s*[일월화수목금토]요일)?$/);
  const en = text.match(/^(?:(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),\s*)?(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s*(\d{4})$/i);
  const months = 'january february march april may june july august september october november december'.split(' ');
  const parts = ko ? ko.slice(1) : iso ? [iso[1], iso[3], iso[4]] : en ? [en[3], months.indexOf(en[1].toLowerCase()) + 1, en[2]] : null;
  if (!parts) return { text: raw, isDate: false };
  const [year, month, day] = parts.map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return year > 0 && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? { text: `${year}년 ${month}월 ${day}일 ${'일월화수목금토'[date.getUTCDay()]}요일`, isDate: true }
    : { text: raw, isDate: false };
}
