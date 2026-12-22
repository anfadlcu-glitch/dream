/**
 * 여권 도장 보며 고치기: 펼친 비자 면(또는 표지)을 그대로 보여 주고 글자를 눌러 바로 고쳐요.
 * 도장·비자 색, 칸 넣고 빼기, 찍기(자동/탭), 색종이, 날짜. 「▶ 연출 보기」로 독자 화면처럼 재생.
 * 본문은 드래그하면 글 꾸미기 풍선 ({{글꾸: …}}).
 */
import { el } from '../../reader/dom.js';
import { drawPassport } from '../../reader/blocks/passport.js?v=ppr1';
import { paintTools } from './paint-panel.js?v=ppr1';
import { takePaint, paintLine } from '../../engine/block-paint.js?v=ppr1';
import { styleBubble, fillEditable, richMarkup } from './style-bubble.js?v=ppr1';
import {
  defaultPassport, readPassportLine, writePassportSource, stampDate, normalizePassport,
  STAMP_COLORS, STAMP_COLOR_NAMES, VISA_COLORS, VISA_COLOR_NAMES, PASSPORT_LIMITS,
} from '../../engine/passport.js?v=pp3';

const HEAD = /^\s*\[(여권\s*도장|여권|입국\s*심사|입국\s*도장)(?:\s*[:：][^\]]*)?\]\s*$/;

/** 원고 → 모양 (머리 줄이 아니면 null) */
export function readPassportSource(raw) {
  const { paint, lines: rows } = takePaint('passport', String(raw).split(/\r\n|\n|\r/));
  if (!HEAD.test(rows[0] ?? '')) return null;
  const block = defaultPassport();
  const state = { field: null };
  let indent = '';
  for (const row of rows.slice(1)) {
    if (!row.trim()) continue;
    if (!indent) indent = row.match(/^\s*/)[0];
    readPassportLine(block, row.trim(), state);
  }
  return { head: rows[0].trim(), indent: indent || '  ', block: { ...normalizePassport(block), paint } };
}

/** 머리 줄 바로 아래에 꾸밈 줄 */
export function withPaint(text, indent, paint) {
  const [head, ...rest] = text.split('\n');
  return [head, ...(paintLine(paint) ? [`${indent}${paintLine(paint)}`] : []), ...rest].join('\n');
}

export function passportVisualFields(raw) {
  const src = readPassportSource(raw);
  if (!src) return null;
  const m = src.block;
  const first = JSON.stringify(m);
  let mode = 'page'; // page | cover | play
  /** @type {Array<() => void>} */
  let disposers = [];
  const root = el('div', { class: 'ppv' });
  /** @type {HTMLElement | null} */
  let stage = null;
  const look = () => (m.visa.on ? '' : 'novisa');
  let lastLook = look();
  const paint = paintTools('passport', { get: () => m.paint, redraw: () => draw(), look,
    set: (v) => {
      // 표지색을 고르면 표지를, 안쪽 색을 고르면 비자 면을 보여 줘요
      const changed = (/** @type {string[]} */ ...keys) => keys.some((k) => (m.paint[k] ?? null) !== (v[k] ?? null));
      const next = changed('paper', 'stamp', 'visa') ? 'page' : changed('cover') ? 'cover' : mode;
      m.paint = v;
      if (mode !== 'play' && next !== mode) { mode = next; drawStage(); }
    },
    nodes: () => [...root.querySelectorAll('.b-passport')] });
  const bubble = styleBubble(root, {
    field: '.ppv-rich',
    off: () => mode !== 'page',
    onChange: (_n, markup) => { m.body = markup.slice(0, PASSPORT_LIMITS.bodyRaw); },
  });
  const btn = (text, onclick, cls = 'ppv-btn', more = {}) => el('button', { type: 'button', class: cls, text, onclick, ...more });
  const seg = (label, on, onclick) => btn(label, onclick, `ppv-seg${on ? ' is-on' : ''}`, { 'aria-pressed': String(on) });

  /** 한 줄 글 칸: 고치면 바로 모양에 */
  function line(tag, cls, value, label, set, max = PASSPORT_LIMITS.short, hint = label) {
    const n = el(tag, { class: `${cls} ppv-edit`, contenteditable: 'plaintext-only', role: 'textbox', 'aria-label': label, 'data-placeholder': hint, spellcheck: 'false', text: value });
    n.addEventListener('input', () => set(n.textContent.replace(/\n/g, ' ').slice(0, max)));
    n.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); n.blur(); } });
    return n;
  }

  function cover() {
    const c = m.cover;
    return el('div', { class: 'pp-cover ppv-cover' },
      el('div', { class: 'pp-cf' },
        el('div', { class: 'pp-emb' }),
        line('p', 'pp-cko', c.country, '나라 이름', (v) => { c.country = v; }),
        line('p', 'pp-cen', c.countryEn, '나라 영문', (v) => { c.countryEn = v; }),
        el('div', { class: 'pp-title' },
          line('span', 'ppv-title-ko', c.title, '여권 글자', (v) => { c.title = v; }), el('br'),
          line('span', 'ppv-title-en', c.titleEn, '여권 영문', (v) => { c.titleEn = v; })),
        el('div', { class: 'pp-chip' })));
  }

  /** 날짜를 비웠거나 '오늘'이면 독자가 읽는 날이 찍혀요 */
  const auto = (date) => !date || stampDate(date) !== date;

  function page() {
    const st = m.stamp, v = m.visa;
    const body = el('p', { class: 'pp-body ppv-rich', contenteditable: 'true', role: 'textbox', 'aria-label': '본문 · 드래그하면 글 꾸미기', 'data-placeholder': '본문 (없어도 돼요)', spellcheck: 'false' });
    fillEditable(body, m.body);
    body.addEventListener('input', () => { m.body = richMarkup(body).slice(0, PASSPORT_LIMITS.bodyRaw); });
    const stamp = el('div', { class: `pp-stamp c-${st.color}` },
      line('small', 'ppv-s-top', st.top, '도장 위 글', (x) => { st.top = x; }),
      line('b', 'ppv-s-word', st.word, '도장 글자', (x) => { st.word = x; stamp.style.setProperty('--n', String(Math.max(6, Array.from(x).length))); }, 16),
      line('span', 'ppv-s-date', auto(st.date) ? '' : st.date, '도장 날짜 (비우면 읽는 날)', (x) => {
        st.date = x.trim();
        const box = /** @type {HTMLInputElement | null} */ (root.querySelector('.ppv-date'));
        if (box) box.value = st.date;
      }, 24, stampDate('')),
      line('small', 'ppv-s-bottom', st.bottom, '도장 아래 글', (x) => { st.bottom = x; }));
    stamp.style.setProperty('--n', String(Math.max(6, Array.from(st.word).length)));
    const visa = v.on ? el('div', { class: `pp-visa v-${v.color}` },
      el('div', { class: 'pp-vh' },
        line('span', '', v.label, '비자 이름', (x) => { v.label = x; }),
        line('span', '', v.code, '번호', (x) => { v.code = x; }, 16)),
      line('b', '', v.title, '비자 제목', (x) => { v.title = x; }),
      line('p', '', v.sub, '설명', (x) => { v.sub = x; }, 60),
      ...v.rows.map((r, i) => el('div', { class: 'pp-vrow' },
        line('span', '', r.k, '칸 이름', (x) => { r.k = x; }, 16),
        line('span', '', r.v, '칸 내용', (x) => { r.v = x; }),
        btn('×', () => { v.rows.splice(i, 1); draw(); }, 'ppv-x', { 'aria-label': `${i + 1}번째 칸 지우기` }))),
      v.rows.length < PASSPORT_LIMITS.rows ? btn('+ 칸 추가', () => { v.rows.push({ k: 'NAME', v: '' }); draw(); }, 'ppv-addrow') : null) : null;
    return el('div', { class: 'pp-pg' },
      el('div', { class: 'pp-pgh' },
        line('span', '', m.head[0], '왼쪽 머리글', (x) => { m.head[0] = x; }),
        line('span', '', m.head[1], '오른쪽 머리글', (x) => { m.head[1] = x; })),
      body,
      el('div', { class: 'pp-zone' }, el('div', { class: 'pp-ink' }), stamp),
      visa,
      line('p', 'pp-mrz', m.mrz, '아래 기계 판독 줄', (x) => { m.mrz = x; }, PASSPORT_LIMITS.mrz));
  }

  function options() {
    const chips = (list, names, cur, set) => el('span', { class: 'ppv-chips' },
      ...list.map((k) => seg(names[k], cur === k, () => { set(k); draw(); })));
    const date = el('input', { class: 'ppv-date', type: 'text', value: m.stamp.date, placeholder: '비우면 읽는 날', 'aria-label': '도장 날짜', maxlength: '24' });
    date.addEventListener('input', () => { m.stamp.date = date.value.trim(); });
    date.addEventListener('change', draw);
    const row = (label, ...kids) => el('div', { class: 'ppv-opt' }, el('span', { class: 'ppv-label', text: label }), ...kids);
    return el('div', { class: 'ppv-opts' },
      row('도장 색', chips(STAMP_COLORS, STAMP_COLOR_NAMES, m.stamp.color, (k) => { m.stamp.color = k; })),
      row('도장 날짜', date),
      row('비자 카드', el('span', { class: 'ppv-chips' },
        seg('보이기', m.visa.on, () => { m.visa.on = true; draw(); }),
        seg('숨기기', !m.visa.on, () => { m.visa.on = false; draw(); }))),
      m.visa.on ? row('비자 색', chips(VISA_COLORS, VISA_COLOR_NAMES, m.visa.color, (k) => { m.visa.color = k; })) : null,
      row('도장 찍기', el('span', { class: 'ppv-chips' },
        seg('저절로 쾅', !m.tap, () => { m.tap = false; draw(); }),
        seg('독자가 탭', m.tap, () => { m.tap = true; draw(); }))),
      row('색종이', el('span', { class: 'ppv-chips' },
        seg('켜기', m.confetti, () => { m.confetti = true; draw(); }),
        seg('끄기', !m.confetti, () => { m.confetti = false; draw(); }))));
  }

  function play() {
    const box = el('div', { class: 'ppv-play' });
    drawPassport(structuredClone(m), {
      append: (n) => box.append(n), text: (t) => t, onDispose: (fn) => disposers.push(fn),
      wait: (ms) => new Promise((r) => setTimeout(r, ms)),
    });
    return box;
  }

  const makeStage = () => {
    if (mode === 'play') return play();
    const book = el('div', { class: 'pp-book' }, mode === 'cover' ? cover() : null, el('div', { class: 'pp-edge' }), page());
    return el('div', { class: `b-passport is-still is-slam${mode === 'cover' ? ' ppv-is-cover' : ' is-open'}` }, el('div', { class: 'pp-desk' }, book));
  };
  const tabs = () => el('span', { class: 'ppv-segs' },
    seg('비자 면', mode === 'page', () => { mode = 'page'; draw(); }),
    seg('표지', mode === 'cover', () => { mode = 'cover'; draw(); }));
  /** 색을 고르는 중에 면만 바꾸기 (조절판은 그대로 둬야 색 고르는 창이 안 닫혀요) */
  function drawStage() {
    const next = makeStage();
    stage?.replaceWith(next);
    stage = next;
    root.querySelector('.ppv-segs')?.replaceWith(tabs());
    bubble.reset();
  }

  function draw() {
    for (const fn of disposers.splice(0)) fn();
    if (look() !== lastLook) { lastLook = look(); paint.reset(); }
    const top = el('div', { class: 'ppv-top' },
      tabs(), paint.button('ppv-btn'),
      btn(mode === 'play' ? '✎ 편집으로' : '▶ 연출 보기', () => { mode = mode === 'play' ? 'page' : 'play'; draw(); }, 'ppv-btn ppv-play-btn'));
    stage = makeStage();
    root.replaceChildren(...[top, paint.panel(),
      el('p', { class: 'ppv-hint', text: mode === 'play' ? '독자 화면처럼 재생해요. 도장을 탭으로 바꿨다면 도장 칸을 눌러 보세요.' : '점선 칸을 누르면 바로 쓸 수 있어요. 「표지」를 누르면 겉면도 고쳐요. 본문을 드래그하면 떨림·타자 같은 꾸미기를 줄 수 있어요.' }),
      stage, mode === 'play' ? null : options(), bubble.node].filter(Boolean));
    bubble.reset();
    paint.show();
  }
  draw();
  return {
    node: root,
    value: () => (JSON.stringify(m) === first ? raw : withPaint(writePassportSource(m, src.indent, src.head), src.indent, m.paint)),
  };
}
