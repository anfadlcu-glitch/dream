// @ts-check
/**
 * [DM] 블록 '보며 고치기'
 *
 * 원고 글이 언제나 원본이에요. DM 블록 글을 읽어 DM 화면 모양으로 보여 주고,
 * 고친 내용을 같은 문법의 글로 돌려줘요.
 *
 *   readDmSource(raw)   DM 블록 글 → 편집용 모델 (DM 머리줄이 아니면 null)
 *   writeDmSource(m)    편집용 모델 → DM 블록 글
 *   dmVisualFields(raw) 보며 고치기 화면 { node, value() }
 *
 * 줄 종류: "@이름: 말", "@이름: [사진: 설명]", "하트"(바로 위 말풍선에 ♥), "읽음"(맨 아래 '읽음').
 * 모르는 줄은 '원문' 줄로 그대로 둬요.
 */
import { paintTools } from './paint-panel.js?v=pnt1';
import { takePaint, paintLine } from '../../engine/block-paint.js?v=pnt1';
import { el } from '../../reader/dom.js';

const HEAD = /^(\s*)\[(DM|디엠)(?:\s*[:：]\s*([^\]]*))?\]\s*$/i;
const AT = /^@\s*([^:：]{1,20})[:：]\s?(.*)$/;
const PHOTO = /^\[사진(?:\s*:\s*([^\]]*))?\]$/;
const clean = (s, max) => String(s ?? '').replace(/[\r\n]+/g, ' ').slice(0, max);

/**
 * @typedef {{ kind: 'msg', who: string, text: string, photo: boolean, heart: boolean, raw: string, heartRaw: string }} Msg
 * @typedef {{ kind: 'seen', on: boolean, raw: string } | { kind: 'raw', text: string }} Other
 * @typedef {{ nl: string, paint: Record<string, any>, indent: string, head: { indent: string, word: string, account: string, orig: string, dirty: boolean }, rows: Array<Msg|Other> }} DmModel
 */

/** @param {string} raw @returns {DmModel | null} */
export function readDmSource(raw) {
  const nl = raw.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  const { paint, lines } = takePaint('dm', raw.split(/\r\n|\n|\r/));
  const h = lines[0]?.match(HEAD);
  if (!h) return null;
  /** @type {DmModel} */
  const m = { nl, paint, indent: `${h[1]}  `, head: { indent: h[1], word: h[2], account: (h[3] ?? '').trim(), orig: lines[0], dirty: false }, rows: [] };
  const body = lines.slice(1).find((l) => l.trim());
  if (body) m.indent = body.match(/^\s*/)?.[0] ?? m.indent;
  for (const line of lines.slice(1)) {
    const t = line.trim();
    if (!t) continue;
    const last = m.rows[m.rows.length - 1];
    const at = t.match(AT);
    if (t === '하트' && last?.kind === 'msg' && !last.heart) { last.heart = true; last.heartRaw = line; }
    else if (t === '읽음' && !m.rows.some((r) => r.kind === 'seen')) m.rows.push({ kind: 'seen', on: true, raw: line });
    else if (at) {
      const photo = at[2].trim().match(PHOTO);
      m.rows.push({ kind: 'msg', who: at[1].trim(), text: photo ? (photo[1] ?? '').trim() : at[2], photo: Boolean(photo), heart: false, raw: line, heartRaw: '' });
    } else m.rows.push({ kind: 'raw', text: line });
  }
  return m;
}

/** @param {DmModel} m */
export function writeDmSource(m) {
  const { head } = m;
  const out = [head.dirty ? `${head.indent}[${head.word}: ${clean(head.account, 40).replace(/[\]]/g, '').trim() || 'unknown'}]` : head.orig];
  const pad = m.indent;
  if (paintLine(m.paint)) out.push(`${pad}${paintLine(m.paint)}`);
  for (const r of m.rows) {
    if (r.kind === 'raw') out.push(r.text);
    else if (r.kind === 'seen') { if (r.on) out.push(r.raw || `${pad}읽음`); }
    else {
      const text = clean(r.text, r.photo ? 100 : 1000).trim();
      if (!text && !r.photo) continue; // 비어 있는 새 말풍선은 글에 넣지 않아요
      const who = clean(r.who, 20).replace(/[:：@[\]]/g, '').trim() || '상대';
      const line = `${pad}@${who}: ${r.photo ? `[사진${text ? `: ${text.replace(/[\]]/g, '')}` : ''}]` : text}`;
      const was = r.raw ? readDmSource(`${head.orig}\n${r.raw}`)?.rows[0] : null;
      out.push(was?.kind === 'msg' && was.who === who && was.photo === r.photo && was.text.trim() === text ? r.raw : line);
      if (r.heart) out.push(r.heartRaw || `${pad}하트`);
    }
  }
  return out.join(m.nl);
}

/** 글자 자체를 고치는 칸 (흰 입력칸 없이, 점선만) */
function editable(tag, value, label, onText, cls = '', max = 200) {
  const node = el(tag, { class: `dvv-ed ${cls}`.trim(), role: 'textbox', 'aria-label': label, 'data-ph': label, spellcheck: 'false' });
  node.setAttribute('contenteditable', 'plaintext-only');
  if (node.contentEditable !== 'plaintext-only') node.setAttribute('contenteditable', 'true');
  node.textContent = value;
  node.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); node.blur(); } });
  node.addEventListener('input', () => onText((node.textContent ?? '').replace(/[\r\n]+/g, ' ').slice(0, max)));
  node.addEventListener('blur', () => { if (!node.textContent?.trim()) node.textContent = ''; });
  return node;
}

/** ⇄ 모양 두 화살표 (색은 글자색을 따라가요) */
function swapIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'dvv-swap-ico');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4');
  svg.append(path);
  return svg;
}

/**
 * 보며 고치기 화면
 * @param {string} raw
 * @returns {{ node: HTMLElement, value: () => string | null } | null}
 */
export function dmVisualFields(raw) {
  const first = readDmSource(raw);
  if (!first) return null;
  /** @type {DmModel} */
  let model = first;
  let picked = -1;
  let codeOpen = false;
  let styleOpen = false;
  const root = el('div', { class: 'dvv b-dm' });
  const code = el('textarea', { class: 'dvv-code', rows: 10, spellcheck: false, 'aria-label': 'DM 블록 원문' });
  const codeNote = el('p', { class: 'form-error', role: 'alert', hidden: true });
  const btn = (text, onclick, cls = '', label = '') => el('button', { type: 'button', class: `dvv-btn ${cls}`.trim(), text, onclick, ...(label ? { 'aria-label': label } : {}) });
  const msgs = () => /** @type {Msg[]} */ (model.rows.filter((r) => r.kind === 'msg'));
  const otherName = () => [...msgs()].reverse().find((x) => x.who !== '나')?.who || '상대';
  const seenRow = () => /** @type {{ kind: 'seen', on: boolean, raw: string } | undefined} */ (model.rows.find((r) => r.kind === 'seen'));

  const paint = paintTools('dm', { get: () => model.paint, set: (v) => { model.paint = v; }, redraw: () => draw() });
  function head() {
    return el('div', { class: 'dvv-head' },
      el('span', { class: 'dvv-head-title' }, el('span', { class: 'dvv-head-icon', 'aria-hidden': 'true' }), 'DM 블록'),
      codeOpen ? null : btn('스타일', () => { styleOpen = !styleOpen; draw(); }, `dvv-head-btn${styleOpen ? ' is-on' : ''}`, '맨 아래 읽음 표시'),
      codeOpen ? null : paint.button('dvv-btn dvv-head-btn'),
      btn('{ }', toggleCode, `dvv-head-btn dvv-mono${codeOpen ? ' is-on' : ''}`, codeOpen ? '보며 고치기로 돌아가기' : '코드로 보기'));
  }
  function stylePop() {
    if (!styleOpen || codeOpen) return null;
    const on = seenRow()?.on === true;
    const setSeen = (v) => {
      const row = seenRow();
      if (row) row.on = v;
      else if (v) model.rows.push({ kind: 'seen', on: true, raw: '' });
      draw();
    };
    const pill = (text, act, onclick) => el('button', { type: 'button', class: `dvv-pill${act ? ' is-on' : ''}`, 'aria-pressed': String(act), text, onclick });
    return el('div', { class: 'dvv-pop', role: 'group', 'aria-label': 'DM 스타일' },
      el('div', { class: 'dvv-pop-row' }, el('span', { text: '맨 아래 「읽음」' }),
        el('span', { class: 'dvv-pop-pills' }, pill('보이기', on, () => setSeen(true)), pill('숨기기', !on, () => setSeen(false)))),
      el('p', { class: 'dvv-pop-hint', text: '마지막 말풍선이 다 나온 뒤 「읽음」이 떠요.' }));
  }
  function bar() {
    const account = model.head.account;
    return el('div', { class: 'dm-head dvv-bar' },
      el('span', { class: 'dm-ring', 'aria-hidden': 'true' }, el('span', { text: Array.from(account)[0] ?? '?' })),
      el('span', { class: 'dm-who' },
        editable('b', account, '계정 이름 (예: eunwoo.s)', (v) => { model.head.account = v; model.head.dirty = true; }, 'dvv-account', 40),
        el('small', { text: '활동 중' })));
  }
  function swapBtn(r) {
    const mine = r.who === '나';
    const b = el('button', { type: 'button', class: 'dvv-swap', 'aria-label': mine ? '상대가 보낸 말로 바꾸기 (왼쪽으로)' : '내가 보낸 말로 바꾸기 (오른쪽으로)', title: '상대 ↔ 나',
      onclick: () => { r.who = mine ? otherName() : '나'; draw(); } }, swapIcon());
    b.addEventListener('pointerdown', (e) => e.preventDefault());
    return b;
  }

  function list() {
    const box = el('div', { class: 'sc-list dvv-list', role: 'list', 'aria-label': '말풍선' });
    let prev = null;
    model.rows.forEach((r, i) => {
      const on = i === picked;
      let node;
      if (r.kind === 'msg') {
        const mine = r.who === '나';
        const content = r.photo
          ? el('span', { class: 'sc-photo dvv-photo' }, editable('span', r.text, '사진 설명 (예: 바다 사진)', (v) => { r.text = v; }, 'sc-photo-cap dvv-text', 100))
          : editable('span', r.text, '말풍선 내용', (v) => { r.text = v; }, 'sc-bubble dvv-text', 1000);
        node = el('div', { class: 'dvv-msg' },
          !mine && prev !== r.who ? editable('span', r.who, '보낸 사람', (v) => { r.who = v; }, 'dvv-who', 20) : null,
          el('div', { class: `sc-row dvv-row${mine ? ' mine' : ''}` },
            mine ? null : el('span', { class: 'sc-avatar', 'aria-hidden': 'true', text: Array.from(model.head.account)[0] ?? '?' }),
            el('span', { class: 'dvv-line' },
              el('span', { class: 'sc-wrap' }, content, r.heart ? el('span', { class: 'sc-heart', 'aria-label': '하트', text: '♥' }) : null),
              swapBtn(r))));
        prev = r.who;
      } else if (r.kind === 'seen') {
        node = r.on ? el('div', { class: 'dvv-seen' }, el('small', { class: 'dm-seen', text: '읽음' })) : null;
        prev = null;
      } else {
        node = el('div', { class: 'dvv-raw' }, el('span', { class: 'dvv-raw-tag', text: '원문' }), editable('span', r.text.trim(), '원문 줄', (v) => { r.text = `${model.indent}${v}`; }, '', 400));
        prev = null;
      }
      if (!node) return;
      const item = el('div', { class: `dvv-item${on ? ' is-on' : ''}`, role: 'listitem', 'data-k': i }, node, on && r.kind !== 'seen' ? miniBar(r, i) : null);
      item.addEventListener('focusin', (e) => {
        if (picked === i) return;
        const who = /** @type {HTMLElement} */ (e.target).classList?.contains('dvv-who');
        picked = i;
        draw();
        /** @type {HTMLElement | null} */ (root.querySelector(`[data-k="${i}"] ${who ? '.dvv-who' : '.dvv-ed:not(.dvv-who)'}`))?.focus();
      });
      box.append(item);
    });
    return el('div', { class: 'dvv-area' }, box,
      el('div', { class: 'dm-input dvv-fake', 'aria-hidden': 'true', text: '메시지 보내기…' }),
      el('div', { class: 'dvv-adds' },
        btn('+ 상대 말', () => add({ kind: 'msg', who: otherName(), text: '', photo: false, heart: false, raw: '', heartRaw: '' }), 'dvv-add'),
        btn('+ 내 말', () => add({ kind: 'msg', who: '나', text: '', photo: false, heart: false, raw: '', heartRaw: '' }), 'dvv-add is-mine'),
        btn('+ 사진', () => add({ kind: 'msg', who: otherName(), text: '사진', photo: true, heart: false, raw: '', heartRaw: '' }), 'dvv-add is-photo')));
  }
  function miniBar(r, i) {
    const move = (d) => {
      const j = i + d;
      if (j < 0 || j >= model.rows.length || model.rows[j].kind === 'seen') return;
      [model.rows[i], model.rows[j]] = [model.rows[j], model.rows[i]]; picked = j; draw();
    };
    const chip = (text, onclick, act = false, label = '') => btn(text, onclick, `dvv-chip${act ? ' is-on' : ''}`, label);
    const isMsg = r.kind === 'msg';
    return el('div', { class: 'dvv-mini', role: 'group', 'aria-label': '이 말풍선 설정' },
      isMsg ? chip('하트', () => { r.heart = !r.heart; draw(); }, r.heart, '이 말풍선에 하트 켜고 끄기') : null,
      isMsg ? chip(r.photo ? '사진 → 글' : '글 → 사진', () => { r.photo = !r.photo; if (r.photo && !r.text.trim()) r.text = '사진'; draw(); }, r.photo, r.photo ? '사진을 글 말풍선으로 바꾸기' : '글 말풍선을 사진으로 바꾸기') : null,
      chip('위', () => move(-1), false, '한 줄 위로'),
      chip('아래', () => move(1), false, '한 줄 아래로'),
      chip('복제', () => { const c = structuredClone(r); if (c.kind === 'msg') { c.raw = ''; c.heartRaw = ''; } model.rows.splice(i + 1, 0, c); picked = i + 1; draw(); }),
      btn('✕', () => { model.rows.splice(i, 1); picked = -1; draw(); }, 'dvv-chip dvv-del', '삭제'));
  }
  function add(row) {
    const seen = seenRow();
    const pos = seen ? model.rows.indexOf(/** @type {any} */ (seen)) : model.rows.length; // '읽음'은 늘 맨 아래
    model.rows.splice(pos, 0, row);
    picked = pos;
    draw();
    /** @type {HTMLElement | null} */ (root.querySelector(`[data-k="${picked}"] .dvv-text`))?.focus();
  }

  function toggleCode() {
    if (codeOpen) {
      const next = readDmSource(code.value);
      if (!next) { codeNote.hidden = false; codeNote.textContent = '첫 줄이 [DM: 계정]이어야 화면으로 볼 수 있어요.'; return; }
      model = next; paint.reset(); picked = -1; codeOpen = false;
    } else {
      code.value = writeDmSource(model);
      codeOpen = true; styleOpen = false;
    }
    codeNote.hidden = true;
    draw();
  }
  function draw() {
    root.replaceChildren(...[head(), stylePop(), ...(codeOpen ? [code, codeNote] : [paint.panel(), paint.card(bar(), list())])].filter(Boolean));
  }
  draw();
  return { node: root, value: () => (codeOpen ? code.value : writeDmSource(model)) };
}
