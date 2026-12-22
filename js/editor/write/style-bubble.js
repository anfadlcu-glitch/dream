/**
 * 글 꾸미기 풍선 (공용): 글 칸에서 글을 드래그해 고르면 고른 글 위에 떠서
 * 떨림·타자 같은 등장 연출과 굵게·글자색·형광펜·크기를 켜고 꺼요.
 * 원고에는 {{글꾸: 떨림, 빨강}}글{{/글꾸}}로 남아요.
 *
 * 쓰는 곳: 3D 종이, 기본 통화, 디코 통화 편집기
 *   const bub = styleBubble(host, { field: '[data-rich]', onChange: (node, markup) => … });
 *   host.append(bub.node)  — host는 position: relative
 *   글 칸은 fillEditable(node, markup)로 채우고, 고칠 때 bub.markup(node)로 읽어요.
 */
import { el } from '../../reader/dom.js';
import { fillEditable, readEditable } from '../../reader/styled-text.js?v=ppr1';
import { PAPER_STYLE_GROUPS, encodePaperStyles, setPaperStyle, hasPaperStyle } from '../../engine/paperboard.js?v=ppr1';

export { fillEditable, readEditable };

/** 글 칸 → 원고 글 ({{글꾸: …}} 포함). oneLine이면 줄바꿈을 띄어쓰기로 */
export function richMarkup(node, oneLine = false) {
  const { text, spans } = readEditable(node);
  return encodePaperStyles(oneLine ? text.replace(/\n/g, ' ') : text, spans);
}

/** 글 칸 안 (노드, 칸) 자리 → 글자 번호 */
function offsetOf(n, container, offset) {
  const r = document.createRange();
  r.setStart(n, 0);
  r.setEnd(container, offset);
  const box = document.createElement('div');
  box.append(r.cloneContents());
  return readEditable(box, false).text.length;
}

/** 글자 번호 → (글자 노드, 칸) */
function pointAt(n, index) {
  let left = index;
  const walker = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
  /** @type {Text | null} */
  let last = null;
  while (walker.nextNode()) {
    last = /** @type {Text} */ (walker.currentNode);
    if (left <= last.data.length) return [last, left];
    left -= last.data.length;
  }
  return last ? [last, last.data.length] : [n, n.childNodes.length];
}

/**
 * @param {HTMLElement} host 풍선 위치의 기준 (position: relative)
 * @param {{ field: string, onChange: (node: HTMLElement, markup: string) => void, off?: () => boolean }} opt
 *   field: 글 칸 고르기 (예: '[data-rich]'), off: true면 풍선을 숨김 (독자 화면·원문 보기 때)
 */
export function styleBubble(host, opt) {
  /** @type {{ node: HTMLElement, start: number, end: number } | null} */
  let picked = null;
  let seen = false;
  const node = el('div', { class: 'pbv-style', role: 'toolbar', 'aria-label': '고른 글 꾸미기', hidden: true });
  node.addEventListener('pointerdown', (e) => e.preventDefault()); // 눌러도 고른 글이 풀리지 않게
  const btn = (text, onclick, cls, more = {}) => el('button', { type: 'button', class: cls, text, onclick, ...more });

  function track() {
    if (!host.isConnected) {
      if (seen) document.removeEventListener('selectionchange', track); // 편집기가 닫히면 그만 들어요
      return;
    }
    seen = true;
    const sel = document.getSelection();
    const r = sel?.rangeCount ? sel.getRangeAt(0) : null;
    const box = r && !r.collapsed ? (r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement) : null;
    const n = /** @type {HTMLElement | null} */ (box?.closest?.(opt.field) ?? null);
    if (!r || !n || !host.contains(n)) { picked = null; draw(); return; }
    const start = offsetOf(n, r.startContainer, r.startOffset), end = offsetOf(n, r.endContainer, r.endOffset);
    picked = end > start ? { node: n, start, end } : null;
    draw();
  }
  document.addEventListener('selectionchange', track);

  function apply(key, value) {
    if (!picked) return;
    const { node: n, start, end } = picked;
    const { text, spans } = readEditable(n);
    const on = key !== null && hasPaperStyle(spans, start, end, key, value);
    const markup = encodePaperStyles(text, setPaperStyle(text, spans, start, end, key, on ? null : value));
    fillEditable(n, markup);
    opt.onChange(n, markup);
    const [a, ao] = pointAt(n, start), [b, bo] = pointAt(n, end);
    const r = document.createRange();
    r.setStart(a, ao);
    r.setEnd(b, bo);
    const sel = document.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(r);
    track();
  }

  function draw() {
    if (!picked || opt.off?.() || !picked.node.isConnected) { node.hidden = true; return; }
    const { text, spans } = readEditable(picked.node);
    const { start, end } = picked;
    const chips = PAPER_STYLE_GROUPS.flatMap((g) => [
      el('span', { class: 'pbv-style-group', text: g.label }),
      ...g.options.map((o) => {
        const on = hasPaperStyle(spans, start, end, o.key, o.value);
        return btn(o.label, () => apply(o.key, o.value), `pbv-style-chip${on ? ' is-on' : ''}`, { 'aria-pressed': String(on) });
      }),
    ]);
    node.replaceChildren(
      el('span', { class: 'pbv-style-title', text: `글 꾸미기 · ${Array.from(text.slice(start, end)).length}자` }),
      el('div', { class: 'pbv-style-row' }, ...chips, btn('꾸미기 지우기', () => apply(null, null), 'pbv-style-chip pbv-style-clear')));
    node.hidden = false;
    // 고른 글 바로 위에, 자리가 없으면 바로 아래에 (고른 글을 가리지 않게)
    const sel = document.getSelection();
    const rect = (sel?.rangeCount ? sel.getRangeAt(0) : null)?.getBoundingClientRect() ?? picked.node.getBoundingClientRect();
    const base = host.getBoundingClientRect();
    const above = rect.top - base.top - node.offsetHeight - 8;
    node.style.setProperty('--pbv-style-top', `${above >= 44 ? above : rect.bottom - base.top + 8}px`);
  }

  return {
    node,
    /** 다시 그린 뒤 (고른 글이 사라졌을 수 있어요) */
    reset() { picked = null; draw(); },
    refresh: draw,
    dispose() { document.removeEventListener('selectionchange', track); },
  };
}
