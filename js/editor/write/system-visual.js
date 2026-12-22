// @ts-check
/**
 * 시스템창 · 경고창 '보며 고치기'
 *
 * 독자가 보는 창 모양 그대로 제목·내용·버튼 글자를 눌러서 바로 써요. 원고 글이 언제나 원본이에요.
 *
 *   [시스템] 내용 / [시스템: 제목] 내용 / [경고] 내용 / [경고: 제목] 내용
 *   [시스템: 제목]      ← 내용을 머리줄에 안 쓰면 다음 줄들이 내용 (여러 줄)
 *   ? 버튼 글           ← 창 안의 버튼 (4개까지, -> #장면 · 들여쓴 반응 글 가능)
 *
 *   readSystemSource(raw)    글 → 편집용 모델 (시스템창이 아니면 null)
 *   writeSystemSource(m)     편집용 모델 → 글
 *   systemVisualFields(raw, { scenes })  { node, value(), newScenes() }
 */
import { el } from '../../reader/dom.js';
import { paintTools } from './paint-panel.js?v=ntc1';
import { takeHeadPaint, paintLine } from '../../engine/block-paint.js?v=ntc1';
import { readChoiceSource, writeChoiceSource, editable, gotoPanel, gotoTag } from './choice-visual.js?v=chv4';

const HEAD = /^(\s*)\[(시스템|경고)(?:\s*[:：]\s*([^\]]*))?\]\s*(.*)$/;
const DEFAULT_TITLES = { 시스템: '알림', 경고: '경고' };
const MAX_BUTTONS = 4;
const one = (s, max) => String(s ?? '').replace(/[\r\n]+/g, ' ').replace(/[\]]/g, '').slice(0, max).trim();

/**
 * @typedef {import('./choice-visual.js?v=chv4').ChoiceModel} ChoiceModel
 * @typedef {{ nl: string, indent: string, kind: '시스템' | '경고', title: string, text: string, head: string, bodyLines: string[], paint: Record<string, any>, dirty: boolean, buttons: ChoiceModel }} SystemModel
 */

/** @param {string} raw @returns {SystemModel | null} */
export function readSystemSource(raw) {
  const nl = raw.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  const { paint, lines } = takeHeadPaint('system', raw.split(/\r\n|\n|\r/));
  const h = lines[0]?.match(HEAD);
  if (!h) return null;
  const at = lines.findIndex((l, i) => i > 0 && l.trim().startsWith('?') && !/^\s/.test(l));
  const bodyLines = lines.slice(1, at < 0 ? lines.length : at);
  if (h[4].trim() && bodyLines.some((l) => l.trim())) return null; // 머리줄에 내용이 있는데 아래에 다른 줄이 또 있으면 여기서 고치지 않아요
  const rest = at < 0 ? '' : lines.slice(at).join(nl);
  const buttons = rest ? readChoiceSource(rest) : { nl, indent: '  ', opts: [] };
  if (!buttons) return null;
  return {
    nl, indent: h[1], kind: /** @type {'시스템' | '경고'} */ (h[2]), title: (h[3] ?? '').trim(),
    text: h[4].trim() || bodyLines.map((l) => l.trim()).filter(Boolean).join('\n'),
    head: lines[0], bodyLines, paint, dirty: false, buttons,
  };
}

/** @param {SystemModel} m */
export function writeSystemSource(m) {
  const lines = String(m.text ?? '').split(/\r\n|\n|\r/).map((l) => l.replace(/[\]]/g, '').trim().replace(/^\?+\s*/, '').slice(0, 1000)).filter(Boolean);
  const title = one(m.title, 40);
  const out = !m.dirty ? [m.head, ...m.bodyLines.filter((l) => l.trim())]
    : lines.length <= 1 ? [`${m.indent}[${m.kind}${title ? `: ${title}` : ''}] ${lines[0] ?? ''}`.trimEnd()]
    : [`${m.indent}[${m.kind}${title ? `: ${title}` : ''}]`, ...lines];
  if (paintLine(m.paint)) out.splice(1, 0, `${m.indent}  ${paintLine(m.paint)}`);
  const buttons = writeChoiceSource(m.buttons);
  return buttons ? [...out, buttons].join(m.nl) : out.join(m.nl);
}

/**
 * @param {string} raw
 * @param {{ scenes?: string[] }} [opts]
 * @returns {{ node: HTMLElement, value: () => string | null, newScenes: () => string[] } | null}
 */
export function systemVisualFields(raw, { scenes = [] } = {}) {
  const first = readSystemSource(raw);
  if (!first) return null;
  let model = first;
  const known = [...new Set(scenes.map((t) => String(t ?? '').trim()).filter(Boolean))];
  /** @type {string[]} */
  const made = [];
  let picked = -1;
  let gotoOpen = false;
  let newName = '';
  let codeOpen = false;
  const root = el('div', { class: 'chv syv' });
  const code = el('textarea', { class: 'chv-code', rows: 8, spellcheck: false, 'aria-label': '시스템창 원문' });
  const codeNote = el('p', { class: 'form-error', role: 'alert', hidden: true });
  const btn = (text, onclick, cls = '', label = '') => el('button', { type: 'button', class: `chv-btn ${cls}`.trim(), text, onclick, ...(label ? { 'aria-label': label } : {}) });
  const opts = () => model.buttons.opts;

  const paint = paintTools('system', { get: () => model.paint, set: (v) => { model.paint = v; }, redraw: () => draw(),
    nodes: () => [...root.querySelectorAll('.syv-box')], stage: () => root.querySelector('.syv-area') });

  function head() {
    const pill = (kind, text) => el('button', { type: 'button', class: `chv-pill${model.kind === kind ? ' is-on' : ''}`, 'aria-pressed': String(model.kind === kind), text,
      onclick: () => { if (model.kind !== kind) { model.kind = kind; model.dirty = true; draw(); } } });
    return el('div', { class: 'chv-head' },
      el('span', { class: 'chv-head-title', text: '시스템창' }),
      codeOpen ? null : el('span', { class: 'chv-pills', role: 'group', 'aria-label': '창 종류' }, pill('시스템', '시스템창'), pill('경고', '경고창')),
      codeOpen ? null : paint.button('chv-btn chv-head-btn'),
      btn('{ }', toggleCode, `chv-head-btn chv-mono${codeOpen ? ' is-on' : ''}`, codeOpen ? '보며 고치기로 돌아가기' : '코드로 보기'));
  }

  function box() {
    const warning = model.kind === '경고';
    const style = warning ? 'warning' : 'alert';
    const notice = warning ? 'warning' : 'basic';
    // 읽기 화면과 같은 모양 (.b-system …) 그대로
    const section = el('section', { class: `b-system sys-${style} skin-glass notice-system notice-${notice} in-popup syv-box` },
      el('div', { class: 's-bar' }, el('span', { class: 's-label', 'aria-hidden': 'true', text: warning ? 'EMERGENCY // ALERT' : 'SYSTEM // NOTICE' })),
      el('header', { class: 's-title' },
        editable('span', model.title, `제목 (비우면 「${DEFAULT_TITLES[model.kind]}」)`, (v) => { model.title = v; model.dirty = true; }, { cls: 'syv-title', max: 40 })),
      el('p', { class: 's-text' },
        editable('span', model.text, '창에 띄울 내용을 써 주세요', (v) => { model.text = v; model.dirty = true; }, { cls: 'syv-text', multi: true })),
      actions());
    return el('div', { class: 'chv-area syv-area pt-stage' }, section,
      picked >= 0 && opts()[picked] ? buttonTools(picked) : null,
      el('p', { class: 'chv-hint', text: '제목·내용·버튼 글자를 눌러 바로 고쳐요. 버튼이 없으면 독자 화면에 「확인」 하나가 떠요.' }));
  }

  function actions() {
    const row = el('div', { class: 's-actions' });
    opts().forEach((o, i) => {
      const b = el('div', { class: `s-action syv-action${i === 0 ? ' primary' : ''}${i === picked ? ' is-on' : ''}`, 'data-k': i },
        editable('span', o.text, `버튼 ${i + 1}`, (v) => { o.text = v; }, { cls: 'syv-action-text', max: 60 }),
        gotoTag(o.goto, known, made));
      b.addEventListener('focusin', () => {
        if (picked === i) return;
        picked = i; gotoOpen = false; draw();
        /** @type {HTMLElement | null} */ (root.querySelector(`.syv-action[data-k="${i}"] .syv-action-text`))?.focus();
      });
      row.append(b);
    });
    if (!opts().length) row.append(el('span', { class: 's-action primary syv-ghost', 'aria-hidden': 'true', text: '확인' }));
    if (opts().length < MAX_BUTTONS) row.append(btn('+ 버튼', add, 'syv-add', '창 안에 버튼 더하기'));
    return row;
  }

  function buttonTools(i) {
    const o = opts()[i];
    const move = (d) => {
      const j = i + d;
      if (j < 0 || j >= opts().length) return;
      [opts()[i], opts()[j]] = [opts()[j], opts()[i]]; picked = j; draw();
    };
    const chip = (text, onclick, label = '') => btn(text, onclick, 'chv-chip', label);
    const bar = el('div', { class: 'chv-mini', role: 'group', 'aria-label': '이 버튼 설정' },
      btn(o.goto ? '가는 곳 ✓' : '가는 곳', () => { gotoOpen = !gotoOpen; newName = ''; draw(); }, `chv-chip chv-goto-btn${gotoOpen ? ' is-on' : ''}`, '이 버튼을 누르면 갈 장면 고르기'),
      chip('앞', () => move(-1), '앞으로'),
      chip('뒤', () => move(1), '뒤로'),
      btn('✕', () => { opts().splice(i, 1); picked = -1; gotoOpen = false; draw(); }, 'chv-chip chv-del', '이 버튼 지우기'));
    bar.addEventListener('pointerdown', (e) => { if (/** @type {HTMLElement} */ (e.target).closest('button')) e.preventDefault(); });
    return el('div', { class: 'syv-tools' },
      el('div', { class: 'chv-reaction' },
        el('span', { class: 'chv-reaction-tag', text: `「${o.text || `버튼 ${i + 1}`}」을 누르면 나오는 글` }),
        editable('span', o.bodyText, '비워 둬도 돼요', (v) => { o.bodyText = v; o.bodyDirty = true; }, { cls: 'chv-reaction-text', multi: true })),
      bar,
      gotoOpen ? gotoPanel(o, { known, made, newName, setNewName: (v) => { newName = v; }, onPick: () => { gotoOpen = false; draw(); } }) : null);
  }

  function add() {
    opts().push({ text: '', goto: '', head: '', body: [], bodyText: '', bodyDirty: false });
    picked = opts().length - 1; gotoOpen = false;
    draw();
    /** @type {HTMLElement | null} */ (root.querySelector(`.syv-action[data-k="${picked}"] .syv-action-text`))?.focus();
  }

  function toggleCode() {
    if (codeOpen) {
      const next = readSystemSource(code.value);
      if (!next) { codeNote.hidden = false; codeNote.textContent = '첫 줄이 [시스템] 또는 [경고]이고, 버튼은 "? 버튼 글" 줄이어야 화면으로 볼 수 있어요.'; return; }
      model = next; paint.reset(); picked = -1; codeOpen = false; gotoOpen = false;
    } else {
      code.value = writeSystemSource(model);
      codeOpen = true;
    }
    codeNote.hidden = true;
    draw();
  }

  function draw() {
    root.replaceChildren(...[head(), ...(codeOpen ? [code, codeNote] : [paint.panel(), box()])].filter(Boolean));
    if (!codeOpen) paint.show();
  }
  draw();
  const current = () => (codeOpen ? code.value : writeSystemSource(model));
  return {
    node: root,
    value: () => {
      const next = readSystemSource(current());
      return next && next.text.trim() ? current() : null;
    },
    newScenes: () => {
      const now = readSystemSource(current());
      return made.filter((n) => !known.includes(n) && now?.buttons.opts.some((o) => o.goto === n));
    },
  };
}
