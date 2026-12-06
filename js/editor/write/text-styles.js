import { decodeInlineText, encodeInlineText } from '../../engine/inline-text.js?v=mono1';
import { setSpanStyle, spanStyleAt } from '../../engine/text-spans.js?v=mono1';
import { decodeTextStyles, TEXT_STYLE_GROUPS, INLINE_STYLE_GROUPS, ALL_STYLE_OPTIONS } from '../../engine/text-style-presets.js?v=typingtone1';
import { el } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';
import { normalizeDreamTokens } from '../dream.js';

const STYLE = /^([ \t]*)\[글\s*꾸미기\s*[:：]\s*([^\]]*)\][ \t]?/;

const MONOLOGUE = /^([ \t]*)\[(독백|혼잣말)\][ \t]?/;
function stylePrefix(line) {
  const generic = line.match(STYLE);
  if (generic) return generic;
  const mono = line.match(MONOLOGUE);
  return mono ? [mono[0], mono[1], mono[2] === '독백' ? '몽글한 독백' : '차가운 혼잣말'] : null;
}

export function editableStyleLines(parsed, source, start, end) {
  const selected = new Set();
  const lines = source.split(/\r\n?|\n/);
  const valid = new Set(parsed.sourceAnchors.filter(({ sceneId, index }) => {
    const block = parsed.story.scenes[sceneId]?.blocks[index];
    return block?.type === 'narration' || (block?.type === 'dialogue' && block.presentation === 'face');
  }).map(({ line }) => line));
  let i = 0;
  for (const match of source.matchAll(/[^\r\n]*(?:\r\n?|\n|$)/g)) {
    const line = ++i;
    const at = match.index;
    if (valid.has(line) && lines[line - 1]?.trim() &&
      (start === end ? start >= at && start <= at + lines[line - 1].length : start < at + lines[line - 1].length && end > at)) selected.add(line);
  }
  return selected;
}

function styleLabelList(styles, unknown) {
  return [
    ...new Set(ALL_STYLE_OPTIONS.filter(({ key, value }) => styles[key] === value).map(({ label }) => label)),
    ...unknown,
  ];
}

export function styleSelectedLines(text, start, end, lines, changes, { clear = false } = {}) {
  let line = 0;
  let newStart = start;
  let newEnd = end;
  const next = text.replace(/[^\r\n]*(?:\r\n?|\n|$)/g, (old, at) => {
    if (!lines.has(++line) || !old.trim()) return old;
    const oldPrefix = stylePrefix(old);
    const indent = old.match(/^[ \t]*/)?.[0] ?? '';
    const { styles, unknown } = decodeTextStyles(oldPrefix?.[2] ?? '');
    const labels = clear ? [] : styleLabelList({ ...styles, ...changes }, unknown);
    const oldLength = oldPrefix?.[0].length ?? indent.length;
    const prefix = indent + (labels.length ? `[글꾸미기: ${labels.join(', ')}] ` : '');
    const shift = prefix.length - oldLength;
    if (start >= at && start < at + old.length) newStart += start < at + oldLength ? at + prefix.length - start : shift;
    else if (start >= at + old.length) newStart += shift;
    if (end >= at && end < at + old.length && end > start) newEnd += end < at + oldLength ? at + prefix.length - end : shift;
    else if (end >= at + old.length) newEnd += shift;
    return prefix + old.slice(oldLength);
  });
  return { text: next, start: newStart, end: start === end ? newStart : newEnd };
}

// The parser emits normalized offsets, while the textarea can still contain old double-brace names.
function rawBoundary(row, normalAt, ending = false) {
  const plain = normalizeDreamTokens(row);
  if (plain === row) return normalAt;
  let shift = 0;
  for (const token of row.matchAll(/\{\{(?:name| name |이름| 이름 )\}\}/g)) {
    const start = token.index;
    const normalStart = start + shift;
    if (normalAt <= normalStart) break;
    const transformed = plain.slice(normalStart).match(/^\{이름(?::([^{}]+))?\}/)?.[0];
    if (!transformed) continue;
    const tail = transformed.match(/:([^{}]+)\}$/)?.[1]?.length ?? 0;
    const size = token[0].length + tail;
    if (normalAt < normalStart + transformed.length) return ending ? start + size : start;
    shift += transformed.length - size;
  }
  return normalAt - shift;
}

// A real selection addresses text, not its surrounding block or syntax tags.
export function selectedInlineText(parsed, source, start, end) {
  if (start === end) return [];
  const lines = new Map(parsed.sourceAnchors.map((a) => [a.line,a]));
  const out = [];
  let line = 0;
  for (const m of source.matchAll(/[^\r\n]*(?:\r\n?|\n|$)/g)) {
    const anchor = lines.get(++line);
    if (anchor?.sourceLength === undefined || !m[0].trim()) continue;
    const block = parsed.story.scenes[anchor.sceneId]?.blocks[anchor.index];
    if (block?.type !== 'narration' && !(block?.type === 'dialogue' && block.presentation === 'face')) continue;
    const row = m[0].replace(/[\r\n]+$/,'');
    const startColumn = rawBoundary(row,anchor.column);
    const endColumn = rawBoundary(row,anchor.column + anchor.sourceLength,true);
    const sourceAt = m.index + startColumn;
    const body = row.slice(startColumn,endColumn);
    const clipStart = Math.max(0,start-sourceAt);
    const clipEnd = Math.min(body.length,end-sourceAt);
    if (clipStart >= clipEnd) continue;
    const parsedBody = decodeInlineText(body);
    const from = parsedBody.plainAt(clipStart);
    const to = parsedBody.plainAt(clipEnd);
    if (from < to && parsedBody.text.slice(from,to).trim()) out.push({ sourceAt, body, parsedBody, from, to });
  }
  return out;
}

export function styleInlineSelection(source, start, end, ranges, changes, { clear = false } = {}) {
  let text = '';
  let at = 0;
  let selectedStart = null;
  let selectedEnd = null;
  for (const { sourceAt,body,parsedBody,from,to } of ranges) {
    text += source.slice(at,sourceAt);
    const before = text.length;
    const styles = setSpanStyle(parsedBody.text, parsedBody.spans, from, to, changes, clear);
    const next = encodeInlineText(parsedBody.text,styles);
    const reparsed = decodeInlineText(next);
    selectedStart ??= before + reparsed.rawAt(from,true);
    selectedEnd = before + reparsed.rawAt(to);
    text += next;
    at = sourceAt + body.length;
  }
  text += source.slice(at);
  return {text,start:selectedStart ?? start,end:selectedEnd ?? end};
}

/** @param {string} source */
export function openTextStyles({ source, lines, ranges, onApply }) {
  const first = ranges?.[0];
  const original = source.split(/\r\n?|\n/)[[...(lines ?? [])][0] - 1] ?? '';
  const existing = first ? spanStyleAt(first.parsedBody.spans,first.from) : decodeTextStyles(stylePrefix(original)?.[2] ?? '').styles;
  const choices = first ? INLINE_STYLE_GROUPS : TEXT_STYLE_GROUPS;
  return openStylePicker({
    existing, choices, onApply,
    hint: first ? '고른 낱말이나 문장에만 적용해요. 문단은 나누지 않아요.' : `커서가 있는 지문·대사 ${lines.size}줄 전체에 적용해요.`,
  });
}

export function openStylePicker({ existing, choices = INLINE_STYLE_GROUPS, hint, onApply }) {
  const changes = {};
  return openSheet('글 꾸미기', (close) => {
    const options = el('div', { class: 'fmt-editor' });
    const checkbox = (item) => {
      const on = () => (Object.hasOwn(changes, item.key) ? changes[item.key] : existing[item.key]) === item.value;
      const button = el('button', { type: 'button', class: `chip fmt-chip ${item.className}`,
        'data-key': item.key, 'aria-pressed': String(on()), text: item.label });
      button.addEventListener('click', () => {
        changes[item.key] = on() ? null : item.value;
        for (const match of options.querySelectorAll(`[data-key="${item.key}"]`)) match.setAttribute('aria-pressed', 'false');
        button.setAttribute('aria-pressed', String(on()));
      });
      return button;
    };
    for (const { label, options: group } of choices) options.append(el('div', { class: 'fmt-row' },
      el('span', { class: 'fmt-title', text: label }), el('div', { class: 'chip-wrap' }, group.map(checkbox))));
    return [el('div', { class: 'text-style-sheet' },
      el('p', { class: 'hint', text: hint }),
      options,
      el('div', { class: 'text-style-actions' },
        el('button', { type: 'button', class: 'btn ghost', text: '꾸미기 지우기', onclick: () => { close(); onApply({}, { clear: true }); } }),
        el('button', { type: 'button', class: 'btn primary', text: '글 꾸미기 적용', onclick: () => {
          close();
          if (Object.keys(changes).length) onApply(changes);
        } }),
      ),
    )];
  });
}
