// @ts-check
/**
 * 선택지(? 줄) '보며 고치기'
 *
 * 원고 글이 언제나 원본이에요. 선택지 글을 읽어 독자 화면과 같은 선택지 단추로 보여 주고,
 * 단추 글자를 눌러 그 자리에서 고치면 같은 문법의 글로 돌려줘요.
 *
 *   readChoiceSource(raw)    선택지 글 → 편집용 모델 (? 줄로 시작하지 않으면 null)
 *   writeChoiceSource(m)     편집용 모델 → 선택지 글
 *   choiceVisualFields(raw, { scenes })  보며 고치기 화면 { node, value(), newScenes() }
 *     scenes = 원고에 있는 장면 이름들. 선택지마다 「가는 곳」으로 고르고, 새 장면 이름은 newScenes()로 돌려줘요
 *
 * 줄 종류: "? 선택 문장" (뒤에 "-> #장면"이 붙을 수 있음), 그 아래 들여쓴 줄 = 고르면 나오는 글.
 */
import { el } from '../../reader/dom.js';

const OPTION = /^\?\s*(.*?)\s*(?:->\s*#\s*(.+?))?\s*$/;
const clean = (s, max) => String(s ?? '').replace(/[\r\n]+/g, ' ').slice(0, max);
/** 장면 이름으로 쓸 수 있게: # · ] · -> 빼고 40자까지 */
export const sceneName = (s) => clean(s, 40).replace(/->|[#\]\[]/g, '').trim();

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
export function editable(tag, value, label, onText, { cls = '', max = 200, multi = false } = {}) {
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
 * 「가는 곳」 고르기 판: 이어서 읽기 · 원고에 있는 장면 · 새 장면 (선택지·시스템창 버튼이 함께 써요)
 * @param {{ goto: string }} o
 * @param {{ known: string[], made: string[], newName: string, setNewName: (v: string) => void, onPick: () => void }} ctx
 */
export function gotoPanel(o, { known, made, newName, setNewName, onPick }) {
  const pick = (name) => { o.goto = name; onPick(); };
  const row = (text, name, sub = '') => el('button', { type: 'button', class: `chv-goto-row${o.goto === name ? ' is-on' : ''}`, 'aria-pressed': String(o.goto === name), onclick: () => pick(name) },
    el('span', { text }), sub ? el('small', { text: sub }) : null);
  const input = el('input', { class: 'chv-new-scene', type: 'text', maxlength: 40, placeholder: '새 장면 이름 (예: 숨은 결말)', 'aria-label': '새 장면 이름' });
  input.value = newName;
  const make = () => {
    const name = sceneName(input.value);
    if (!name) { input.focus(); return; }
    if (!known.includes(name) && !made.includes(name)) made.push(name);
    pick(name);
  };
  input.addEventListener('input', () => setNewName(input.value));
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); make(); } });
  return el('div', { class: 'chv-goto-pop', role: 'group', 'aria-label': '가는 곳' },
    row('이어서 읽기', '', '분기 없이 다음 이야기로'),
    ...[...known, ...made.filter((n) => !known.includes(n))].map((name) => row(`# ${name}`, name, made.includes(name) ? '새로 만들 장면' : '')),
    el('div', { class: 'chv-goto-new' }, input, el('button', { type: 'button', class: 'chv-btn chv-chip', text: '+ 새 장면', 'aria-label': '새 장면 만들고 그쪽으로 가기', onclick: make })),
    el('p', { class: 'chv-hint', text: '새 장면은 적용하면 원고 맨 아래에 생겨요.' }));
}

/** 가는 곳 표시 「→ 장면」 (없는 장면이면 빨갛게) */
export function gotoTag(goto, known, made) {
  if (!goto) return null;
  const ok = known.includes(goto) || made.includes(goto);
  return el('span', { class: `chv-goto${ok ? '' : ' is-missing'}`, title: ok ? '고르면 이 장면으로 가요' : '원고에 없는 장면이에요. 「가는 곳」에서 다시 골라 주세요.',
    text: `→ ${goto}${made.includes(goto) ? ' (새 장면)' : ''}` });
}

/**
 * 보며 고치기 화면
 * @param {string} raw
 * @returns {{ node: HTMLElement, value: () => string | null } | null}
 */
export function choiceVisualFields(raw, { scenes = [] } = {}) {
  const first = readChoiceSource(raw);
  if (!first) return null;
  const known = [...new Set(scenes.map((t) => String(t ?? '').trim()).filter(Boolean))];
  /** @type {string[]} 여기서 새로 만든 장면 이름 */
  const made = [];
  let gotoOpen = false;
  let newName = '';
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
        gotoTag(o.goto, known, made));
      const reaction = on || o.bodyText.trim()
        ? el('div', { class: 'chv-reaction' },
          el('span', { class: 'chv-reaction-tag', text: '고르면 나오는 글' }),
          editable('span', o.bodyText, '비워 둬도 돼요', (v) => { o.bodyText = v; o.bodyDirty = true; }, { cls: 'chv-reaction-text', multi: true }))
        : null;
      const item = el('div', { class: `chv-item${on ? ' is-on' : ''}`, role: 'listitem', 'data-k': i }, option, reaction, on ? miniBar(i) : null, on && gotoOpen ? gotoPop(o) : null);
      item.addEventListener('focusin', (e) => {
        if (picked === i) return;
        const inReaction = /** @type {HTMLElement} */ (e.target).classList?.contains('chv-reaction-text');
        picked = i;
        gotoOpen = false;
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
      btn(model.opts[i].goto ? '가는 곳 ✓' : '가는 곳', () => { gotoOpen = !gotoOpen; newName = ''; draw(); }, `chv-chip chv-goto-btn${gotoOpen ? ' is-on' : ''}`, '이 선택지를 고르면 갈 장면 고르기'),
      chip('위', () => move(-1), '한 칸 위로'),
      chip('아래', () => move(1), '한 칸 아래로'),
      chip('복제', () => { const c = structuredClone(model.opts[i]); c.head = ''; model.opts.splice(i + 1, 0, c); picked = i + 1; draw(); }),
      model.opts.length > 1 ? btn('✕', () => { model.opts.splice(i, 1); picked = -1; draw(); }, 'chv-chip chv-del', '이 선택지 지우기') : null);
    bar.addEventListener('pointerdown', (e) => { if (/** @type {HTMLElement} */ (e.target).closest('button')) e.preventDefault(); });
    return bar;
  }

  function gotoPop(o) {
    return gotoPanel(o, { known, made, newName, setNewName: (v) => { newName = v; }, onPick: () => { gotoOpen = false; draw(); } });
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
      model = next; picked = -1; codeOpen = false; gotoOpen = false;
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
    // 지금 글에서 실제로 가리키는, 여기서 새로 만든 장면만
    newScenes: () => {
      const now = readChoiceSource(codeOpen ? code.value : writeChoiceSource(model));
      return made.filter((n) => !known.includes(n) && now?.opts.some((o) => o.goto === n));
    },
  };
}
