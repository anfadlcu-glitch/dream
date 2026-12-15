// @ts-check
/**
 * [3D 종이] 보드 (paperboard): 보드 위에 종이 여러 장을 자유롭게 겹쳐 붙여요.
 *   - 팔랑임: CSS 3D로 바람에 팔랑
 *   - 떨어짐: 독자가 누르면 흔들리며 떨어져 사라지고, 뒤에 가려진 종이가 보여요. [↺ 종이 다시 붙이기]로 되돌려요.
 *   - 종이 글 속 [[스포: 글]]은 눌러서, [[검열: 글]]은 문질러서 보여요.
 * 글은 모두 textContent로만 넣고, 색은 tokens.css 변수(클래스)로만 칠해요.
 */
import { el, formatClass } from '../dom.js';
import { ensureReaderFont } from '../font-options.js';
import { PAPERBOARD_SIZE, PAPER_CORNERS, paperClip, paperTextParts, decodePaperStyles, paperStyleChunks } from '../../engine/paperboard.js?v=pbs1';

const TYPING = ['typewriter', 'typewriterSound'];
const STYLE_LABEL = (format) => Object.entries(format).map(([k, v]) => `${k}:${v}`).join(' ');

const ROUND_CSS = new URL('../../../css/fonts/gowun-dodum/gowun-dodum.css', import.meta.url).href;

/** 종이에 쓰인 글꼴 파일을 불러와요 (정해진 글꼴만) */
export function ensurePaperFonts(papers, doc = document) {
  const used = new Set(papers.flatMap((p) => [p.titleFont, p.bodyFont]));
  if (used.has('serif')) ensureReaderFont('classic', doc);
  if (used.has('hand')) ensureReaderFont('scribble', doc);
  if (used.has('round') && ![...doc.querySelectorAll('link[rel="stylesheet"]')].some((l) => /gowun-dodum\.css/.test(l.getAttribute('href') ?? ''))) {
    doc.head.append(el('link', { rel: 'stylesheet', href: ROUND_CSS }));
  }
}

/** 모서리 접힘 플랩 크기만 바꾸기 (편집기에서 끌 때 전체를 다시 그리지 않으려고) */
export function setFlap(flap, s) {
  flap.style.setProperty('--s', `${s}px`);
  flap.classList.toggle('is-flat', !s);
}

/**
 * 종이 한 장의 DOM
 * @param {any} p 종이 값 (normalizePaper를 거친 값)
 * @param {{ text?: (s: string) => string, editing?: boolean, hint?: boolean, field?: (f: 'title'|'body', node: HTMLElement) => void, typers?: Array<{ span: HTMLElement, parts: Array<{ text: string, hide?: 'tap'|'rub' }>, sound: boolean }> }} [opt]
 */
export function paperNode(p, opt = {}) {
  const fill = opt.text ?? ((s) => s);
  const textNode = (tag, field) => {
    const node = el(tag, {
      class: `pbd-${field} pbd-font-${p[`${field}Font`]}${p[`${field}Italic`] ? ' pbd-italic' : ''}`,
      vars: { '--fs': `${p[`${field}Size`]}px`, '--al': p[`${field}Align`] },
    });
    if (opt.editing) fillEditable(node, p[field]);
    else fillStyled(node, p[field], fill, opt.typers);
    opt.field?.(field, node);
    return node;
  };
  const showTitle = opt.editing || p.title.trim() !== '';
  const paper = el('div', { class: 'pbd-paper', vars: { '--h': `${p.minHeight}px`, '--clip': paperClip(p.fold) } },
    showTitle ? textNode('h4', 'title') : null,
    textNode('p', 'body'),
    opt.hint ? el('span', { class: 'pbd-hint', 'aria-hidden': 'true', text: '🍂 탭해서 떼기' }) : null);
  const flaps = PAPER_CORNERS.map((k) => {
    const flap = el('i', { class: `pbd-flap k-${k}`, 'aria-hidden': 'true', 'data-corner': k });
    setFlap(flap, p.fold[k]);
    return flap;
  });
  const pin = p.pin === 'tape' ? el('i', { class: 'pbd-tape', 'aria-hidden': 'true' })
    : p.pin === 'none' ? null : el('i', { class: `pbd-pin pbd-${p.pin}`, 'aria-hidden': 'true' });
  return el('div', {
    class: `pbd-pw pbd-c-${p.color}`,
    vars: { '--x': `${p.x}px`, '--y': `${p.y}px`, '--w': `${p.widthPx}px`, '--z': String(p.z), '--tilt': `${p.tilt}deg` },
  }, el('div', { class: `pbd-3d${p.flutter ? ' is-flutter' : ''}` }, paper, ...flaps, pin));
}

/** 꾸민 조각 → <span class="fmt-inline fmt-…"> (정해진 꾸미기 이름만 클래스로) */
function styledSpan(format, extra = '') {
  const cls = formatClass(format);
  return el('span', { class: `fmt-inline ${cls}${extra}`.trim() });
}

/** 독자 화면: {{글꾸: …}} 꾸미기 + [[스포]]·[[검열]] 숨김. 타자 조각은 typers에 넘겨 나중에 한 글자씩 */
function fillStyled(node, markup, fill, typers) {
  const { text, spans } = decodePaperStyles(markup);
  for (const chunk of paperStyleChunks(text, spans)) {
    const parts = paperTextParts(fill(chunk.text));
    const styled = Object.keys(chunk.format).length;
    const host = styled ? styledSpan(chunk.format) : node;
    if (typers && TYPING.includes(chunk.format.anim)) typers.push({ span: host, parts, sound: chunk.format.anim === 'typewriterSound' });
    else for (const part of parts) host.append(part.hide ? hiddenText(part.text, part.hide) : part.text);
    if (styled) node.append(host);
  }
}

/** 편집기: 꾸민 조각은 보이는 그대로(태그 없이) 칠하고, 고칠 때 다시 원고 글로 읽어요 (readEditable) */
export function fillEditable(node, markup) {
  const { text, spans } = decodePaperStyles(markup);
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

/** 독자 화면: 타자 조각을 차례로 한 글자씩 (숨김 칸은 바로) */
async function typeAll(typers, ctx) {
  const wait = (ms) => (ctx.wait ? ctx.wait(ms) : new Promise((r) => setTimeout(r, ms)));
  for (const { span, parts, sound } of typers) {
    span.classList.add('typing');
    for (const part of parts) {
      if (part.hide) { span.append(hiddenText(part.text, part.hide)); continue; }
      const t = document.createTextNode('');
      span.append(t);
      for (const ch of Array.from(part.text)) {
        if (!span.isConnected) return;
        t.data += ch;
        if (sound && ch.trim()) ctx.typingTick?.();
        await wait(ch === '\n' ? 220 : 45);
      }
    }
    span.classList.remove('typing');
  }
}

/** [[스포: 글]] 누르면 보임 / [[검열: 글]] 문지르면 보임 */
function hiddenText(text, kind) {
  const span = el('span', {
    class: `pbd-hide is-${kind}`, role: 'button', tabindex: '0', text,
    'aria-label': kind === 'tap' ? '가려진 글 · 눌러서 보기' : '긁어서 보는 글 · 문지르거나 Enter',
  });
  const show = () => {
    span.classList.add('is-shown');
    span.removeAttribute('role');
    span.removeAttribute('tabindex');
    span.removeAttribute('aria-label');
  };
  span.addEventListener('keydown', (e) => {
    if (span.classList.contains('is-shown') || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    e.stopPropagation();
    show();
  });
  if (kind === 'tap') {
    span.addEventListener('click', (e) => { if (!span.classList.contains('is-shown')) { e.stopPropagation(); show(); } });
    return span;
  }
  let rubbed = 0, last = null;
  span.addEventListener('pointerdown', (e) => { last = { x: e.clientX, y: e.clientY }; e.stopPropagation(); });
  span.addEventListener('pointermove', (e) => {
    if (span.classList.contains('is-shown') || !(e.buttons || e.pointerType === 'touch')) return;
    if (last) rubbed += Math.hypot(e.clientX - last.x, e.clientY - last.y);
    last = { x: e.clientX, y: e.clientY };
    if (rubbed > 140) show();
  });
  span.addEventListener('click', (e) => e.stopPropagation());
  return span;
}

/** 보드 칸: 화면이 좁으면 보드 전체를 줄여 맞춰요 (편집기와 같은 356×390 칸) */
export function fitBoard(fit, board, onDispose) {
  const resize = () => {
    const w = fit.clientWidth;
    fit.style.setProperty('--pbd-scale', String(w > 0 ? Math.min(1, w / PAPERBOARD_SIZE.width) : 1));
  };
  resize();
  if (typeof ResizeObserver === 'function') {
    const watch = new ResizeObserver(resize);
    watch.observe(fit);
    onDispose?.(() => watch.disconnect());
  }
  return board;
}

export function drawPaperboard(block, ctx) {
  const papers = Array.isArray(block.papers) ? block.papers : [];
  ensurePaperFonts(papers);
  const board = el('div', { class: `pbd-board pbd-bg-${block.boardBg || 'cork'}` });
  const fit = el('div', { class: 'pbd-fit' }, board);
  const top = el('div', { class: 'pbd-top' });
  const name = block.name ? ctx.text(block.name) : '';
  const section = el('section', { class: 'b-paperboard', 'aria-label': `종이 보드${name ? `: ${name}` : ''}` }, top, fit);
  const gone = new Set();
  const reset = el('button', { type: 'button', class: 'pbd-reset', text: '↺ 종이 다시 붙이기', onclick: () => {
    for (const node of gone) node.classList.remove('is-gone', 'is-falling');
    gone.clear();
    reset.remove();
  } });
  const animate = !(ctx.instant || ctx.reduceMotion);
  /** @type {Array<{ span: HTMLElement, parts: Array<{ text: string, hide?: 'tap'|'rub' }>, sound: boolean }>} */
  const typers = [];
  papers.forEach((p) => {
    const node = paperNode(p, { text: ctx.text, hint: p.dropOnTap, typers: animate ? typers : undefined });
    if (p.dropOnTap) {
      node.classList.add('is-drop');
      node.setAttribute('role', 'button');
      node.setAttribute('tabindex', '0');
      node.setAttribute('aria-label', `${p.title ? `${ctx.text(p.title)} · ` : ''}눌러서 떼기`);
      const drop = () => {
        if (gone.has(node)) return;
        gone.add(node);
        if (!reset.isConnected) top.append(reset);
        const done = () => { node.classList.remove('is-falling'); node.classList.add('is-gone'); };
        if (ctx.instant || ctx.reduceMotion) return done();
        node.classList.add('is-falling');
        node.addEventListener('animationend', done, { once: true });
      };
      node.addEventListener('click', drop);
      node.addEventListener('keydown', (e) => {
        if (e.target !== node || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        drop();
      });
    }
    board.append(node);
  });
  ctx.append(section);
  fitBoard(fit, board, ctx.onDispose);
  if (!typers.length) return;
  // 타자 꾸미기: 보드가 화면에 보이면 시작해요
  if (typeof IntersectionObserver !== 'function') { typeAll(typers, ctx); return; }
  const seen = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    seen.disconnect();
    typeAll(typers, ctx);
  }, { threshold: 0.3 });
  seen.observe(board);
  ctx.onDispose?.(() => seen.disconnect());
}
