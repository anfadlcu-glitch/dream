// @ts-check
/**
 * [디코] 서버 채팅 블록 '보며 고치기'
 *
 * 원고 글이 언제나 원본이에요. 서버 채팅 블록 글을 읽어 채팅방 모양으로 보여 주고,
 * 고친 내용을 같은 문법의 글로 돌려줘요.
 *
 *   readGuildSource(raw)   서버 채팅 블록 글 → 편집용 모델 (디코 머리줄이 아니면 null)
 *   writeGuildSource(m)    편집용 모델 → 서버 채팅 블록 글
 *   guildVisualFields(raw) 보며 고치기 화면 { node, value() }
 *
 * 줄 종류: "닉: 말", "닉 > 답장할 닉: 말", "반응: ㅋㅋ 3"(바로 위 말에 붙음), "시간: 오전 3:12"(아래 말들의 시각),
 * "구분선: 새 메시지", "채팅 입력: 켜기". 모르는 줄은 '원문' 줄로 그대로 둬요.
 */
import { paintTools } from './paint-panel.js?v=pnt1';
import { takePaint, paintLine } from '../../engine/block-paint.js?v=pnt1';
import { el } from '../../reader/dom.js';

const HEAD = /^(\s*)\[(디코|디스코드|서버\s?채팅)(?:\s*[:：]\s*([^\]]*))?\]\s*$/;
const LINE = /^(@)?([^:：]{1,45}?)\s*[:：]\s*(.*)$/;
const clean = (s, max) => String(s ?? '').replace(/[\r\n]+/g, ' ').slice(0, max);
/** 닉네임에 문법 글자(: > @)가 들어가지 않게 */
const nickOf = (s) => clean(s, 20).replace(/[:：>＞@[\]]/g, '').trim();
const nickTone = (nick) => { let h = 0; for (const ch of nick) h = (h * 31 + (ch.codePointAt(0) ?? 0)) | 0; return Math.abs(h) % 8; };
const KEY_WORDS = new Set(['반응', '시간', '구분선', '채팅입력', '메시지입력']);

/**
 * @typedef {{ label: string, count: number, raw: string }} Reaction
 * @typedef {{ kind: 'msg', who: string, to: string, text: string, at: boolean, reactions: Reaction[], raw: string }} Msg
 * @typedef {{ kind: 'time', value: string } | { kind: 'divider', value: string } | { kind: 'input', on: boolean, raw: string } | { kind: 'raw', text: string }} Other
 * @typedef {{ nl: string, paint: Record<string, any>, indent: string, head: { indent: string, word: string, server: string, channel: string, orig: string, dirty: boolean }, rows: Array<Msg|Other> }} GuildModel
 */

/** @param {string} raw @returns {GuildModel | null} */
export function readGuildSource(raw) {
  const nl = raw.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  const { paint, lines } = takePaint('guild', raw.split(/\r\n|\n|\r/));
  const h = lines[0]?.match(HEAD);
  if (!h) return null;
  const [server = '', ...rest] = (h[3] ?? '').split('|').map((x) => x.trim());
  /** @type {GuildModel} */
  const m = { nl, paint, indent: `${h[1]}  `, head: { indent: h[1], word: h[2], server, channel: rest.join(' ').replace(/^#+/, '').trim(), orig: lines[0], dirty: false }, rows: [] };
  const body = lines.slice(1).find((l) => l.trim());
  if (body) m.indent = body.match(/^\s*/)?.[0] ?? m.indent;
  for (const line of lines.slice(1)) {
    const t = line.trim();
    if (!t) continue;
    const g = t.match(LINE);
    const word = g && !g[1] ? g[2].replace(/\s/g, '') : '';
    const last = [...m.rows].reverse().find((r) => r.kind === 'msg');
    if (!g) m.rows.push({ kind: 'raw', text: line });
    else if (word === '반응' && last && m.rows[m.rows.length - 1] === last) {
      const r = g[3].trim().match(/^(.+?)\s+(\d{1,4})$/);
      /** @type {Msg} */ (last).reactions.push({ label: (r ? r[1] : g[3]).trim(), count: r ? Number(r[2]) : 1, raw: line });
    } else if (word === '시간') m.rows.push({ kind: 'time', value: g[3].trim() });
    else if (word === '구분선') m.rows.push({ kind: 'divider', value: g[3].trim() });
    else if (word === '채팅입력' || word === '메시지입력') {
      const v = g[3].trim();
      if (/^(켜기|켬|on|네|예)$/i.test(v)) m.rows.push({ kind: 'input', on: true, raw: line });
      else if (/^(끄기|끔|off|아니요)$/i.test(v)) m.rows.push({ kind: 'input', on: false, raw: line });
      else m.rows.push({ kind: 'raw', text: line });
    } else if (KEY_WORDS.has(word)) m.rows.push({ kind: 'raw', text: line });
    else {
      const [who, to = ''] = g[2].trim().split(/\s*[>＞]\s*/);
      m.rows.push({ kind: 'msg', who: who.trim(), to: to.trim(), text: g[3].trim(), at: Boolean(g[1]), reactions: [], raw: line });
    }
  }
  return m;
}

/** @param {GuildModel} m */
export function writeGuildSource(m) {
  const { head } = m;
  const out = [head.dirty
    ? `${head.indent}[${head.word}: ${clean(head.server, 40).replace(/[|\]]/g, '').trim() || '서버'} | #${clean(head.channel, 40).replace(/[|\]#]/g, '').trim() || '일반'}]`
    : head.orig];
  const pad = m.indent;
  if (paintLine(m.paint)) out.push(`${pad}${paintLine(m.paint)}`);
  const keyLine = (word, value) => `${pad}${word}: ${clean(value, 400).trim()}`;
  for (const r of m.rows) {
    if (r.kind === 'raw') out.push(r.text);
    else if (r.kind === 'time') { if (r.value.trim()) out.push(keyLine('시간', r.value)); }
    else if (r.kind === 'divider') out.push(`${pad}구분선: ${clean(r.value, 400).trim()}`.replace(/\s+$/, ''));
    else if (r.kind === 'input') {
      const was = r.raw ? readGuildSource(`${head.orig}\n${r.raw}`)?.rows[0] : null;
      out.push(was?.kind === 'input' && was.on === r.on ? r.raw : `${pad}채팅 입력: ${r.on ? '켜기' : '끄기'}`);
    }
    else {
      const text = clean(r.text, 400).trim();
      if (!text) continue; // 비어 있는 새 말은 글에 넣지 않아요
      const who = nickOf(r.who) || '익명';
      const to = nickOf(r.to);
      const need = r.at || KEY_WORDS.has(who.replace(/\s/g, ''));
      const line = `${pad}${need ? '@' : ''}${who}${to ? ` > ${to}` : ''}: ${text}`;
      const same = r.raw && readGuildSource(`${head.orig}\n${r.raw}`)?.rows[0];
      out.push(same && same.kind === 'msg' && same.who === who && same.to === to && same.text === text && same.at === need ? r.raw : line);
      for (const x of r.reactions) {
        const label = clean(x.label, 12).replace(/\s+\d{1,4}$/, '').trim();
        if (!label) continue;
        const count = Math.min(9999, Math.max(1, Math.round(x.count) || 1));
        const was = x.raw && x.raw.trim().match(/^반응\s*[:：]\s*(.+?)(?:\s+(\d{1,4}))?$/);
        out.push(was && was[1].trim() === label && Number(was[2] ?? 1) === count ? x.raw : `${pad}반응: ${label} ${count}`);
      }
    }
  }
  return out.join(m.nl);
}

/** 글자 자체를 고치는 칸 (흰 입력칸 없이, 점선만) */
function editable(tag, value, label, onText, cls = '', max = 200) {
  const node = el(tag, { class: `gvv-ed ${cls}`.trim(), role: 'textbox', 'aria-label': label, 'data-ph': label, spellcheck: 'false' });
  node.setAttribute('contenteditable', 'plaintext-only');
  if (node.contentEditable !== 'plaintext-only') node.setAttribute('contenteditable', 'true');
  node.textContent = value;
  node.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); node.blur(); } });
  node.addEventListener('input', () => onText((node.textContent ?? '').replace(/[\r\n]+/g, ' ').slice(0, max)));
  node.addEventListener('blur', () => { if (!node.textContent?.trim()) node.textContent = ''; });
  return node;
}

/**
 * 보며 고치기 화면
 * @param {string} raw
 * @returns {{ node: HTMLElement, value: () => string | null } | null}
 */
export function guildVisualFields(raw) {
  const first = readGuildSource(raw);
  if (!first) return null;
  /** @type {GuildModel} */
  let model = first;
  let picked = -1;
  let codeOpen = false;
  let styleOpen = false;
  const root = el('div', { class: 'gvv b-guild' });
  const code = el('textarea', { class: 'gvv-code', rows: 10, spellcheck: false, 'aria-label': '서버 채팅 블록 원문' });
  const codeNote = el('p', { class: 'form-error', role: 'alert', hidden: true });
  const btn = (text, onclick, cls = '', label = '') => el('button', { type: 'button', class: `gvv-btn ${cls}`.trim(), text, onclick, ...(label ? { 'aria-label': label } : {}) });
  const msgs = () => /** @type {Msg[]} */ (model.rows.filter((r) => r.kind === 'msg'));
  const inputRow = () => /** @type {{ kind: 'input', on: boolean, raw: string } | undefined} */ (model.rows.find((r) => r.kind === 'input'));
  /** 새 말을 쓸 사람: 마지막에 말한 사람 바로 전 사람 (대화가 번갈아 가게) */
  const nextNick = () => {
    const all = msgs();
    const last = all[all.length - 1]?.who;
    return [...all].reverse().find((x) => x.who !== last)?.who || last || '익명';
  };

  const paint = paintTools('guild', { get: () => model.paint, set: (v) => { model.paint = v; }, redraw: () => draw() });
  function head() {
    return el('div', { class: 'gvv-head' },
      el('span', { class: 'gvv-head-title' }, el('span', { class: 'gvv-head-icon', 'aria-hidden': 'true', text: '#' }), '서버 채팅 블록'),
      codeOpen ? null : btn('스타일', () => { styleOpen = !styleOpen; draw(); }, `gvv-head-btn${styleOpen ? ' is-on' : ''}`, '독자 채팅 입력'),
      codeOpen ? null : paint.button('gvv-btn gvv-head-btn'),
      btn('{ }', toggleCode, `gvv-head-btn gvv-mono${codeOpen ? ' is-on' : ''}`, codeOpen ? '보며 고치기로 돌아가기' : '코드로 보기'));
  }
  function stylePop() {
    if (!styleOpen || codeOpen) return null;
    const on = inputRow()?.on === true;
    const setInput = (v) => {
      const row = inputRow();
      if (row) row.on = v;
      else if (v) model.rows.push({ kind: 'input', on: true, raw: '' });
      draw();
    };
    const pill = (text, act, onclick) => el('button', { type: 'button', class: `gvv-pill${act ? ' is-on' : ''}`, 'aria-pressed': String(act), text, onclick });
    return el('div', { class: 'gvv-pop', role: 'group', 'aria-label': '서버 채팅 스타일' },
      el('div', { class: 'gvv-pop-row' }, el('span', { text: '독자 채팅 입력' }),
        el('span', { class: 'gvv-pop-pills' }, pill('켜기', on, () => setInput(true)), pill('끄기', !on, () => setInput(false)))),
      el('p', { class: 'gvv-pop-hint', text: '켜면 독자도 이 채널에 메시지를 쳐 볼 수 있어요 (저장은 안 돼요).' }));
  }
  function channelBar() {
    return el('div', { class: 'gd-head gvv-chan' },
      el('span', { class: 'gd-hash', 'aria-hidden': 'true', text: '#' }),
      editable('b', model.head.channel, '채널 이름', (v) => { model.head.channel = v.replace(/^#+/, ''); model.head.dirty = true; }, 'gvv-channel', 40),
      editable('span', model.head.server, '서버 이름', (v) => { model.head.server = v; model.head.dirty = true; }, 'gd-server gvv-server', 40));
  }

  function list() {
    const box = el('div', { class: 'gvv-list', role: 'list', 'aria-label': '메시지' });
    let prev = null;
    let time = '';
    model.rows.forEach((r, i) => {
      const on = i === picked;
      let node;
      if (r.kind === 'msg') {
        const grouped = prev === r.who && !r.to;
        const tone = nickTone(r.who);
        node = el('div', { class: `gd-msg gvv-msg${grouped ? ' grouped' : ''}` },
          r.to ? el('div', { class: 'gd-reply' },
            el('span', { class: 'gvv-reply-mark', 'aria-hidden': 'true' }),
            el('span', { class: `gd-mini gd-c${nickTone(r.to)}`, 'aria-hidden': 'true', text: Array.from(r.to)[0] ?? '?' }),
            editable('b', r.to, '답장할 사람', (v) => { r.to = v; }, `gvv-to gd-t${nickTone(r.to)}`, 20)) : null,
          el('div', { class: 'gd-row' },
            grouped && !on ? el('span', { class: 'gd-gap', 'aria-hidden': 'true' }) : el('span', { class: `gd-avatar gd-c${tone}`, 'aria-hidden': 'true', text: Array.from(r.who)[0] ?? '?' }),
            el('div', { class: 'gd-body' },
              grouped && !on ? null : el('div', { class: 'gd-name-row' },
                editable('b', r.who, '닉네임', (v) => { r.who = v; }, `gd-name gd-t${tone} gvv-who`, 20),
                time ? el('span', { class: 'gd-time', text: `오늘 ${time}` }) : null),
              editable('p', r.text, '메시지', (v) => { r.text = v; }, 'gd-text gvv-text', 400),
              r.reactions.length ? el('div', { class: 'gd-reacts' }, ...r.reactions.map((x) => reaction(r, x, on))) : null)));
        prev = r.who;
      } else if (r.kind === 'divider') {
        node = el('div', { class: 'gd-divider gvv-divider', role: 'separator' }, editable('span', r.value, '구분선 글 (예: 새 메시지)', (v) => { r.value = v; }, '', 40));
        prev = null;
      } else if (r.kind === 'time') {
        time = r.value;
        node = el('div', { class: 'gvv-mark' }, el('span', { text: '이 아래 시각' }), editable('span', r.value, '시각 (예: 오전 3:12)', (v) => { r.value = v; }, 'gvv-mark-val', 20));
        prev = null;
      } else if (r.kind === 'input') {
        node = el('div', { class: 'gvv-mark' }, el('span', { text: `독자 채팅 입력 ${r.on ? '켜짐' : '꺼짐'}` }));
      } else {
        node = el('div', { class: 'gvv-raw' }, el('span', { class: 'gvv-raw-tag', text: '원문' }), editable('span', r.text.trim(), '원문 줄', (v) => { r.text = `${model.indent}${v}`; }, '', 400));
        prev = null;
      }
      const item = el('div', { class: `gvv-item${on ? ' is-on' : ''}`, role: 'listitem', 'data-k': i }, node, on && r.kind !== 'input' ? miniBar(r, i) : null);
      item.addEventListener('focusin', (e) => {
        if (picked === i) return;
        const target = /** @type {HTMLElement} */ (e.target);
        const which = ['gvv-who', 'gvv-to', 'gvv-react-label'].find((c) => target.classList?.contains(c));
        picked = i;
        draw();
        /** @type {HTMLElement | null} */ (root.querySelector(`[data-k="${i}"] ${which ? `.${which}` : '.gvv-ed:not(.gvv-who):not(.gvv-to):not(.gvv-react-label)'}`))?.focus();
      });
      box.append(item);
    });
    return el('div', { class: 'gvv-area' }, box,
      el('div', { class: 'gvv-adds' },
        btn('+ 새 메시지', () => add({ kind: 'msg', who: nextNick(), to: '', text: '', at: false, reactions: [], raw: '' }), 'gvv-add is-main'),
        btn('+ 구분선', () => add({ kind: 'divider', value: '새 메시지' }), 'gvv-add'),
        btn('+ 시각', () => add({ kind: 'time', value: '' }), 'gvv-add')));
  }
  /** 반응 칩: 고를 때만 글·숫자를 고쳐요 */
  function reaction(r, x, on) {
    if (!on) return el('span', { class: 'gd-react gvv-react' }, el('span', { text: x.label }), el('span', { text: String(x.count) }));
    return el('span', { class: 'gd-react gvv-react is-edit' },
      editable('span', x.label, '반응 글자 (예: ㅋㅋ)', (v) => { x.label = v; }, 'gvv-react-label', 12),
      btn('−', () => { if (x.count <= 1) r.reactions.splice(r.reactions.indexOf(x), 1); else x.count -= 1; draw(); }, 'gvv-react-step', x.count <= 1 ? '반응 지우기' : '반응 수 줄이기'),
      el('span', { class: 'gvv-react-count', text: String(x.count) }),
      btn('+', () => { x.count = Math.min(9999, x.count + 1); draw(); }, 'gvv-react-step', '반응 수 늘리기'));
  }
  function miniBar(r, i) {
    const move = (d) => { const j = i + d; if (j < 0 || j >= model.rows.length) return; [model.rows[i], model.rows[j]] = [model.rows[j], model.rows[i]]; picked = j; draw(); };
    const chip = (text, onclick, act = false, label = '') => btn(text, onclick, `gvv-chip${act ? ' is-on' : ''}`, label);
    const isMsg = r.kind === 'msg';
    const before = isMsg ? [...model.rows.slice(0, i)].reverse().find((x) => x.kind === 'msg' && x.who !== r.who) : null;
    return el('div', { class: 'gvv-mini', role: 'group', 'aria-label': '이 줄 설정' },
      isMsg ? chip('답장', () => { r.to = r.to ? '' : (/** @type {Msg} */ (before ?? {})).who || ''; draw(); }, Boolean(r.to), before || r.to ? '위 사람 말에 답장 켜고 끄기' : '답장할 말이 위에 없어요') : null,
      isMsg ? chip('+ 반응', () => { if (r.reactions.length < 6) r.reactions.push({ label: 'ㅋㅋ', count: 1, raw: '' }); draw(); }, false, '반응 더하기 (6개까지)') : null,
      chip('위', () => move(-1), false, '한 줄 위로'),
      chip('아래', () => move(1), false, '한 줄 아래로'),
      chip('복제', () => { const c = structuredClone(r); if (c.kind === 'msg') c.raw = ''; model.rows.splice(i + 1, 0, c); picked = i + 1; draw(); }),
      btn('✕', () => { model.rows.splice(i, 1); picked = -1; draw(); }, 'gvv-chip gvv-del', '삭제'));
  }
  function add(row) {
    const at = inputRow() ? model.rows.indexOf(/** @type {any} */ (inputRow())) : model.rows.length;
    const pos = at >= 0 && at === model.rows.length - 1 ? at : model.rows.length; // 맨 끝 '채팅 입력' 줄 앞에 넣어요
    model.rows.splice(pos, 0, row);
    picked = pos;
    draw();
    /** @type {HTMLElement | null} */ (root.querySelector(`[data-k="${picked}"] .gvv-ed:not(.gvv-who)`))?.focus();
  }

  function toggleCode() {
    if (codeOpen) {
      const next = readGuildSource(code.value);
      if (!next) { codeNote.hidden = false; codeNote.textContent = '첫 줄이 [디코: 서버 | #채널]이어야 화면으로 볼 수 있어요.'; return; }
      model = next; paint.reset(); picked = -1; codeOpen = false;
    } else {
      code.value = writeGuildSource(model);
      codeOpen = true; styleOpen = false;
    }
    codeNote.hidden = true;
    draw();
  }
  function draw() {
    root.replaceChildren(...[head(), stylePop(), ...(codeOpen ? [code, codeNote] : [paint.panel(), paint.card(channelBar(), list())])].filter(Boolean));
  }
  draw();
  return { node: root, value: () => (codeOpen ? code.value : writeGuildSource(model)) };
}
