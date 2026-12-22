/**
 * 글 일부 꾸미기 {{글꾸: 떨림, 빨강}}글{{/글꾸}} 그리기 (공용)
 * - 독자 화면: fillRich → 꾸민 조각은 span.fmt-inline.fmt-*, 타자 조각은 typers로 넘겨 typeRich로 한 글자씩
 * - 편집기: fillEditable / readEditable → 태그 없이 보이는 그대로 고치고, 다시 {text, spans}로 읽어요
 * 쓰는 곳: 3D 종이, 기본 통화, 디코 통화
 */
import { el, formatClass } from './dom.js';
import { decodePaperStyles, paperStyleChunks } from '../engine/paperboard.js?v=ppr1';

export const TYPING = ['typewriter', 'typewriterSound'];
const STYLE_LABEL = (format) => Object.entries(format).map(([k, v]) => `${k}:${v}`).join(' ');

export function styledSpan(format, extra = '') {
  return el('span', { class: `fmt-inline ${formatClass(format)}${extra}`.trim() });
}

/** 꾸미기 태그가 있나 (없으면 예전처럼 글자만) */
export const hasRich = (markup) => /\{\{글꾸\s*[:：]/.test(String(markup ?? ''));

/**
 * 독자 화면: 꾸민 조각을 칠해 node에 붙여요.
 * fill: 조각 글 바꾸기 (변수 {이름} 등), typers가 있으면 타자 조각은 비워 두고 typers에 넣어요.
 * @param {(t: string) => string} fill
 * @param {Array<{ span: HTMLElement, text: string, sound: boolean }>} [typers]
 */
export function fillRich(node, markup, fill = (t) => t, typers) {
  const { text, spans } = decodePaperStyles(String(markup ?? ''));
  for (const chunk of paperStyleChunks(text, spans)) {
    const styled = Object.keys(chunk.format).length;
    if (!styled) { node.append(fill(chunk.text)); continue; }
    const span = styledSpan(chunk.format);
    if (typers && TYPING.includes(chunk.format.anim)) typers.push({ span, text: fill(chunk.text), sound: chunk.format.anim === 'typewriterSound' });
    else span.textContent = fill(chunk.text);
    node.append(span);
  }
  return node;
}

/** 타자 조각을 차례로 한 글자씩 */
export async function typeRich(typers, ctx) {
  const wait = (ms) => (ctx.wait ? ctx.wait(ms) : new Promise((r) => setTimeout(r, ms)));
  for (const { span, text, sound } of typers) {
    span.classList.add('typing');
    const t = document.createTextNode('');
    span.append(t);
    for (const ch of Array.from(text)) {
      if (!span.isConnected) return;
      t.data += ch;
      if (sound && ch.trim()) ctx.typingTick?.();
      await wait(ch === '\n' ? 220 : 45);
    }
    span.classList.remove('typing');
  }
}

/** 편집기: 꾸민 조각은 보이는 그대로(태그 없이) 칠하고, 고칠 때 다시 원고 글로 읽어요 (readEditable) */
export function fillEditable(node, markup) {
  const { text, spans } = decodePaperStyles(String(markup ?? ''));
  node.replaceChildren(...paperStyleChunks(text, spans).map((chunk) => {
    if (!Object.keys(chunk.format).length) return document.createTextNode(chunk.text);
    const span = styledSpan(chunk.format, ' pbv-styled');
    span.dataset.fmt = STYLE_LABEL(chunk.format);
    span.textContent = chunk.text;
    return span;
  }));
}

/** 편집기 글 칸 DOM → { text, spans } (span[data-fmt]가 꾸민 구간) */
export function readEditable(node, trim = true) {
  let text = '';
  const spans = [];
  const walk = (parent, fmt) => {
    for (const c of parent.childNodes) {
      if (c.nodeType === 3) {
        const t = /** @type {Text} */ (c).data;
        if (t && fmt) spans.push({ start: text.length, end: text.length + t.length, format: fmt });
        text += t;
      } else if (c.nodeName === 'BR') text += '\n';
      else if (c.nodeType === 1) {
        const e = /** @type {HTMLElement} */ (c);
        if ((e.nodeName === 'DIV' || e.nodeName === 'P') && text && !text.endsWith('\n')) text += '\n';
        walk(e, e.dataset?.fmt ? { ...(fmt ?? {}), ...Object.fromEntries(e.dataset.fmt.split(' ').map((kv) => kv.split(':')).filter(([k, v]) => k && v).map(([k, v]) => [k, v === 'true' ? true : v])) } : fmt);
      }
    }
  };
  walk(node, null);
  if (trim && text.endsWith('\n')) text = text.slice(0, -1);
  return { text, spans };
}
