import { decodeTextStyles, INLINE_STYLE_OPTIONS } from './text-style-presets.js?v=authorstyle1';
import { cleanSpanFormat, cleanTextSpans, textSpanChunks } from './text-spans.js?v=authorstyle1';

// This opt-in source syntax is removed before writing the Story JSON.
const INLINE = /\{\{글꾸:[ \t]*([^{}\n]{1,160})\}\}([^\n]+?)\{\{\/글꾸\}\}/g;
export function decodeInlineText(source) {
  const spans = [];
  const removed = [];
  let text = '';
  let at = 0;
  for (const m of source.matchAll(INLINE)) {
    const { styles, unknown } = decodeTextStyles(m[1]);
    const format = cleanSpanFormat(styles);
    if (unknown.length || !Object.keys(format).length || m[2].includes('{{글꾸:')) continue;
    const opening = m[0].indexOf('}}') + 2;
    const contentAt = m.index + opening;
    text += source.slice(at,m.index);
    const start = text.length;
    text += m[2];
    spans.push({start,end:text.length,format});
    removed.push([m.index,contentAt],[contentAt + m[2].length,m.index + m[0].length]);
    at = m.index + m[0].length;
  }
  text += source.slice(at);
  const plainAt = (index) => removed.reduce((n,[start,end]) => n - Math.max(0,Math.min(index,end)-start),index);
  const rawAt = (index, afterTags = false) => {
    let low = 0;
    let high = source.length;
    while (low < high) {
      const middle = Math.floor((low+high)/2);
      if (plainAt(middle) < index || (afterTags && plainAt(middle) === index)) low = middle + 1;
      else high = middle;
    }
    return afterTags && plainAt(low) > index ? low - 1 : low;
  };
  return {text,spans:cleanTextSpans(text,spans),plainAt,rawAt};
}

export function encodeInlineText(text, spans) {
  return textSpanChunks(text,spans).map((chunk) => {
    const labels = INLINE_STYLE_OPTIONS.filter(({key,value}) => chunk.format?.[key] === value).map(({label}) => label);
    return labels.length ? `{{글꾸: ${labels.join(', ')}}}${chunk.text}{{/글꾸}}` : chunk.text;
  }).join('');
}
