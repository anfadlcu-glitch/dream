/**
 * 기본 통화 [전화: 해원] 보며 고치기
 * 통화 화면 모양 그대로: 이름·번호를 바로 고치고, 대사 말풍선을 눌러 고치고,
 * 말한 사람 칩을 눌러 상대 ↔ 나를 바꾸고, 잡음·끊김·정적·지문을 넣고 빼요.
 * 대사·지문을 드래그하면 글 꾸미기 풍선 (떨림·타자·글자색…) → 원고에는 {{글꾸: …}}
 *
 * 원고:
 *   [전화: 해원]            ([전화: 해원, 발신] = 내가 건 전화)
 *   번호: 010-0000-0000
 *   화면: 밝게             (없으면 어두운 화면)
 *   거절: 불가 / 거절: #장면 / 기억: … (모르는 설정 줄은 그대로 둬요)
 *   @해원: 대사 / @나: 대사 / 그냥 글 = 통화 속 지문
 *   [잡음] [끊김] [정적: 3초]
 */
import { el } from '../../reader/dom.js';
import { styleBubble, fillEditable, richMarkup } from './style-bubble.js?v=ppr1';

const HEAD = /^(\s*)\[(전화|통화)(?:\s*[:：]\s*([^\]]*))?\]\s*$/;
const SET = /^\s*(번호|화면|상태|거절|거절하면|기억|받으면|거절기억)\s*[:：]\s*(.*)$/;
const SAY = /^\s*@\s*([^:：]{1,20})[:：]\s?(.*)$/;
const FX = /^\s*\[(잡음|노이즈|끊김|정적|망설임)(?:\s*[:：]\s*([^\]]*))?\]\s*$/;
const PAUSES = [1, 2, 3, 5];
const MODE = /^(수신|발신|이어서|계속)$/;
const ME = '나';

/**
 * @typedef {{ kind: 'say', who: string, text: string }
 *   | { kind: 'note', text: string }
 *   | { kind: 'fx', fx: 'noise'|'cut' }
 *   | { kind: 'pause', sec: number }
 *   | { kind: 'raw', text: string }} CallItem
 * @typedef {{ name: string, outgoing: boolean, cont: boolean, number: string, light: boolean, noDecline: boolean,
 *   keep: string[], items: CallItem[], indent: string, word: string }} CallModel
 */

/** 원고 → 고치기 모양 (머리 줄이 아니면 null) */
export function readCallSource(raw) {
  const rows = String(raw).split(/\r\n|\n|\r/);
  const head = rows[0]?.match(HEAD);
  if (!head) return null;
  const parts = (head[3] ?? '').split(/\s*[,，]\s*/).filter(Boolean);
  /** @type {CallModel} */
  const m = {
    name: parts.find((p) => !MODE.test(p)) ?? '', outgoing: parts.includes('발신'),
    cont: parts.some((p) => p === '이어서' || p === '계속'), number: '', light: false, noDecline: false,
    keep: [], items: [], indent: '', word: head[2],
  };
  let settings = !m.cont;
  for (const row of rows.slice(1)) {
    const t = row.trim();
    if (!t) continue;
    if (!m.indent && /^\s+/.test(row)) m.indent = row.match(/^\s+/)[0];
    const set = settings ? row.match(SET) : null;
    if (set) {
      const [, key, value] = set;
      if (key === '번호') m.number = value.trim();
      else if (key === '화면' && /^(밝게|밝은|라이트|light)$/i.test(value.trim())) m.light = true;
      else if (key === '화면' && /^(어둡게|어두운|다크|dark)$/i.test(value.trim())) m.light = false;
      else if (key === '상태' && /발신/.test(value)) m.outgoing = true;
      else if (key === '상태' && /수신/.test(value)) { /* 기본 */ }
      else if ((key === '거절' || key === '거절하면') && /^(불가|안\s*됨|없음|아니오)$/.test(value.trim())) m.noDecline = true;
      else m.keep.push(t);
      continue;
    }
    settings = false;
    const say = row.match(SAY);
    if (say) { m.items.push({ kind: 'say', who: say[1].trim(), text: say[2] }); continue; }
    const fx = row.match(FX);
    if (fx) {
      if (fx[1] === '잡음' || fx[1] === '노이즈') m.items.push({ kind: 'fx', fx: 'noise' });
      else if (fx[1] === '끊김') m.items.push({ kind: 'fx', fx: 'cut' });
      else m.items.push({ kind: 'pause', sec: Number((fx[2] ?? '').match(/(\d+(?:\.\d+)?)/)?.[1] ?? 2) });
      continue;
    }
    if (!/^(\[|\?|->|\/\/|#)/.test(t)) { m.items.push({ kind: 'note', text: t }); continue; }
    m.items.push({ kind: 'raw', text: t });
  }
  return m;
}

/** 고치기 모양 → 원고 */
export function writeCallSource(m) {
  const flags = [m.outgoing && !m.cont ? '발신' : '', m.cont ? '이어서' : ''].filter(Boolean);
  const out = [`[${m.word || '전화'}: ${[m.name.trim(), ...flags].join(', ')}]`];
  const p = m.indent;
  if (!m.cont) {
    if (m.number.trim()) out.push(`${p}번호: ${m.number.trim()}`);
    if (m.light) out.push(`${p}화면: 밝게`);
    if (m.noDecline && !m.outgoing) out.push(`${p}거절: 불가`);
    for (const k of m.keep) {
      if (m.outgoing && /^(거절|거절하면|거절기억)\s*[:：]/.test(k)) continue; // 내가 건 전화는 거절이 없어요
      out.push(p + k);
    }
  }
  for (const it of m.items) {
    if (it.kind === 'say') out.push(`${p}@${it.who}: ${it.text}`);
    else if (it.kind === 'note') { if (it.text.trim()) out.push(p + it.text.trim()); }
    else if (it.kind === 'fx') out.push(`${p}[${it.fx === 'noise' ? '잡음' : '끊김'}]`);
    else if (it.kind === 'pause') out.push(`${p}[정적: ${it.sec}초]`);
    else out.push(p + it.text);
  }
  return out.join('\n');
}

/** 보며 고치기 화면. { node, value() } — value()는 바뀐 게 없으면 원문 그대로 */
export function callVisualFields(raw) {
  const model = readCallSource(raw);
  if (!model) return null;
  const first = JSON.stringify(model);
  const root = el('div', { class: 'cv' });
  const bubble = styleBubble(root, {
    field: '.cv-rich',
    onChange: (n, markup) => {
      const it = model.items[Number(n.dataset.i)];
      if (it && 'text' in it) it.text = markup;
    },
  });
  const btn = (text, onclick, cls = 'cv-btn', more = {}) => el('button', { type: 'button', class: cls, text, onclick, ...more });
  const speakers = () => [...new Set([model.name.trim() || '상대', ME, ...model.items.filter((i) => i.kind === 'say').map((i) => /** @type {any} */ (i).who)])];

  /** 한 줄 칸 (이름·번호): 고치면 바로 모양에 */
  function line(value, label, onInput, cls) {
    const n = el('span', { class: `cv-line-edit ${cls}`, contenteditable: 'plaintext-only', role: 'textbox', 'aria-label': label, 'data-placeholder': label, spellcheck: 'false', text: value });
    n.addEventListener('input', () => onInput(n.textContent.replace(/\n/g, ' ')));
    n.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); n.blur(); } });
    return n;
  }
  /** 꾸미기 되는 글 칸 (대사·지문) */
  function rich(i, it, label) {
    const n = el('span', { class: 'cv-rich', contenteditable: 'true', role: 'textbox', 'aria-label': `${label} · 드래그하면 글 꾸미기`, 'data-placeholder': label, 'data-i': String(i), spellcheck: 'false' });
    fillEditable(n, it.text);
    n.addEventListener('input', () => { it.text = richMarkup(n, true); });
    n.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); n.blur(); } });
    n.addEventListener('paste', (e) => {
      e.preventDefault();
      const t = e.clipboardData?.getData('text/plain').replace(/\r?\n/g, ' ') ?? '';
      if (t) document.execCommand('insertText', false, t);
    });
    return n;
  }
  function tools(i) {
    const move = (d) => () => {
      const j = i + d;
      if (j < 0 || j >= model.items.length) return;
      [model.items[i], model.items[j]] = [model.items[j], model.items[i]];
      draw();
    };
    return el('span', { class: 'cv-tools' },
      btn('↑', move(-1), 'cv-tool', { 'aria-label': `${i + 1}번째 줄 위로`, disabled: i === 0 }),
      btn('↓', move(1), 'cv-tool', { 'aria-label': `${i + 1}번째 줄 아래로`, disabled: i === model.items.length - 1 }),
      btn('×', () => { model.items.splice(i, 1); draw(); }, 'cv-tool cv-del', { 'aria-label': `${i + 1}번째 줄 지우기` }));
  }
  function item(it, i) {
    if (it.kind === 'say') {
      const mine = it.who === ME;
      return el('div', { class: `cv-row${mine ? ' is-mine' : ''}` },
        el('p', { class: `call-line${mine ? ' mine' : ''}` },
          btn(`${it.who} ↻`, () => {
            const list = speakers();
            it.who = list[(list.indexOf(it.who) + 1) % list.length];
            draw();
          }, 'call-speaker cv-speaker', { 'aria-label': `말한 사람 ${it.who}, 눌러서 바꾸기` }),
          rich(i, it, '대사 입력')),
        tools(i));
    }
    if (it.kind === 'note') return el('div', { class: 'cv-row is-center' }, el('p', { class: 'call-note' }, rich(i, it, '통화 속 지문 (숨소리, 상황)')), tools(i));
    if (it.kind === 'fx') return el('div', { class: 'cv-row is-center' }, el('p', { class: `call-fx fx-${it.fx}`, text: it.fx === 'noise' ? '치지직… (잡음)' : '— 뚝, 신호가 잠깐 끊김 —' }), tools(i));
    if (it.kind === 'pause') {
      return el('div', { class: 'cv-row is-center' },
        btn(`…… 정적 ${it.sec}초 ↻`, () => { it.sec = PAUSES[(PAUSES.indexOf(it.sec) + 1) % PAUSES.length]; draw(); }, 'call-pause done cv-pause', { 'aria-label': `정적 ${it.sec}초, 눌러서 바꾸기` }),
        tools(i));
    }
    return el('div', { class: 'cv-row is-center' }, el('code', { class: 'cv-raw', text: it.text, title: '원문 그대로 둬요' }), tools(i));
  }
  function add(make) {
    return () => {
      model.items.push(make());
      draw();
      const last = root.querySelectorAll('.cv-rich');
      const kind = model.items.at(-1).kind;
      if (kind === 'say' || kind === 'note') /** @type {HTMLElement} */ (last[last.length - 1])?.focus();
    };
  }

  function draw() {
    const name = model.name.trim() || '상대';
    const card = el('section', { class: `b-call cv-card connected${model.outgoing ? ' dialing' : ''}${model.light ? ' is-light' : ''}`, 'aria-label': '통화 화면 고치기' },
      el('div', { class: 'call-top' },
        el('div', { class: 'call-avatar cv-avatar', 'aria-hidden': 'true', text: Array.from(name)[0] ?? '?' }),
        line(model.name, '전화 건 사람 이름', (v) => {
          for (const it of model.items) if (it.kind === 'say' && it.who === model.name.trim()) it.who = v.trim();
          model.name = v;
        }, 'call-name'),
        model.cont ? null : line(model.number, '번호 (없어도 돼요)', (v) => { model.number = v.slice(0, 20); }, 'call-number'),
        el('p', { class: 'call-status', text: model.cont ? '통화 이어서' : model.outgoing ? '내가 건 전화 · 연결 중' : '걸려 온 전화 · 받으면 통화 중' })),
      el('div', { class: 'call-lines cv-lines' }, ...model.items.map(item)),
      model.items.length ? null : el('p', { class: 'cv-empty', text: '아래 버튼으로 대사를 넣어 주세요.' }));
    const adds = el('div', { class: 'cv-adds', role: 'group', 'aria-label': '줄 넣기' },
      btn(`+ ${name} 대사`, add(() => ({ kind: 'say', who: name, text: '' }))),
      btn('+ 내 대사', add(() => ({ kind: 'say', who: ME, text: '' }))),
      btn('+ 지문', add(() => ({ kind: 'note', text: '' }))),
      btn('+ 잡음', add(() => ({ kind: 'fx', fx: 'noise' }))),
      btn('+ 끊김', add(() => ({ kind: 'fx', fx: 'cut' }))),
      btn('+ 정적', add(() => ({ kind: 'pause', sec: 2 }))));
    const seg = (label, on, onclick) => btn(label, onclick, `cv-seg${on ? ' is-on' : ''}`, { 'aria-pressed': String(on) });
    const opts = model.cont ? null : el('div', { class: 'cv-opts' },
      el('div', { class: 'cv-opt' }, el('span', { text: '전화' }),
        el('span', { class: 'cv-segs' },
          seg('걸려 온 전화', !model.outgoing, () => { model.outgoing = false; draw(); }),
          seg('내가 건 전화', model.outgoing, () => { model.outgoing = true; draw(); }))),
      model.outgoing ? null : el('div', { class: 'cv-opt' }, el('span', { text: '거절 버튼' }),
        el('span', { class: 'cv-segs' },
          seg('보이기', !model.noDecline, () => { model.noDecline = false; draw(); }),
          seg('숨기기', model.noDecline, () => { model.noDecline = true; draw(); }))),
      model.keep.length ? el('p', { class: 'cv-keep', text: `그대로 두는 설정: ${model.keep.join(' · ')}` }) : null);
    const theme = model.cont ? null : el('div', { class: 'cv-top' },
      el('span', { class: 'cv-top-label', text: '통화 화면' }),
      el('span', { class: 'cv-segs', role: 'group', 'aria-label': '통화 화면 밝기' },
        seg('라이트', model.light, () => { model.light = true; draw(); }),
        seg('다크', !model.light, () => { model.light = false; draw(); })));
    root.replaceChildren(...[
      theme,
      el('p', { class: 'cv-hint', text: '말풍선을 눌러 고치고, 글을 드래그하면 떨림·타자 같은 꾸미기를 줄 수 있어요. 이름 칩을 누르면 말한 사람이 바뀌어요.' }),
      card, adds, opts, bubble.node].filter(Boolean));
    bubble.reset();
  }
  draw();
  return {
    node: root,
    value: () => {
      if (JSON.stringify(model) === first) return raw;
      if (!model.name.trim()) return null;
      return writeCallSource(model);
    },
  };
}
