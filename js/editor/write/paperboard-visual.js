// @ts-check
/**
 * [3D 종이] 블록 '보며 고치기'
 *
 * 원고 글이 언제나 원본이에요. 블록 글을 읽어 종이 보드 모양 그대로 보여 주고,
 * 고친 내용을 같은 문법의 글로 돌려줘요. 안 고친 종이는 원래 줄 그대로 둬요.
 *
 *   readPaperboardSource(raw)   블록 글 → 편집용 모델 (3D 종이 머리줄이 아니면 null)
 *   writePaperboardSource(m)    편집용 모델 → 블록 글
 *   paperboardVisualFields(raw) 보며 고치기 화면 { node, value() }
 *
 * 화면: 위 [3D 종이] 머리 · 종이 칩 · 보드(끌어서 옮기기, 종이 위에서 바로 쓰기) · 흰 카드 도구(4탭) · 맨 아래 유틸 줄.
 * 꾸미기는 정해진 값만 (CSS를 넣을 수 없어요).
 */
import { el } from '../../reader/dom.js';
import { paperNode, setFlap, fitBoard, ensurePaperFonts, drawPaperboard, readEditable, fillEditable } from '../../reader/blocks/paperboard.js?v=pbs1';
import {
  PAPERBOARD_LIMITS, PAPERBOARD_BGS, PAPERBOARD_BG_NAMES, PAPER_PINS, PAPER_PIN_NAMES, PAPER_COLORS, PAPER_COLOR_NAMES,
  PAPER_FONTS, PAPER_FONT_NAMES, paperboardBgWord, readPaperMeta, readPaperText, writePaperMeta, writePaperText,
  normalizePaper, blankPaper, paperClip, PAPER_STYLE_GROUPS, encodePaperStyles, setPaperStyle, hasPaperStyle,
} from '../../engine/paperboard.js?v=pbs1';

const HEAD = /^(\s*)\[(3D\s?종이|종이보드)\s*(?:[:：]\s*([^\]]*))?\]\s*$/i;
const L = PAPERBOARD_LIMITS;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * @typedef {ReturnType<typeof normalizePaper>} Paper
 * @typedef {{ paper: Paper, orig: Paper | null, lines: string[] }} Sheet
 * @typedef {{ nl: string, pad: string, head: { indent: string, word: string, name: string, bg: string, orig: string, origName: string, origBg: string }, sheets: Sheet[], extra: string[] }} PaperboardModel
 */

/** @param {string} raw @returns {PaperboardModel | null} */
export function readPaperboardSource(raw) {
  const nl = raw.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  const lines = raw.split(/\r\n|\n|\r/);
  const h = lines[0]?.match(HEAD);
  if (!h) return null;
  const parts = (h[3] ?? '').split('|').map((x) => x.trim());
  let bg = 'cork';
  for (const part of parts.slice(1)) bg = paperboardBgWord(part.replace(/^보드\s*[:：]\s*/, '')) ?? bg;
  const name = parts[0] ?? '';
  /** @type {PaperboardModel} */
  const m = { nl, pad: `${h[1]}  `, head: { indent: h[1], word: h[2], name, bg, orig: lines[0], origName: name, origBg: bg }, sheets: [], extra: [] };
  const body = lines.slice(1).find((l) => l.trim());
  if (body) m.pad = body.match(/^\s*/)?.[0] || m.pad;
  /** @type {Sheet | null} */
  let cur = null;
  /** @type {'title'|'body'|null} */
  let field = null;
  const start = (paper, line) => {
    cur = { paper, orig: null, lines: line === null ? [] : [line] };
    m.sheets.push(cur);
    field = null;
  };
  for (const line of lines.slice(1)) {
    const t = line.trim();
    if (!t) continue;
    const meta = readPaperMeta(t, m.sheets.length);
    if (meta && m.sheets.length < L.papers) { start(meta.paper, line); continue; }
    const tx = readPaperText(t);
    const cont = t.match(/^>\s?(.*)$/);
    if (tx || (cont && field === 'body')) {
      if (!cur) start(normalizePaper(blankPaper(m.sheets.length), m.sheets.length), null);
      const p = /** @type {Sheet} */ (cur).paper;
      if (tx) {
        p[tx.field] = tx.text;
        if (tx.font) p[`${tx.field}Font`] = tx.font;
        if (tx.size) p[`${tx.field}Size`] = clamp(tx.size, ...L.size);
        p[`${tx.field}Italic`] = tx.italic;
        if (tx.align) p[`${tx.field}Align`] = tx.align;
        field = tx.field;
      } else p.body += `\n${cont?.[1] ?? ''}`;
      /** @type {Sheet} */ (cur).lines.push(line);
      continue;
    }
    m.extra.push(line);
  }
  for (const s of m.sheets) {
    s.paper = normalizePaper(s.paper);
    s.orig = structuredClone(s.paper);
  }
  return m;
}

/** @param {PaperboardModel} m */
export function writePaperboardSource(m) {
  const { head } = m;
  const headSame = head.name === head.origName && head.bg === head.origBg;
  const clean = (s) => String(s ?? '').replace(/[\]|\r\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, L.name);
  const out = [headSame ? head.orig : `${head.indent}[3D 종이: ${clean(head.name)} | ${PAPERBOARD_BG_NAMES[head.bg]}]`];
  for (const s of m.sheets) {
    const p = normalizePaper(s.paper);
    if (s.orig && same(p, s.orig) && s.lines.length) { out.push(...s.lines); continue; }
    out.push(`${m.pad}${writePaperMeta(p)}`);
    if (p.title || p.titleFont !== 'gothic' || p.titleSize !== 15 || p.titleItalic || p.titleAlign !== 'left') out.push(...writePaperText(p, 'title', m.pad));
    out.push(...writePaperText(p, 'body', m.pad));
  }
  out.push(...m.extra);
  return out.join(m.nl);
}

const TABS = [['color', '🎨 색·글꼴'], ['size', '📐 크기·효과'], ['pin', '📌 고정수단'], ['board', '🖼️ 뒤 보드']];
const ALIGNS = [['left', '좌'], ['center', '중'], ['right', '우']];

/** @param {string} raw */
export function paperboardVisualFields(raw) {
  const first = readPaperboardSource(raw);
  if (!first) return null;
  /** @type {PaperboardModel} */
  let model = first;
  let sel = model.sheets.length ? 0 : -1;
  let tab = 'color';
  /** @type {'title'|'body'} */
  let target = 'title';
  let reading = false;
  let codeOpen = false;
  /** @type {WeakSet<Paper>} */
  const foldOn = new WeakSet();
  /** @type {Array<() => void>} */
  let disposers = [];

  const root = el('div', { class: 'pbv' });
  /** 드래그해서 고른 글: 꾸미기 풍선이 이 구간에 꾸미기를 켜고 꺼요 */
  /** @type {{ node: HTMLElement, p: Paper, f: 'title'|'body', start: number, end: number } | null} */
  let picked = null;
  const bubble = el('div', { class: 'pbv-style', role: 'toolbar', 'aria-label': '고른 글 꾸미기', hidden: true });
  bubble.addEventListener('pointerdown', (e) => e.preventDefault()); // 눌러도 고른 글이 풀리지 않게

  /** 글 칸 → 원고 글 ({{글꾸: …}} 포함) */
  function editedText(n, f) {
    const { text, spans } = readEditable(n);
    const flat = f === 'title' ? text.replace(/\n/g, ' ') : text;
    return encodePaperStyles(flat, spans).slice(0, f === 'title' ? L.titleRaw : L.bodyRaw);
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
  function trackSelection() {
    if (!root.isConnected) { document.removeEventListener('selectionchange', trackSelection); return; }
    const sel = document.getSelection();
    const r = sel?.rangeCount ? sel.getRangeAt(0) : null;
    const n = /** @type {HTMLElement | null} */ (r && !r.collapsed ? (r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement)?.closest('.pbv [data-field]') : null);
    const wrap = n?.closest('.pbd-pw');
    if (!r || !n || !wrap || !root.contains(n)) { picked = null; drawBubble(); return; }
    const sheet = model.sheets[Number(/** @type {HTMLElement} */ (wrap).dataset.i)];
    const f = /** @type {'title'|'body'} */ (n.dataset.field);
    const start = offsetOf(n, r.startContainer, r.startOffset), end = offsetOf(n, r.endContainer, r.endOffset);
    picked = end > start && sheet ? { node: n, p: sheet.paper, f, start, end } : null;
    drawBubble();
  }
  document.addEventListener('selectionchange', trackSelection);
  function applyStyle(key, value) {
    if (!picked) return;
    const { node: n, p, f, start, end } = picked;
    const { text, spans } = readEditable(n);
    const on = key !== null && hasPaperStyle(spans, start, end, key, value);
    const next = setPaperStyle(text, spans, start, end, key, on ? null : value);
    p[f] = encodePaperStyles(text, next);
    fillEditable(n, p[f]);
    const [a, ao] = pointAt(n, start), [b, bo] = pointAt(n, end);
    const r = document.createRange();
    r.setStart(a, ao);
    r.setEnd(b, bo);
    const sel = document.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(r);
    trackSelection();
  }
  function drawBubble() {
    if (!picked || reading || codeOpen) { bubble.hidden = true; return; }
    const { text, spans } = readEditable(picked.node);
    const { start, end } = picked;
    const chips = PAPER_STYLE_GROUPS.flatMap((g) => [
      el('span', { class: 'pbv-style-group', text: g.label }),
      ...g.options.map((o) => {
        const on = hasPaperStyle(spans, start, end, o.key, o.value);
        return btn(o.label, () => applyStyle(o.key, o.value), `pbv-style-chip${on ? ' is-on' : ''}`, { 'aria-pressed': String(on) });
      }),
    ]);
    bubble.replaceChildren(
      el('span', { class: 'pbv-style-title', text: `글 꾸미기 · ${Array.from(text.slice(start, end)).length}자` }),
      el('div', { class: 'pbv-style-row' }, ...chips, btn('꾸미기 지우기', () => applyStyle(null, null), 'pbv-style-chip pbv-style-clear')));
    bubble.hidden = false;
    // 고른 글 바로 위에, 자리가 없으면 바로 아래에 (고른 글을 가리지 않게)
    const sel = document.getSelection();
    const rect = (sel?.rangeCount ? sel.getRangeAt(0) : null)?.getBoundingClientRect() ?? picked.node.getBoundingClientRect();
    const base = root.getBoundingClientRect();
    const above = rect.top - base.top - bubble.offsetHeight - 8;
    bubble.style.setProperty('--pbv-style-top', `${above >= 44 ? above : rect.bottom - base.top + 8}px`);
  }

  const code = el('textarea', { class: 'pbv-code', rows: 12, spellcheck: false, 'aria-label': '3D 종이 블록 원문' });
  const codeNote = el('p', { class: 'form-error', role: 'alert', hidden: true });
  const btn = (text, onclick, cls = '', more = {}) => el('button', { type: 'button', class: cls, text, onclick, ...more });
  const papers = () => model.sheets.map((s) => s.paper);
  const cur = () => model.sheets[sel]?.paper ?? null;
  /** @type {HTMLElement[]} */
  let wrappers = [];
  /** @type {HTMLElement | null} */
  let toolsBox = null;
  /** @type {HTMLElement | null} */
  let chipsBox = null;
  /** @type {HTMLElement | null} */
  let fitBox = null;

  function head() {
    const name = el('span', { class: 'pbv-name', text: model.head.name, 'data-ph': '보드 이름', 'aria-label': '보드 이름' });
    if (!reading && !codeOpen) {
      name.setAttribute('contenteditable', 'plaintext-only');
      name.addEventListener('input', () => { model.head.name = (name.textContent ?? '').replace(/\n/g, ' '); });
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
    }
    return el('div', { class: 'pbv-head' },
      el('span', { class: 'pbv-tag', text: '3D 종이' }), name,
      reading ? btn('↺ 종이 다시 붙이기', () => draw(), 'pbv-hb pbv-amber') : null,
      reading ? null : btn('{ }', toggleCode, `pbv-hb pbv-code-btn${codeOpen ? ' is-on' : ''}`, { 'aria-label': codeOpen ? '보며 고치기로 돌아가기' : '코드로 보기' }),
      codeOpen ? null : btn(reading ? '편집 모드로' : '독자 화면', () => { reading = !reading; draw(); }, `pbv-hb ${reading ? 'pbv-purple' : 'pbv-dark'}`));
  }

  function chips() {
    const list = el('div', { class: 'pbv-chiplist' }, ...model.sheets.map((s, i) => btn('', () => pick(i, true), `pbv-chip${i === sel ? ' is-on' : ''}`, { 'aria-pressed': String(i === sel) })));
    [...list.children].forEach((b, i) => {
      const p = model.sheets[i].paper;
      b.append(el('i', { class: `pbv-dot pbd-c-${p.color}`, 'aria-hidden': 'true' }), `종이 ${i + 1}${p.dropOnTap ? '🍂' : ''}`);
    });
    const add = btn('+ 종이 추가', addPaper, 'pbv-add', { disabled: model.sheets.length >= L.papers || undefined });
    return el('div', { class: 'pbv-chips' }, list, add);
  }

  function boardEdit() {
    const board = el('div', { class: `pbd-board pbd-bg-${model.head.bg}` });
    wrappers = model.sheets.map((s, i) => {
      const p = s.paper;
      const node = paperNode(p, { editing: true, field: (f, n) => {
        n.setAttribute('contenteditable', 'plaintext-only');
        n.setAttribute('spellcheck', 'false');
        n.setAttribute('data-ph', f === 'title' ? '제목 (비워도 됨)' : '내용을 입력하세요');
        n.setAttribute('aria-label', `종이 ${i + 1} ${f === 'title' ? '제목' : '본문'}`);
        n.dataset.field = f;
        n.addEventListener('input', () => { p[f] = editedText(n, f); });
        if (f === 'title') n.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
      } });
      node.dataset.i = String(i);
      node.classList.toggle('is-sel', i === sel);
      node.classList.toggle('is-fold', foldOn.has(p));
      node.append(el('span', { class: 'pbv-badge', text: `#${i + 1} 선택됨${p.dropOnTap ? ' · 🍂' : ''}` }),
        ...[['tl', '◤'], ['tr', '◥'], ['bl', '◣'], ['br', '◢']].map(([k, g]) => el('b', { class: `pbv-h pbv-h-${k}`, 'data-corner': k, 'aria-label': '모서리 접기 (끌기)', text: g })));
      return node;
    });
    board.append(...wrappers);
    board.addEventListener('pointerdown', onPointer);
    fitBox = el('div', { class: 'pbd-fit' }, board);
    return el('div', { class: 'b-paperboard pbd-editing pbv-boardwrap' }, fitBox);
  }

  function boardRead() {
    const host = el('div', { class: 'pbv-readwrap' });
    const block = { name: model.head.name, boardBg: model.head.bg, papers: papers().map((p) => normalizePaper(p)) };
    drawPaperboard(block, { text: (s) => s, append: (n) => host.append(n), onDispose: (fn) => disposers.push(fn) });
    return host;
  }

  function scale() {
    const v = fitBox ? parseFloat(getComputedStyle(fitBox).getPropertyValue('--pbd-scale')) : 1;
    return v > 0 ? v : 1;
  }

  function bringFront(i) {
    const p = model.sheets[i]?.paper;
    if (!p) return;
    const top = Math.max(0, ...papers().map((q) => q.z));
    if (p.z === top && papers().filter((q) => q.z === top).length === 1) return;
    if (top + 1 > L.z[1]) {
      [...model.sheets].sort((a, b) => a.paper.z - b.paper.z).forEach((s, k) => { s.paper.z = k + 1; });
    }
    p.z = Math.max(0, ...papers().map((q) => q.z)) + 1;
    model.sheets.forEach((s, k) => wrappers[k]?.style.setProperty('--z', String(s.paper.z)));
  }

  function pick(i, front = false) {
    if (front) bringFront(i);
    if (sel === i) return;
    sel = i;
    wrappers.forEach((w, k) => w.classList.toggle('is-sel', k === sel));
    redrawChips();
    redrawTools();
  }

  /** 종이 끌기 · 모서리 접기 · 글 누르기 */
  function onPointer(e) {
    const wrap = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('.pbd-pw'));
    if (!wrap) return;
    const i = Number(wrap.dataset.i);
    const p = model.sheets[i].paper;
    const text = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('[data-field]'));
    pick(i, true);
    if (text) {
      const f = /** @type {'title'|'body'} */ (text.dataset.field);
      if (target !== f) { target = f; redrawTools(); }
      return;
    }
    e.preventDefault();
    const active = /** @type {HTMLElement | null} */ (document.activeElement);
    if (active?.isContentEditable) active.blur();
    const sx = e.clientX, sy = e.clientY, k = scale();
    const handle = /** @type {HTMLElement | null} */ (/** @type {HTMLElement} */ (e.target).closest('.pbv-h'));
    let move;
    if (handle) {
      const corner = /** @type {'tl'|'tr'|'bl'|'br'} */ (handle.dataset.corner);
      const v0 = p.fold[corner], a = -p.tilt * Math.PI / 180;
      const paperEl = /** @type {HTMLElement} */ (wrap.querySelector('.pbd-paper'));
      const flap = /** @type {HTMLElement} */ (wrap.querySelector(`.pbd-flap[data-corner="${corner}"]`));
      move = (ev) => {
        const dx = (ev.clientX - sx) / k, dy = (ev.clientY - sy) / k;
        const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
        const inward = corner === 'tl' ? (lx + ly) / 2 : corner === 'tr' ? (-lx + ly) / 2 : corner === 'bl' ? (lx - ly) / 2 : (-lx - ly) / 2;
        p.fold[corner] = Math.round(clamp(v0 + inward, ...L.fold));
        paperEl.style.setProperty('--clip', paperClip(p.fold));
        setFlap(flap, p.fold[corner]);
      };
    } else {
      const x0 = p.x, y0 = p.y;
      move = (ev) => {
        p.x = Math.round(clamp(x0 + (ev.clientX - sx) / k, ...L.x));
        p.y = Math.round(clamp(y0 + (ev.clientY - sy) / k, ...L.y));
        wrap.style.setProperty('--x', `${p.x}px`);
        wrap.style.setProperty('--y', `${p.y}px`);
      };
    }
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  function tools() {
    const p = cur();
    if (!p) return el('div', { class: 'pbv-tools' }, el('div', { class: 'pbv-util' }, el('span', { text: '종이가 없어요. + 종이 추가를 눌러요.' })));
    const w = target;
    const set = (fn, full = true) => () => { fn(); full ? drawBoardAndTools() : redrawTools(); };
    const b = (text, on, onclick, cls = 'pbv-b', more = {}) => btn(text, onclick, `${cls}${on ? ' is-on' : ''}`, { 'aria-pressed': String(Boolean(on)), ...more });
    const tabs = el('div', { class: 'pbv-tabs', role: 'tablist' }, ...TABS.map(([k, label]) => btn(label, () => { tab = k; redrawTools(); }, `pbv-tab${tab === k ? ' is-on' : ''}`, { role: 'tab', 'aria-selected': String(tab === k) })));
    /** @type {Array<HTMLElement | null>} */
    let panel = [];
    if (tab === 'color') {
      panel = [
        el('div', { class: 'pbv-row' }, el('span', { class: 'pbv-lab', text: '종이 색' }),
          ...PAPER_COLORS.map((c) => btn('', set(() => { p.color = c; redrawChips(); }), `pbv-sw pbd-c-${c}${p.color === c ? ' is-on' : ''}`, { 'aria-label': `${PAPER_COLOR_NAMES[c]} 종이`, 'aria-pressed': String(p.color === c) }))),
        el('div', { class: 'pbv-row' },
          el('div', { class: 'pbv-seg', role: 'group', 'aria-label': '고칠 글' },
            b('제목', w === 'title', () => { target = 'title'; redrawTools(); }), b('본문', w === 'body', () => { target = 'body'; redrawTools(); })),
          ...PAPER_FONTS.map((f) => b(PAPER_FONT_NAMES[f], p[`${w}Font`] === f, set(() => { p[`${w}Font`] = f; ensurePaperFonts([p]); })))),
        el('div', { class: 'pbv-row' }, el('span', { class: 'pbv-lab is-small', text: `${w === 'title' ? '제목' : '본문'} 글자 스타일` }),
          el('span', { class: 'pbv-grp' }, ...ALIGNS.map(([a, label]) => b(label, p[`${w}Align`] === a, set(() => { p[`${w}Align`] = a; }), `pbv-b pbv-b24 pbv-al-${a}`, { 'aria-label': `${label} 정렬` }))),
          b('I 기울기', p[`${w}Italic`], set(() => { p[`${w}Italic`] = !p[`${w}Italic`]; }), 'pbv-b pbv-b24 pbv-ital'),
          el('span', { class: 'pbv-step' },
            btn('A-', set(() => { p[`${w}Size`] = clamp(p[`${w}Size`] - 1, ...L.size); }), 'pbv-b pbv-b24 pbv-plain', { 'aria-label': '글자 작게' }),
            el('span', { class: 'pbv-n', text: String(p[`${w}Size`]) }),
            btn('A+', set(() => { p[`${w}Size`] = clamp(p[`${w}Size`] + 1, ...L.size); }), 'pbv-b pbv-b24 pbv-plain', { 'aria-label': '글자 크게' }))),
      ];
    } else if (tab === 'size') {
      const slider = (label, key, range, step, unit) => {
        const out = el('b', { text: `${p[key]}${unit}` });
        const input = el('input', { type: 'range', min: String(range[0]), max: String(range[1]), step: String(step), value: String(p[key]), 'aria-label': label });
        input.addEventListener('input', () => {
          p[key] = Number(/** @type {HTMLInputElement} */ (input).value);
          out.textContent = `${p[key]}${unit}`;
          const wrap = wrappers[sel];
          if (key === 'widthPx') wrap?.style.setProperty('--w', `${p.widthPx}px`);
          if (key === 'minHeight') /** @type {HTMLElement | null} */ (wrap?.querySelector('.pbd-paper'))?.style.setProperty('--h', `${p.minHeight}px`);
          if (key === 'tilt') wrap?.style.setProperty('--tilt', `${p.tilt}deg`);
          const util = root.querySelector('.pbv-util-text');
          if (util) util.textContent = utilText(p);
        });
        return el('label', { class: 'pbv-slider' }, el('span', {}, label, out), input);
      };
      const fold = foldOn.has(p);
      panel = [
        el('div', { class: 'pbv-sliders' }, slider('가로', 'widthPx', L.width, 1, ''), slider('세로', 'minHeight', L.height, 1, ''), slider('기울기', 'tilt', L.tilt, 0.5, '°')),
        el('div', { class: 'pbv-fx' },
          b(`🍃 팔랑임 ${p.flutter ? 'ON' : 'OFF'}`, p.flutter, set(() => { p.flutter = !p.flutter; }), 'pbv-b pbv-fx-green'),
          b(`🍂 떨어짐 ${p.dropOnTap ? 'ON' : 'OFF'}`, p.dropOnTap, set(() => { p.dropOnTap = !p.dropOnTap; redrawChips(); }), 'pbv-b pbv-fx-amber'),
          b(`✂️ 4면 접기 ${fold ? 'ON' : 'OFF'}`, fold, set(() => { if (fold) foldOn.delete(p); else foldOn.add(p); }), 'pbv-b pbv-fx-red'),
          btn('접힘 펴기', set(() => { p.fold = { tl: 0, tr: 0, bl: 0, br: 0 }; }), 'pbv-b pbv-flat')),
      ];
    } else if (tab === 'pin') {
      panel = [el('div', { class: 'pbv-row' }, el('span', { class: 'pbv-lab', text: '고정수단' }),
        ...PAPER_PINS.map((k) => b(PAPER_PIN_NAMES[k], p.pin === k, set(() => { p.pin = k; }), 'pbv-b pbv-b10')))];
    } else {
      panel = [el('div', { class: 'pbv-row' }, el('span', { class: 'pbv-lab', text: '뒤 보드' }),
        ...PAPERBOARD_BGS.map((k) => b(PAPERBOARD_BG_NAMES[k], model.head.bg === k, set(() => { model.head.bg = k; }))))];
    }
    return el('div', { class: 'pbv-tools' }, tabs, el('div', { class: 'pbv-panel', role: 'tabpanel' }, ...panel),
      el('div', { class: 'pbv-util' }, el('span', { class: 'pbv-util-text', text: utilText(p) }),
        btn('맨 앞으로', () => { bringFront(sel); }, 'pbv-u'),
        btn('복제', duplicate, 'pbv-u', { disabled: model.sheets.length >= L.papers || undefined }),
        btn('삭제', remove, 'pbv-u pbv-del')));
  }
  const utilText = (p) => `종이 ${sel + 1} · ${p.widthPx}×${p.minHeight}px`;

  function addPaper() {
    if (model.sheets.length >= L.papers) return;
    const p = normalizePaper(blankPaper(model.sheets.length), model.sheets.length);
    p.z = Math.min(L.z[1], Math.max(0, ...papers().map((q) => q.z)) + 1);
    model.sheets.push({ paper: p, orig: null, lines: [] });
    sel = model.sheets.length - 1;
    target = 'title';
    drawBoardAndTools();
  }
  function duplicate() {
    const p = cur();
    if (!p || model.sheets.length >= L.papers) return;
    const q = structuredClone(p);
    q.x = clamp(q.x + 16, ...L.x);
    q.y = clamp(q.y + 16, ...L.y);
    q.z = Math.min(L.z[1], Math.max(0, ...papers().map((r) => r.z)) + 1);
    model.sheets.push({ paper: q, orig: null, lines: [] });
    sel = model.sheets.length - 1;
    drawBoardAndTools();
  }
  function remove() {
    if (sel < 0) return;
    model.sheets.splice(sel, 1);
    sel = model.sheets.length ? Math.min(sel, model.sheets.length - 1) : -1;
    drawBoardAndTools();
  }

  function redrawChips() { const next = chips(); chipsBox?.replaceWith(next); chipsBox = next; }
  function redrawTools() { const next = tools(); toolsBox?.replaceWith(next); toolsBox = next; }
  function drawBoardAndTools() { draw(); }

  function toggleCode() {
    if (codeOpen) {
      const next = readPaperboardSource(code.value);
      if (!next) { codeNote.hidden = false; codeNote.textContent = '첫 줄이 [3D 종이: 이름 | 코르크]여야 화면으로 볼 수 있어요.'; return; }
      model = next;
      sel = model.sheets.length ? 0 : -1;
      codeOpen = false;
    } else {
      code.value = writePaperboardSource(model);
      codeOpen = true;
      reading = false;
    }
    codeNote.hidden = true;
    draw();
  }

  function draw() {
    for (const fn of disposers) fn();
    disposers = [];
    ensurePaperFonts(papers());
    root.classList.toggle('is-reading', reading);
    picked = null;
    if (codeOpen) { root.replaceChildren(head(), code, codeNote); return; }
    if (reading) { root.replaceChildren(head(), boardRead()); return; }
    chipsBox = chips();
    const boardWrap = boardEdit();
    toolsBox = tools();
    root.replaceChildren(head(), chipsBox, boardWrap, toolsBox, bubble);
    drawBubble();
    if (fitBox) fitBoard(fitBox, fitBox.firstElementChild, (fn) => disposers.push(fn));
  }
  draw();
  return { node: root, value: () => (codeOpen ? code.value : writePaperboardSource(model)) };
}

