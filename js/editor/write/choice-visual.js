// @ts-check
/**
 * 선택지(? 줄) '보며 고치기'
 *
 * 원고 글이 언제나 원본이에요. 선택지 글을 읽어 독자 화면과 같은 선택지 단추로 보여 주고,
 * 단추 글자를 눌러 그 자리에서 고치면 같은 문법의 글로 돌려줘요.
 *
 *   readChoiceSource(raw)    선택지 글 → 편집용 모델 (? 줄로 시작하지 않으면 null)
 *   writeChoiceSource(m)     편집용 모델 → 선택지 글
 *   choiceVisualFields(raw)  보며 고치기 화면 { node, value() }
 *
 * 줄 종류: "? 선택 문장" (뒤에 "-> #장면"이 붙을 수 있음), 그 아래 들여쓴 줄 = 고르면 나오는 글.
 */
import { el } from '../../reader/dom.js';

const OPTION = /^\?\s*(.*?)\s*(?:->\s*#\s*(.+?))?\s*$/;
const clean = (s, max) => String(s ?? '').replace(/[\r\n]+/g, ' ').slice(0, max);

/**
 * @typedef {{ text: string, goto: string, head: string, body: string[], bodyText: string, bodyDirty: boolean }} Opt
 * @typedef {{ nl: string, indent: string, opts: Opt[] }} ChoiceModel
 */

/** @param {string} raw @returns {ChoiceModel | null} */
export function readChoiceSource(raw) {
  const nl = raw.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  const lines = raw.split(/\r\n|\n|\r/);
  if (!lines[0]?.trim().startsWith('?')) return null;
  /** @type {ChoiceModel} */
  const m = { nl, indent: '  ', opts: [] };
  for (const line of lines) {
    if (!line.trim()) continue;
    const indented = /^\s/.test(line);
    const last = m.opts[m.opts.length - 1];
    if (indented && last) {
      if (!last.body.length) m.indent = line.match(/^\s*/)?.[0] || m.indent;
      last.body.push(line);
      continue;
    }
    const o = line.trim().match(OPTION);
    if (!o || indented) return null; // 들여쓰지 않은 다른 줄이 섞이면 여기서 고치지 않아요
    m.opts.push({ text: o[1], goto: (o[2] ?? '').trim(), head: line, body: [], bodyText: '', bodyDirty: false });
  }
  for (const o of m.opts) o.bodyText = o.body.map((l) => l.trim()).join('\n');
  return m.opts.length ? m : null;
}

/** @param {ChoiceModel} m */
export function writeChoiceSource(m) {
  const out = [];
  for (const o of m.opts) {
    const text = clean(o.text, 200).replace(/->/g, '→').trim();
    if (!text) continue; // 비어 있는 선택지는 글에 넣지 않아요
    const was = o.head ? o.head.trim().match(OPTION) : null;
    const same = was && was[1] === text && (was[2] ?? '').trim() === o.goto;
    out.push(same ? o.head : `? ${text}${o.goto ? ` -> #${o.goto}` : ''}`);
    if (!o.bodyDirty) out.push(...o.body);
    else for (const line of o.bodyText.split(/\r\n|\n|\r/)) if (line.trim()) out.push(`${m.indent}${line.trim().slice(0, 1000)}`);
  }
  return out.join(m.nl);
}

/** 글자 자체를 고치는 칸 (흰 입력칸 없이, 점선만). 처음 누르면 예시 글이 통째로 골라져서 바로 덮어쓸 수 있어요. */
function editable(tag, value, label, onText, { cls = '', max = 200, multi = false } = {}) {
  const node = el(tag, { class: `chv-ed ${cls}`.trim(), role: 'textbox', 'aria-label': label, 'data-ph': label, spellcheck: 'false', ...(multi ? { 'aria-multiline': 'true' } : {}) });
  node.setAttribute('contenteditable', 'plaintext-only');
  if (node.contentEditable !== 'plaintext-only') node.setAttribute('contenteditable', 'true');
  node.textContent = value;
  let touched = false;
  node.addEventListener('focus', () => {
    if (touched || !node.textContent) return;
    touched = true;
    const range = document.createRange();
    range.selectNodeContents(node);
    const sel = getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
  });
  node.addEventListener('keydown', (e) => {
    touched = true;
    if (e.key === 'Enter' && !(multi && e.shiftKey)) { e.preventDefault(); node.blur(); }
  });
  node.addEventListener('input', () => {
    touched = true;
    const text = multi ? (node.innerText ?? '') : (node.textContent ?? '');
    onText(multi ? text.slice(0, 4000) : text.replace(/[\r\n]+/g, ' ').slice(0, max));
  });
  node.addEventListener('blur', () => { if (!node.textContent?.trim()) node.textContent = ''; });
  return node;
}

/**
 * 보며 고치기 화면
 * @param {string} raw
 * @returns {{ node: HTMLElement, value: () => string | null } | null}
 */
export function choiceVisualFields(raw) {
  const first = readChoiceSource(raw);
  if (!first) return null;
  /** @type {ChoiceModel} */
  let model = first;
  let picked = -1;
  let codeOpen = false;
  const root = el('div', { class: 'chv' });
  const code = el('textarea', { class: 'chv-code', rows: 8, spellcheck: false, 'aria-label': '선택지 원문' });
  const codeNote = el('p', { class: 'form-error', role: 'alert', hidden: true });
  const btn = (text, onclick, cls = '', label = '') => el('button', { type: 'button', class: `chv-btn ${cls}`.trim(), text, onclick, ...(label ? { 'aria-label': label } : {}) });
  const blank = () => ({ text: '', goto: '', head: '', body: [], bodyText: '', bodyDirty: false });

  function head() {
    return el('div', { class: 'chv-head' },
      el('span', { class: 'chv-head-title', text: '선택지' }),
      btn('{ }', toggleCode, `chv-head-btn chv-mono${codeOpen ? ' is-on' : ''}`, codeOpen ? '보며 고치기로 돌아가기' : '코드로 보기'));
  }

  function list() {
    // 독자 화면과 같은 모양(.b-choice / .c-option)에 고치는 점선만 더해요
    const box = el('div', { class: 'b-choice c-style-default chv-list', role: 'list', 'aria-label': '선택지' });
    model.opts.forEach((o, i) => {
      const on = i === picked;
      const option = el('div', { class: 'c-option chv-option' },
        editable('span', o.text, `선택 ${i + 1}`, (v) => { o.text = v; }, { cls: 'c-label chv-label' }),
        o.goto ? el('span', { class: 'chv-goto', title: '고르면 이 장면으로 가요', text: `→ ${o.goto}` }) : null);
      const reaction = on || o.bodyText.trim()
        ? el('div', { class: 'chv-reaction' },
          el('span', { class: 'chv-reaction-tag', text: '고르면 나오는 글' }),
          editable('span', o.bodyText, '비워 둬도 돼요', (v) => { o.bodyText = v; o.bodyDirty = true; }, { cls: 'chv-reaction-text', multi: true }))
        : null;
      const item = el('div', { class: `chv-item${on ? ' is-on' : ''}`, role: 'listitem', 'data-k': i }, option, reaction, on ? miniBar(i) : null);
      item.addEventListener('focusin', (e) => {
        if (picked === i) return;
        const inReaction = /** @type {HTMLElement} */ (e.target).classList?.contains('chv-reaction-text');
        picked = i;
        draw();
        /** @type {HTMLElement | null} */ (root.querySelector(`[data-k="${i}"] ${inReaction ? '.chv-reaction-text' : '.chv-label'}`))?.focus();
      });
      box.append(item);
    });
    return el('div', { class: 'chv-area' }, box,
      model.opts.length < 6 ? el('div', { class: 'chv-adds' }, btn('+ 선택지 추가', add, 'chv-add')) : null,
      el('p', { class: 'chv-hint', text: '단추 글자를 눌러 바로 고쳐요. 고르면 나오는 글은 단추를 누르면 아래에 열려요.' }));
  }

  function miniBar(i) {
    const move = (d) => {
      const j = i + d;
      if (j < 0 || j >= model.opts.length) return;
      [model.opts[i], model.opts[j]] = [model.opts[j], model.opts[i]]; picked = j; draw();
    };
    const chip = (text, onclick, label = '') => btn(text, onclick, 'chv-chip', label);
    const bar = el('div', { class: 'chv-mini', role: 'group', 'aria-label': '이 선택지 설정' },
      chip('위', () => move(-1), '한 칸 위로'),
      chip('아래', () => move(1), '한 칸 아래로'),
      chip('복제', () => { const c = structuredClone(model.opts[i]); c.head = ''; model.opts.splice(i + 1, 0, c); picked = i + 1; draw(); }),
      model.opts.length > 1 ? btn('✕', () => { model.opts.splice(i, 1); picked = -1; draw(); }, 'chv-chip chv-del', '이 선택지 지우기') : null);
    bar.addEventListener('pointerdown', (e) => { if (/** @type {HTMLElement} */ (e.target).closest('button')) e.preventDefault(); });
    return bar;
  }

  function add() {
    model.opts.push(blank());
    picked = model.opts.length - 1;
    draw();
    /** @type {HTMLElement | null} */ (root.querySelector(`[data-k="${picked}"] .chv-label`))?.focus();
  }

  function toggleCode() {
    if (codeOpen) {
      const next = readChoiceSource(code.value);
      if (!next) { codeNote.hidden = false; codeNote.textContent = '모든 줄이 "? 선택 문장"이거나, 그 아래 들여쓴 줄이어야 화면으로 볼 수 있어요.'; return; }
      model = next; picked = -1; codeOpen = false;
    } else {
      code.value = writeChoiceSource(model);
      codeOpen = true;
    }
    codeNote.hidden = true;
    draw();
  }

  function draw() {
    root.replaceChildren(head(), ...(codeOpen ? [code, codeNote] : [list()]));
  }
  draw();
  return {
    node: root,
    value: () => {
      const text = codeOpen ? code.value : writeChoiceSource(model);
      return text.trim() ? text : null;
    },
  };
}
