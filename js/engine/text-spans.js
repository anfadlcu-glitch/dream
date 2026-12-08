/** Optional UTF-16 style intervals. The manuscript itself remains in block.text. */
export const INLINE_STYLE_KEYS = ['bold', 'italic', 'underline', 'strike', 'highlight', 'face', 'tone', 'size', 'delivery'];
const BOOL = ['bold', 'italic', 'underline', 'strike'];
const VALUES = {
  delivery: ['thought', 'aside'],
  highlight: ['yellow', 'mint', 'lavender'], face: ['diary', 'archive', 'classic', 'linen', 'clean', 'roundplay', 'scribble'],
  tone: ['red', 'blue', 'gold', 'gray', 'accent'], size: ['small', 'large', 'xlarge'],
};

export function cleanSpanFormat(input) {
  if (!input || typeof input !== 'object') return {};
  return Object.fromEntries(INLINE_STYLE_KEYS.flatMap((key) => {
    const v = input[key];
    return (BOOL.includes(key) ? v === true : VALUES[key].includes(v)) ? [[key, v]] : [];
  }));
}

const signature = (value) => INLINE_STYLE_KEYS.map((key) => value[key] || '').join('|');

function bounds(text, start, end) {
  let lo = Math.max(0, Math.min(text.length, start));
  let hi = Math.max(lo, Math.min(text.length, end));
  // The reader resolves the entire placeholder at once. Never style part of its syntax.
  for (const p of text.matchAll(/\{\{(?:name| name |이름| 이름 )\}\}|\{\$?[^{}:\s]+(?::[^{}\s]+)?\}/g)) {
    const edge = p.index + p[0].length;
    if (lo > p.index && lo < edge) lo = p.index;
    if (hi > p.index && hi < edge) hi = edge;
  }
  if (/^[\uDC00-\uDFFF]$/.test(text[lo] ?? '')) lo--;
  if (/^[\uDC00-\uDFFF]$/.test(text[hi] ?? '')) hi++;
  return [lo, hi];
}

function disjoint(text, ranges) {
  const edges = [...new Set(ranges.flatMap(({start,end}) => [start,end]))].sort((a,b) => a-b);
  const out = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const [start,end] = [edges[i],edges[i+1]];
    if (start >= end) continue;
    const format = cleanSpanFormat(Object.assign({}, ...ranges.filter((r) => r.start <= start && r.end >= end).map((r) => r.format)));
    if (!Object.keys(format).length || !text.slice(start,end).trim()) continue;
    const last = out.at(-1);
    if (last?.end === start && signature(last.format) === signature(format)) last.end = end;
    else out.push({start,end,format});
  }
  return out.slice(0, 128);
}

export function cleanTextSpans(text, input) {
  if (typeof text !== 'string' || !Array.isArray(input)) return [];
  const ranges = input.slice(0,128).flatMap((span) => {
    if (!Number.isInteger(span?.start) || !Number.isInteger(span?.end) || span.end <= span.start) return [];
    const [start,end] = bounds(text, span.start, span.end);
    return start === end ? [] : [{start,end,format:cleanSpanFormat(span.format)}];
  });
  return disjoint(text, ranges);
}

/** Patch selected text independently of paragraph styling. null clears an individual style. */
export function setSpanStyle(text, spans, start, end, changes, clear = false) {
  const previous = cleanTextSpans(text, spans);
  if (end <= start) return previous;
  const [lo,hi] = bounds(text,start,end);
  if (lo >= hi) return previous;
  const patch = clear ? Object.fromEntries(INLINE_STYLE_KEYS.map((k) => [k,null])) : changes;
  return disjoint(text, [...previous,{start:lo,end:hi,format:patch}]);
}

export function spanStyleAt(spans, at) {
  return spans?.find((s) => s.start <= at && s.end > at)?.format ?? {};
}

/** Keep styles on unchanged text when authors type or erase around a styled range. */
export function rebaseTextSpans(oldText, newText, spans) {
  if (!spans?.length || oldText === newText) return cleanTextSpans(newText, spans);
  let start = 0;
  while (start < oldText.length && start < newText.length && oldText[start] === newText[start]) start++;
  let end = oldText.length;
  let nextEnd = newText.length;
  while (end > start && nextEnd > start && oldText[end-1] === newText[nextEnd-1]) { end--; nextEnd--; }
  const shift = nextEnd - end;
  return cleanTextSpans(newText, spans.flatMap((s) => {
    if (s.end <= start) return [s];
    if (s.start >= end) return [{...s,start:s.start+shift,end:s.end+shift}];
    if (s.start < start && s.end > end) return [{...s,end:s.end+shift}];
    return [s.start < start ? {...s,end:start} : null,s.end > end ? {...s,start:nextEnd,end:s.end+shift} : null].filter(Boolean);
  }));
}

export function sliceTextSpans(spans, start, end = Infinity) {
  return (spans ?? []).flatMap((span) => {
    const from = Math.max(span.start,start);
    const to = Math.min(span.end,end);
    return to > from ? [{...span,start:from-start,end:to-start}] : [];
  });
}

export function textSpanChunks(text, spans) {
  const out = [];
  let at = 0;
  for (const s of cleanTextSpans(text, spans)) {
    if (s.start > at) out.push({text:text.slice(at,s.start)});
    out.push({text:text.slice(s.start,s.end),format:s.format});
    at = s.end;
  }
  if (at < text.length) out.push({text:text.slice(at)});
  return out;
}
