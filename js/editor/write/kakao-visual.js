// @ts-check
/**
 * [카톡] 대화방 블록 '보며 고치기'
 *
 * 원고 글이 언제나 원본이에요. 카톡 블록 글(@이름: 말 줄들)을 읽어 대화방 모양으로 보여 주고,
 * 고친 내용을 같은 문법의 글로 돌려줘요.
 *
 *   readKakaoSource(raw)   카톡 블록 글 → 편집용 모델 (말풍선이 하나도 없으면 null)
 *   writeKakaoSource(m)    편집용 모델 → 카톡 블록 글
 *   kakaoVisualFields(raw) 보며 고치기 화면 { node, value() }
 *
 * 말풍선 줄 앞의 [느림]·[빠름]·[2.5초 뒤]·[망설임]·[동시 발송]·[보낸 시각]·[날짜]는 말풍선 설정으로 읽고,
 * 줄 끝의 (3초 뒤 읽음)도 그대로 지켜요. 모르는 줄은 '원문' 줄로 그대로 둬요.
 */
import { paintTools } from './paint-panel.js?v=ppr1';
import { el } from '../../reader/dom.js';
import { formatKakaoDate } from '../../engine/kakao-date.js';
import { parseMessengerHeader, messengerHeader } from '../parser.js?v=stg15';

const HEAD = /^\[(카톡|메신저)(?:\s*:\s*([^\]]*))?\]$/;
const READ_AFTER = /\s*[（(]\s*\d+(?:\.\d+)?\s*초\s*(?:뒤|후)?\s*읽음\s*[)）]\s*$/;
const READ_RECEIPT = /\s*[（(]\s*1\s*(숨김|유지)\s*[)）]\s*$/;
const THEMES = [['', '기본'], ['yellow', '노랑'], ['green', '초록'], ['blue', '파랑'], ['purple', '보라'], ['pink', '분홍'], ['mono', '흑백'], ['dark', '어두운 방']];
const BGS = [['', '기본'], ['sky', '하늘'], ['gray', '회색'], ['white', '흰색'], ['dark', '어두운']];
const SPEED_LABEL = { '': '보통', slow: '느림', fast: '빠름' };
const WAIT = /^\[\s*(\d+(?:\.\d+)?)\s*초(?:\s*(?:뒤|후))?\s*\]$/;
/** 초 숫자를 0.1초 단위 글자로 (1.50 → 1.5) */
const secs = (n) => String(Math.round(n * 10) / 10);
/** 말풍선 도착 때: 보통·빠름·느림, 또는 직접 정한 초 */
const speedLabel = (sp) => (typeof sp === 'number' ? `${secs(sp)}초 뒤` : SPEED_LABEL[sp]);
const clean = (s, max) => String(s ?? '').replace(/[\r\n]+/g, ' ').slice(0, max);

/**
 * @typedef {{ kind: 'b', who: string, text: string, unread: string, speed: ''|'slow'|'fast'|number, typing: boolean, typingDuration?: number, together: boolean, extra: string[], id?: string, parent?: string, showInChat?: boolean }} Bubble
 * @typedef {{ kind: 'date', label: string }} DateRow
 * @typedef {{ kind: 'read', marker: string }} ReadRow
 * @typedef {{ kind: 'raw', text: string }} RawRow
 * @typedef {{ nl: string, head: { pre: string, word: string, room: string, look: Record<string, any>, unknown: string[], dirty: boolean, had: boolean, orig: string } , notices: Array<{text?: string, messageId?: string}>, rows: Array<Bubble|DateRow|ReadRow|RawRow> }} KakaoModel
 */

/** 줄 앞의 [..] 묶음들을 하나씩 떼어 내요 */
function splitTokens(line) {
  const tokens = [];
  let rest = line.trim();
  for (let m = rest.match(/^\[[^\]\r\n]*\]\s*/); m; m = rest.match(/^\[[^\]\r\n]*\]\s*/)) {
    tokens.push(m[0].trim());
    rest = rest.slice(m[0].length);
  }
  return { tokens, rest };
}

/** @param {string} raw @returns {KakaoModel | null} */
export function readKakaoSource(raw) {
  const nl = raw.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  /** @type {KakaoModel} */
  const m = { nl, head: { pre: '', word: '카톡', room: '', look: {}, unknown: [], dirty: false, had: false, orig: '' }, notices: [], rows: [] };
  /** 다음 말풍선에 붙일 설정 (혼자 있는 [느림] 줄 등) */
  let carry = { speed: /** @type {''|'slow'|'fast'|number} */ (''), typing: false, extra: /** @type {string[]} */ ([]), together: false };
  let carryRaw = [];
  const resetCarry = () => { carry = { speed: '', typing: false, extra: [], together: false }; carryRaw = []; };
  let bubbles = 0;
  raw.split(/\r\n|\n|\r/).forEach((line, index) => {
    if (!line.trim()) return;
    const marker = line.trim();
    if (/^\[(?:마지막\s*읽음|읽음\s*처리)\]$/.test(marker)) {
      m.rows.push({ kind: 'read', marker });
      return;
    }
    const { tokens, rest } = splitTokens(line);
    const local = { ...carry, extra: [...carry.extra] };
    let unknownToken = false;
    let id, parent, showInChat, typingDuration;
    for (const tk of tokens) {
      const inner = tk.slice(1, -1).trim();
      const head = tk.match(HEAD);
      if (head && index === 0 && !m.head.had) {
        const parsed = parseMessengerHeader(head[2] ?? '');
        m.head = { pre: m.head.pre, word: head[1], room: parsed.room, look: parsed.look, unknown: parsed.unknown, dirty: false, had: true, orig: tk };
      } else if (head) unknownToken = true;
      else if (!m.head.had && index === 0 && /^\[(?:소리|화면)\s*[:：]/.test(tk)) m.head.pre += `${tk} `;
      else if (!rest && /^카톡 공지 예약\s*:\s*[A-Za-z0-9_-]{1,64}\s*\|\s*\S/.test(inner)) {
        const scheduled = inner.match(/^카톡 공지 예약\s*:\s*([A-Za-z0-9_-]{1,64})\s*\|\s*(.+)$/);
        if (scheduled) m.notices.push({ messageId: scheduled[1], text: scheduled[2].trim() });
      }
      else if (!rest && /^카톡 공지 원문\s*:\s*[A-Za-z0-9_-]+$/.test(inner)) m.notices.push({ messageId: inner.split(':')[1].trim() });
      else if (!rest && /^카톡 공지\s*:/.test(inner)) m.notices.push({ text: inner.slice(inner.indexOf(':') + 1).trim() });
      else if (rest && /^메시지 ID\s*:\s*[A-Za-z0-9_-]+$/.test(inner)) id = inner.split(':')[1].trim();
      else if (rest && /^묶음 답장\s*:\s*[A-Za-z0-9_-]+(?:\s*\|\s*채팅방에도 표시)?$/.test(inner)) {
        const parts = inner.slice(inner.indexOf(':') + 1).split('|');
        parent = parts[0].trim();
        showInChat = parts.length > 1;
      }
      else if (inner === '느림') local.speed = 'slow';
      else if (inner === '빠름') local.speed = 'fast';
      else if (WAIT.test(tk) && Number(tk.match(WAIT)?.[1]) >= 0.1 && Number(tk.match(WAIT)?.[1]) <= 60) local.speed = Number(tk.match(WAIT)?.[1]);
      else if (rest && /^입력\s*중\s+\d+(?:\.\d+)?\s*초$/.test(inner)) typingDuration = Math.min(8000, Math.max(100, Math.round(Number(inner.match(/\d+(?:\.\d+)?/)[0]) * 1000)));
      else if (inner === '망설임') local.typing = true;
      else if (/^동시\s*발송$/.test(inner)) local.together = true;
      else if (/^(다음 날|날짜\s*:\s*.+)$/.test(inner)) m.rows.push({ kind: 'date', label: inner === '다음 날' ? '다음 날' : inner.replace(/^날짜\s*:\s*/, '').trim() });
      else local.extra.push(tk);
    }
    const at = rest.match(/^@\s*([^:：]{1,20})[:：]\s?(.*)$/);
    if (unknownToken || (rest && !at)) {
      m.rows.push({ kind: 'raw', text: line.trim() });
      resetCarry();
      return;
    }
    if (!at) {
      // 말풍선 없이 설정만 있는 줄: [느림]·[망설임]처럼 다음 말풍선에 붙는 것만 넘겨요
      const added = local.extra.slice(carry.extra.length);
      if (added.some((tk) => !/^\[(?:보낸 시각|배경음)/.test(tk))) {
        m.rows.push({ kind: 'raw', text: line.trim() });
        return;
      }
      const carries = added.length || local.speed !== carry.speed || local.typing !== carry.typing || local.together !== carry.together;
      carry = local;
      if (carries) carryRaw.push(line.trim());
      return;
    }
    const unread = (at[2].match(READ_RECEIPT) ?? at[2].match(READ_AFTER))?.[0] ?? '';
    m.rows.push({ kind: 'b', who: at[1].trim(), text: unread ? at[2].slice(0, -unread.length) : at[2], unread: unread.trim(), speed: local.speed, typing: local.typing, typingDuration, together: local.together, extra: local.extra, id, parent, showInChat });
    bubbles++;
    resetCarry();
  });
  // 끝에 남은 설정만 있는 줄은 원문으로 지켜요
  for (const text of carryRaw) m.rows.push({ kind: 'raw', text });
  return bubbles ? m : null;
}

/** @param {KakaoModel} m */
export function writeKakaoSource(m) {
  const out = [];
  const hasNotices = m.notices.some((n) => n.text?.trim() || n.messageId);
  if (m.head.had || m.head.dirty || hasNotices) {
    let head = m.head.orig;
    if (m.head.dirty || !m.head.had) {
      head = messengerHeader({ room: clean(m.head.room, 30).trim(), look: m.head.look });
      if (m.head.unknown.length) head = head.replace(/\]$/, `${head === '[카톡]' ? ': ' : ', '}${m.head.unknown.join(', ')}]`);
      head = head.replace(/^\[카톡/, `[${m.head.word}`);
    }
    if (m.head.had || hasNotices || head !== `[${m.head.word}]`) out.push(`${m.head.pre}${head}`);
    else if (m.head.pre.trim()) out.push(m.head.pre.trim());
  } else if (m.head.pre.trim()) out.push(m.head.pre.trim());
  const ids = new Set(m.rows.filter((r) => r.kind === 'b' && r.id && r.text.trim()).map((r) => r.kind === 'b' && r.id));
  for (const n of m.notices.slice(0, 10)) {
    const text = clean(n.text, 1000).replace(/]/g, '］').trim();
    if (n.messageId) {
      if (!ids.has(n.messageId)) continue;
      if (n.text === undefined) out.push(`[카톡 공지 원문: ${n.messageId}]`);
      else if (text) out.push(`[카톡 공지 예약: ${n.messageId} | ${text}]`);
    } else if (text) out.push(`[카톡 공지: ${text}]`);
  }
  for (const r of m.rows) {
    if (r.kind === 'raw') out.push(r.text);
    else if (r.kind === 'read') out.push(r.marker);
    else if (r.kind === 'date') {
      const label = clean(r.label, 40).replace(/[\]]/g, '').trim();
      if (label) out.push(label === '다음 날' ? '[다음 날]' : `[날짜: ${label}]`);
    } else {
      const text = clean(r.text, 1000);
      if (!text.trim()) continue; // 비어 있는 새 말풍선은 글에 넣지 않아요
      const who = clean(r.who, 20).replace(/[:：@[\]]/g, '').trim() || '상대';
      const pre = [r.id ? `[메시지 ID: ${r.id}]` : '', r.parent && ids.has(r.parent) ? `[묶음 답장: ${r.parent}${r.showInChat ? ' | 채팅방에도 표시' : ''}]` : '', r.together ? '[동시 발송]' : '', typeof r.speed === 'number' ? `[${secs(Math.min(60, Math.max(0.1, r.speed)))}초 뒤]` : r.speed === 'slow' ? '[느림]' : r.speed === 'fast' ? '[빠름]' : '', r.typing ? '[망설임]' : '', r.typingDuration !== undefined ? `[입력 중 ${r.typingDuration / 1000}초]` : '', ...r.extra].filter(Boolean);
      out.push(`${pre.length ? `${pre.join(' ')} ` : ''}@${who}: ${text.trim()}${r.unread && (who === '나' || READ_RECEIPT.test(r.unread)) ? r.unread : ''}`);
    }
  }
  return out.join(m.nl);
}

/** 글자 자체를 고치는 칸 (흰 입력칸 없이, 점선만) */
function editable(tag, value, label, onText, cls = '', max = 200) {
  const node = el(tag, { class: `kvv-ed ${cls}`.trim(), role: 'textbox', 'aria-label': label, 'data-ph': label, spellcheck: 'false' });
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
export function kakaoVisualFields(raw) {
  const first = readKakaoSource(raw);
  if (!first) return null;
  /** @type {KakaoModel} */
  let model = first;
  let picked = -1;
  let codeOpen = false;
  let styleOpen = false;
  /** 말풍선 미니 바의 시계(도착 때) 고르기가 열렸는지 */
  let timeOpen = '';
  const root = el('div', { class: 'kvv' });
  const code = el('textarea', { class: 'kvv-code', rows: 10, spellcheck: false, 'aria-label': '카톡 블록 원문' });
  const codeNote = el('p', { class: 'form-error', role: 'alert', hidden: true });
  const btn = (text, onclick, cls = '', label = '') => el('button', { type: 'button', class: `kvv-btn ${cls}`.trim(), text, onclick, ...(label ? { 'aria-label': label } : {}) });
  const bubbles = () => /** @type {Bubble[]} */ (model.rows.filter((r) => r.kind === 'b'));
  const otherName = () => [...bubbles()].reverse().find((b) => b.who !== '나')?.who || model.head.room.trim() || '상대';
  const roomName = () => model.head.room.trim() || bubbles().find((b) => b.who !== '나')?.who || '대화방';
  const setLook = (key, value) => {
    if (value) model.head.look[key] = value; else delete model.head.look[key];
    model.head.dirty = true;
  };

  const paint = paintTools('messenger', { get: () => model.head.look.paint ?? {}, set: (v) => setLook('paint', Object.keys(v).length ? v : ''), redraw: () => draw() });
  function head() {
    return el('div', { class: 'kvv-head' },
      el('span', { class: 'kvv-head-title' }, el('span', { class: 'kvv-head-icon', 'aria-hidden': 'true' }), '카톡 블록'),
      codeOpen ? null : btn('스타일', () => { styleOpen = !styleOpen; draw(); }, `kvv-head-btn${styleOpen ? ' is-on' : ''}`, '말풍선 색·배경·전체 속도'),
      codeOpen ? null : paint.button('kvv-btn kvv-head-btn'),
      btn('{ }', toggleCode, `kvv-head-btn kvv-mono${codeOpen ? ' is-on' : ''}`, codeOpen ? '보며 고치기로 돌아가기' : '코드로 보기'));
  }
  function stylePop() {
    if (!styleOpen || codeOpen) return null;
    const pill = (text, on, onclick) => el('button', { type: 'button', class: `kvv-pill${on ? ' is-on' : ''}`, 'aria-pressed': String(on), text, onclick });
    const all = bubbles();
    const speedNow = all.length && all.every((b) => b.speed === all[0].speed) ? all[0].speed : null;
    return el('div', { class: 'kvv-pop', role: 'group', 'aria-label': '카톡 스타일' },
      el('div', { class: 'kvv-pop-row' }, el('span', { text: '말풍선 색' }),
        el('span', { class: 'kvv-pop-pills' }, ...THEMES.map(([id, word]) => pill(word, (model.head.look.theme ?? '') === id, () => { setLook('theme', id); draw(); })))),
      el('div', { class: 'kvv-pop-row' }, el('span', { text: '배경' }),
        el('span', { class: 'kvv-pop-pills' }, ...BGS.map(([id, word]) => pill(word, (model.head.look.bg ?? '') === id, () => { setLook('bg', id); draw(); })))),
      el('div', { class: 'kvv-pop-row' }, el('span', { text: '전체 속도' }),
        el('span', { class: 'kvv-pop-pills' }, ...[['', '보통'], ['fast', '빠르게'], ['slow', '느리게']].map(([id, word]) =>
          pill(word, speedNow === id, () => { for (const b of all) b.speed = /** @type {any} */ (id); draw(); })))),
      el('div', { class: 'kvv-pop-row' }, el('span', { text: '말풍선 등장' }),
        el('span', { class: 'kvv-pop-pills' }, ...[['typewriter', '한 글자씩 타이핑'], ['pop', '문장 전체가 톡 올라오기']].map(([id, word]) =>
          pill(word, (model.head.look.animation ?? 'typewriter') === id, () => { setLook('animation', id); draw(); })))),
      el('label', { class: 'kvv-pop-row' }, el('input', { type: 'checkbox', checked: model.head.look.hideTyping === true,
        onchange: (event) => setLook('hideTyping', /** @type {HTMLInputElement} */ (event.currentTarget).checked) }), '입력 중… 숨기기'),
      el('p', { class: 'kvv-pop-hint', text: '글꼴·글씨 크기·숫자 1·시간 표시는 아래 「말풍선·배경·글꼴」에서 골라요.' }));
  }

  function room() {
    return el('div', { class: 'kvv-room m-head' },
      editable('b', model.head.room, roomName(), (v) => { model.head.room = v; model.head.dirty = true; }, 'kvv-room-name', 30));
  }

  let chosenNotice = 0;
  let openedThread = '';
  const ensureId = (b) => {
    if (b.id) return b.id;
    let index = 1;
    const used = new Set(bubbles().map((x) => x.id));
    while (used.has(`m${index}`)) index++;
    return (b.id = `m${index}`);
  };
  const threadReplies = (b) => b.id ? bubbles().filter((x) => x.parent === b.id) : [];
  function noticePanel() {
    const n = model.notices[chosenNotice];
    const rootBubble = n?.messageId ? bubbles().find((b) => b.id === n.messageId) : null;
    const linked = Boolean(n?.messageId && n.text === undefined);
    const schedule = !n || linked ? null : /** @type {HTMLSelectElement} */ (el('select', { class: 'kvv-notice-schedule', 'aria-label': '공지 표시 시점' },
      el('option', { value: '', text: '처음부터' }),
      ...bubbles().filter((b) => b.text.trim()).map((b) => el('option', {
        value: String(model.rows.indexOf(b)), text: `${b.who}: ${b.text.slice(0, 45)}`,
      }))));
    if (schedule && n) {
      if (rootBubble) schedule.value = String(model.rows.indexOf(rootBubble));
      schedule.addEventListener('change', () => {
        const bubble = schedule.value === '' ? null : model.rows[Number(schedule.value)];
        if (bubble?.kind === 'b') n.messageId = ensureId(bubble);
        else delete n.messageId;
      });
    }
    return el('section', { class: 'kvv-notices', 'aria-label': '상단 공지' },
      n ? el('div', { class: 'kvv-notice-preview' },
        el('span', { class: 'kvv-notice-symbol', 'aria-hidden': 'true', text: '▸' }),
        linked ? el('span', { class: 'kvv-notice-text', text: rootBubble?.text || '연결한 말풍선이 없어요' }) :
          editable('span', n.text || '', '공지 내용', (v) => { n.text = v; }, '', 1000),
        btn('✕', () => { model.notices.splice(chosenNotice, 1); chosenNotice = Math.max(0, Math.min(chosenNotice, model.notices.length - 1)); draw(); }, 'kvv-chip', '공지 삭제')) : null,
      schedule ? el('label', { class: 'kvv-notice-timing' }, '공지 표시 시점 ', schedule) : null,
      el('div', { class: 'kvv-notice-actions' },
        ...model.notices.map((_, j) => btn(`${j + 1}`, () => { chosenNotice = j; draw(); }, `kvv-chip${chosenNotice === j ? ' is-on' : ''}`, `${j + 1}번 공지 보기`)),
        model.notices.length < 10 ? btn('+ 공지', () => {
          model.notices.push({ text: '' }); chosenNotice = model.notices.length - 1; draw();
          /** @type {HTMLElement | null} */ (root.querySelector('.kvv-notice-preview .kvv-ed'))?.focus();
        }, 'kvv-chip') : null));
  }
  function threadPicker(r, i) {
    if (openedThread !== String(i)) return null;
    const all = bubbles();
    const roots = all.filter((b) => b !== r && !b.parent && model.rows.indexOf(b) < i);
    const select = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': '답장할 원문' }, el('option', { value: '', text: '답장할 원문 선택' }),
      ...roots.map((b) => el('option', { value: String(model.rows.indexOf(b)), text: `${b.who}: ${b.text.slice(0, 40)}` }))));
    const currentRoot = r.parent ? roots.find((b) => b.id === r.parent) : null;
    if (currentRoot) select.value = String(model.rows.indexOf(currentRoot));
    select.addEventListener('change', () => {
      if (select.value === '') { delete r.parent; delete r.showInChat; }
      else { const target = model.rows[Number(select.value)]; if (target?.kind === 'b') { r.parent = ensureId(target); ensureId(r); } }
      draw();
    });
    const replies = threadReplies(r);
    return el('div', { class: 'kvv-thread-config' },
      !replies.length ? select : null,
      r.parent ? btn(r.showInChat ? '✓ 채팅방에도 표시' : '채팅방에도 표시', () => { r.showInChat = !r.showInChat; draw(); }, `kvv-chip${r.showInChat ? ' is-on' : ''}`) : null,
      ...replies.map((reply) => el('div', { class: 'kvv-thread-comment' },
        el('span', { class: 'kvv-thread-author', text: reply.who }),
        editable('span', reply.text, '묶음 답장 내용', (v) => { reply.text = v; }, '', 1000),
        btn('✕', () => { delete reply.parent; delete reply.showInChat; draw(); }, 'kvv-chip', '답장 묶기 해제'))),
      !r.parent ? btn('+ 이 말풍선에 답장', () => {
        model.rows.splice(i + 1, 0, { kind: 'b', who: r.who === '나' ? otherName() : '나', text: '', unread: '', speed: '', typing: false, together: false, extra: [], parent: ensureId(r) });
        const row = model.rows[i+1]; if (row.kind === 'b') ensureId(row);
        picked = i + 1; openedThread = String(i + 1); draw();
        /** @type {HTMLElement | null} */ (root.querySelector(`[data-k="${picked}"] .kvv-bubble`))?.focus();
      }, 'kvv-chip') : null);
  }

  function chat() {
    const list = el('div', { class: 'kvv-list', role: 'list', 'aria-label': '말풍선' });
    let prevWho = null;
    model.rows.forEach((r, i) => {
      const on = i === picked;
      let node;
      if (r.kind === 'raw') {
        node = el('div', { class: 'kvv-raw' }, el('span', { class: 'kvv-raw-tag', text: '원문' }), editable('span', r.text, '원문 줄', (v) => { r.text = v; }, '', 400));
        prevWho = null;
      } else if (r.kind === 'read') {
        node = el('button', { type: 'button', class: 'kvv-btn kvv-read-marker', 'aria-pressed': String(on), text: '여기까지 읽음', onclick: () => {
          picked = i; timeOpen = ''; openedThread = ''; draw();
          /** @type {HTMLElement | null} */ (root.querySelector(`[data-k="${i}"] .kvv-read-marker`))?.focus();
        } });
        prevWho = null;
      } else if (r.kind === 'date') {
        const label = editable('span', formatKakaoDate(r.label).text, '날짜·안내 (예: 2026년 12월 15일 화요일)', (v) => { r.label = v; }, 'kvv-date', 60);
        label.addEventListener('focus', () => { if (label.textContent !== r.label) label.textContent = r.label; });
        label.addEventListener('blur', () => { label.textContent = formatKakaoDate(r.label).text; });
        node = el('div', { class: 'kvv-date-row' }, label);
        prevWho = null;
      } else {
        const mine = r.who === '나';
        const badges = [r.typing ? '망설임' : '', r.typingDuration !== undefined ? `입력 중 ${r.typingDuration / 1000}초` : '', r.speed !== '' ? speedLabel(r.speed) : '', r.together ? '동시' : '', r.unread && (mine || READ_RECEIPT.test(r.unread)) ? r.unread.replace(/[()（）]/g, '') : ''].filter(Boolean);
        node = el('div', { class: `kvv-row${mine ? ' is-mine' : ''}` },
          !mine && prevWho !== r.who ? editable('span', r.who, '보낸 사람', (v) => { r.who = v; }, 'kvv-who', 20) : null,
          el('div', { class: 'kvv-bubble-line' },
            editable('p', r.text, '말풍선 내용', (v) => { r.text = v; }, `kvv-bubble${mine ? ' is-mine' : ''}`, 1000),
            (model.head.look.read !== false && (r.unread.includes('유지') || (mine && !r.unread.includes('숨김')))) ? el('span', { class: 'kvv-message-unread', 'aria-hidden': 'true', text: '1' }) : null,
            swapBtn(r)),
          threadReplies(r).length ? btn(`답장 ${threadReplies(r).length}개 ›`, () => { picked = i; openedThread = openedThread === String(i) ? '' : String(i); draw(); }, 'kvv-chip kvv-thread-count') : null,
          r.parent && !r.showInChat ? el('span', { class: 'kvv-thread-only', text: '답장 모아보기에서만 표시' }) : null,
          !on && badges.length ? el('div', { class: 'kvv-badges' }, ...badges.map((b) => el('span', { class: `kvv-badge${b.startsWith('입력 중') || b === '망설임' ? ' is-typing' : ''}`, text: b }))) : null);
        prevWho = r.who;
      }
      const item = el('div', { class: `kvv-item${on ? ' is-on' : ''}`, role: 'listitem', 'data-k': i }, node,
        on ? miniBar(r, i) : null,
        on && r.kind === 'b' ? threadPicker(r, i) : null);
      item.addEventListener('focusin', () => {
        if (picked === i || !document.activeElement?.classList.contains('kvv-ed')) return;
        const which = document.activeElement?.classList.contains('kvv-who') ? '.kvv-who' : '.kvv-ed:not(.kvv-who)';
        picked = i;
        openedThread = '';
        timeOpen = '';
        draw();
        /** @type {HTMLElement | null} */ (root.querySelector(`[data-k="${i}"] ${which}`))?.focus();
      });
      list.append(item);
    });
    return el('div', { class: 'kvv-area' }, list,
      el('div', { class: 'kvv-adds' },
        btn('+ 상대 말풍선', () => add({ kind: 'b', who: otherName(), text: '', unread: '', speed: '', typing: false, together: false, extra: [] }), 'kvv-add'),
        btn('+ 내 말풍선', () => add({ kind: 'b', who: '나', text: '', unread: '', speed: '', typing: false, together: false, extra: [] }), 'kvv-add is-mine'),
        btn('+ 날짜·안내', () => add({ kind: 'date', label: '' }), 'kvv-add is-date'),
        btn('+ 읽음 처리', () => add({ kind: 'read', marker: '[읽음 처리]' }), 'kvv-add is-date')));
  }
  /** ⇄ 모양 두 화살표 (색은 글자색을 따라가요) */
  function swapIcon() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'kvv-swap-ico');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4');
    svg.append(path);
    return svg;
  }
  /** 말풍선 옆 양옆 화살표: 상대 ↔ 나 (누를 때 칸이 다시 그려져도 눌림이 사라지지 않게 포커스는 옮기지 않아요) */
  function swapBtn(r) {
    const mine = r.who === '나';
    const b = el('button', { type: 'button', class: 'kvv-swap', 'aria-label': mine ? '상대가 보낸 말로 바꾸기 (왼쪽으로)' : '내가 보낸 말로 바꾸기 (오른쪽으로)', title: '상대 ↔ 나',
      onclick: () => { r.who = mine ? otherName() : '나'; draw(); } },
      swapIcon());
    b.addEventListener('pointerdown', (e) => e.preventDefault());
    return b;
  }
  function receiptPicker(r) {
    const mode = r.unread.includes('숨김') ? 'hide' : r.unread.includes('유지') ? 'hold' : READ_AFTER.test(r.unread) ? 'timed' : '';
    const select = el('select', { class: 'kvv-chip kvv-receipt-select', 'aria-label': '이 말풍선의 숫자 1' },
      ...[['', '1 자동'], ['hide', '1 숨기기'], ['hold', '1 유지'], ...(r.who === '나' ? [['timed', '몇 초 뒤 1 숨기기']] : [])]
        .map(([value, text]) => el('option', { value, selected: value === mode, text })));
    select.addEventListener('change', () => {
      r.unread = select.value === 'hide' ? '(1 숨김)' : select.value === 'hold' ? '(1 유지)' : select.value === 'timed' ? '(3초 뒤 읽음)' : '';
      draw();
    });
    if (mode !== 'timed' || r.who !== '나') return select;
    const seconds = el('input', { type: 'number', min: 0, max: 600, step: .1, class: 'kvv-chip kvv-receipt-seconds', value: r.unread.match(/[\d.]+/)?.[0] ?? '3', 'aria-label': '몇 초 뒤 1 숨기기' });
    seconds.addEventListener('input', () => {
      if (seconds.value !== '' && Number.isFinite(seconds.valueAsNumber)) r.unread = `(${secs(Math.min(600, Math.max(0, seconds.valueAsNumber)))}초 뒤 읽음)`;
    });
    return el('span', { class: 'kvv-receipt-controls' }, select, seconds, '초');
  }
  function miniBar(r, i) {
    const move = (d) => { const j = i + d; openedThread = ''; if (j < 0 || j >= model.rows.length) return; [model.rows[i], model.rows[j]] = [model.rows[j], model.rows[i]]; picked = j; draw(); };
    const chipBtn = (text, onclick, on = false, label = '') => btn(text, onclick, `kvv-chip${on ? ' is-on' : ''}`, label);
    const bar = el('div', { class: 'kvv-mini', role: 'group', 'aria-label': '이 말풍선 설정' },
      r.kind === 'b' ? el('button', { type: 'button', class: `kvv-btn kvv-chip kvv-clock-btn${r.speed !== '' || timeOpen === 'wait' ? ' is-on' : ''}`, 'aria-expanded': String(timeOpen === 'wait'), 'aria-label': '메시지 전 대기 (보통·빠르게·느리게·직접 조정)', onclick: () => { timeOpen = timeOpen === 'wait' ? '' : 'wait'; draw(); } },
        el('span', { class: 'kvv-clock', 'aria-hidden': 'true' }), `메시지 전 대기 · ${speedLabel(r.speed)}`) : null,
      r.kind === 'b' ? chipBtn('망설임', () => { r.typing = !r.typing; draw(); }, r.typing, '입력 중 표시를 끊었다가 한 번 더 보여주기') : null,
      r.kind === 'b' ? receiptPicker(r) : null,
      r.kind === 'b' ? el('button', { type: 'button', class: `kvv-btn kvv-chip${r.typingDuration !== undefined || timeOpen === 'typing' ? ' is-on' : ''}`, 'aria-expanded': String(timeOpen === 'typing'), text: r.typingDuration === undefined ? '입력 중 표시 시간' : `입력 중 ${r.typingDuration / 1000}초`, onclick: () => { timeOpen = timeOpen === 'typing' ? '' : 'typing'; draw(); } }) : null,
      chipBtn('위', () => move(-1), false, '한 줄 위로'),
      chipBtn('아래', () => move(1), false, '한 줄 아래로'),
      r.kind === 'b' ? chipBtn('공지로 올리기', () => {
        if (model.notices.length >= 10) return;
        const id = ensureId(r);
        const old = model.notices.findIndex((n) => n.messageId === id && n.text === undefined);
        if (old >= 0) chosenNotice = old;
        else { model.notices.push({ messageId: id }); chosenNotice = model.notices.length - 1; }
        draw();
      }, model.notices.some((n) => r.kind === 'b' && r.id && n.messageId === r.id && n.text === undefined)) : null,
      r.kind === 'b' ? chipBtn('답장 묶기', () => { openedThread = openedThread === String(i) ? '' : String(i); draw(); }, openedThread === String(i)) : null,
      chipBtn('복제', () => { const copy = structuredClone(r); if (copy.kind === 'b') { delete copy.id; delete copy.parent; delete copy.showInChat; } model.rows.splice(i + 1, 0, copy); openedThread = ''; picked = i + 1; draw(); }),
      btn('✕', () => { model.rows.splice(i, 1);
        if (r.kind === 'b' && r.id) {
          model.notices = model.notices.filter((n) => n.messageId !== r.id);
          chosenNotice = Math.min(chosenNotice, Math.max(0, model.notices.length - 1));
          for (const reply of threadReplies(r)) { delete reply.parent; delete reply.showInChat; }
        }
        openedThread = ''; picked = -1; draw(); }, 'kvv-chip kvv-del', '삭제'));
    if (r.kind !== 'b' || !timeOpen) return bar;
    if (timeOpen === 'typing') {
      const cap = (ms) => Math.min(8000, Math.max(100, ms));
      const setDuration = (ms) => { r.typingDuration = cap(ms); draw(); };
      const ms = r.typingDuration ?? 1200;
      const durationInput = el('input', { type: 'number', class: 'kvv-chip kvv-typing-seconds', 'aria-label': '입력 중 표시 시간(초)', min: .1, max: 8, step: .1, value: ms / 1000 });
      durationInput.addEventListener('input', () => {
        const v = /** @type {HTMLInputElement} */ (durationInput).valueAsNumber;
        if (Number.isFinite(v)) r.typingDuration = cap(Math.round(v * 1000));
      });
      return el('div', { class: 'kvv-mini-wrap' }, bar,
        el('div', { class: 'kvv-time', role: 'group', 'aria-label': '입력 중 표시 시간' },
          el('span', { class: 'kvv-step-val kvv-typing-help', text: '입력 중 표시 한 번의 길이예요. 망설임을 켜면 같은 길이로 두 번 보여요.' }),
          btn('자동', () => { delete r.typingDuration; draw(); }, `kvv-chip${r.typingDuration === undefined ? ' is-on' : ''}`),
          btn('−', () => setDuration((r.typingDuration ?? ms) - 100), 'kvv-chip', '표시 시간 0.1초 줄이기'),
          el('label', { class: 'kvv-receipt-controls' }, durationInput, '초'),
          btn('+', () => setDuration((r.typingDuration ?? ms) + 100), 'kvv-chip', '표시 시간 0.1초 늘리기')));
    }
    const set = (sp) => { r.speed = sp; draw(); };
    const custom = typeof r.speed === 'number';
    const step = (d) => set(Math.min(60, Math.max(0.5, Math.round(((custom ? Number(r.speed) : 1.5) + d) * 10) / 10)));
    const time = el('div', { class: 'kvv-time', role: 'group', 'aria-label': '이 말풍선이 오는 때' },
      ...[['', '보통'], ['fast', '빠르게'], ['slow', '느리게']].map(([id, word]) =>
        el('button', { type: 'button', class: `kvv-btn kvv-chip${r.speed === id ? ' is-on' : ''}`, 'aria-pressed': String(r.speed === id), text: word, onclick: () => set(id) })),
      el('button', { type: 'button', class: `kvv-btn kvv-chip${custom ? ' is-on' : ''}`, 'aria-pressed': String(custom), text: '직접 조정', onclick: () => { if (!custom) set(1.5); } }),
      custom ? el('span', { class: 'kvv-step' },
        btn('−', () => step(-0.5), 'kvv-chip', '0.5초 줄이기'),
        el('span', { class: 'kvv-step-val', text: `앞 말 ${secs(Number(r.speed))}초 뒤` }),
        btn('+', () => step(0.5), 'kvv-chip', '0.5초 늘리기')) : null);
    return el('div', { class: 'kvv-mini-wrap' }, bar, time);
  }
  function add(row) {
    model.rows.push(row);
    picked = model.rows.length - 1;
    draw();
    /** @type {HTMLElement | null} */ (root.querySelector(`[data-k="${picked}"] :is(.kvv-ed:not(.kvv-who),.kvv-read-marker)`))?.focus();
  }

  function toggleCode() {
    if (codeOpen) {
      const next = readKakaoSource(code.value);
      if (!next) { codeNote.hidden = false; codeNote.textContent = '@이름: 말 줄이 하나는 있어야 화면으로 볼 수 있어요.'; return; }
      model = next; paint.reset(); picked = -1; codeOpen = false;
    } else {
      code.value = writeKakaoSource(model);
      codeOpen = true; styleOpen = false;
    }
    codeNote.hidden = true;
    draw();
  }
  function draw() {
    const { theme, bg } = model.head.look;
    root.className = `kvv b-messenger${theme ? ` mt-${theme}` : ''}${bg ? ` mb-${bg}` : ''}`;
    root.replaceChildren(...[head(), stylePop(), ...(codeOpen ? [code, codeNote] : [paint.panel(), paint.card(room(), noticePanel(), chat())])].filter(Boolean));
  }
  draw();
  return { node: root, value: () => (codeOpen ? code.value : writeKakaoSource(model)) };
}
