// @ts-check
/**
 * [익명게시판] 블록 '보며 고치기'
 *
 * 원고 글이 언제나 원본이에요. 게시판 블록 글을 읽어 게시글 모양으로 보여 주고,
 * 고친 내용을 같은 문법의 글로 돌려줘요. 줄 순서는 그대로 두고, 고친 줄만 바뀌어요.
 *
 *   readBoardSource(raw)   게시판 블록 글 → 편집용 모델 (게시판 머리줄이 아니면 null)
 *   writeBoardSource(m)    편집용 모델 → 게시판 블록 글
 *   boardVisualFields(raw) 보며 고치기 화면 { node, value() }
 *
 * 댓글은 '처음 보이는 댓글'과 '[새로고침] 뒤에 올라오는 댓글'로 나눠 탭으로 보여 줘요.
 * 모르는 줄은 건드리지 않고 '원문' 줄로 그대로 둬요.
 */
import { paintTools } from './paint-panel.js?v=ppr1';
import { takePaint, paintLine } from '../../engine/block-paint.js?v=ppr1';
import { el } from '../../reader/dom.js';
import { readBoardCommentMeta } from '../parser.js?v=stg19';

const HEAD = /^(\s*)\[(익명게시판|학교게시판|커뮤게시판|팬게시판)(?:\s*[:：]\s*([^\]]*))?\]\s*$/;
const POST_KEYS = ['제목', '본문', '작성자', '말머리', '모양', '공감', '조회'];
const LOOKS = [['', '기본'], ['더쿠', '목록형'], ['인스티즈', '익인형'], ['에타', '앱형'], ['블라인드', '직장인형']];
const LOOK_WORDS = ['더쿠', '인스티즈', '인티', '에브리타임', '에타', '블라인드', '직장인', '익명게시판', '기본'];
const REFRESH = /^\[새로고침(?:\s*:\s*자동\s*(\d+(?:\.\d+)?)\s*초?)?\]$/;
const clean = (s, max) => String(s ?? '').replace(/[\r\n]+/g, ' ').slice(0, max);
const secText = (n) => String(Math.round(n * 10) / 10);
const metaKey = (x) => JSON.stringify([x.date, x.likes, x.delay, x.gray]);
/** 댓글 설정 → 줄 앞 글 (고치지 않았으면 원래 글 그대로) */
function metaText(meta) {
  if (!meta) return '';
  if (meta.raw && metaKey(meta) === meta.orig) return meta.raw;
  const date = clean(meta.date, 12).replace(/[[\]·•]/g, '').trim();
  const parts = [
    readBoardCommentMeta(date) ? date : '',
    meta.likes !== null && Number.isFinite(meta.likes) ? `좋아요 ${Math.min(9999999, Math.max(0, Math.round(meta.likes)))}` : '',
    meta.delay !== null ? `${secText(Math.min(60, Math.max(0.1, meta.delay)))}초 뒤` : '',
    meta.gray ? '회색' : '',
  ].filter(Boolean);
  return parts.length ? `[${parts.join(' · ')}]` : '';
}

/**
 * @typedef {{ kind: 'post', key: string, value: string } | { kind: 'raw', text: string }} PostRow
 * @typedef {{ date: string, likes: number|null, delay: number|null, gray: boolean, raw: string, orig: string }} CommentMeta 줄 앞 [01.19 · 좋아요 122 · 2초 뒤 · 회색] (delay는 초)
 * @typedef {{ kind: 'c', reply: boolean, pre: string, name: string, tag: string, text: string, meta?: CommentMeta | null } | { kind: 'raw', text: string }} CommentRow
 * @typedef {{ marker: 'refresh' | 'raw', raw: string, auto: number|null, rows: CommentRow[] }} Page
 * @typedef {{ nl: string, paint: Record<string, any>, indent: string, head: { indent: string, word: string, name: string, rest: string[] },
 *   compose: boolean, post: PostRow[], pages: Page[] }} BoardModel
 */

/** @param {string} raw @returns {BoardModel | null} */
export function readBoardSource(raw) {
  const nl = raw.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  const { paint, lines } = takePaint('board', raw.split(/\r\n|\n|\r/));
  const h = lines[0]?.match(HEAD);
  if (!h) return null;
  const [name = '', ...rest] = (h[3] ?? '').split('|').map((x) => x.trim());
  /** @type {BoardModel} */
  const m = { nl, paint, indent: '  ', head: { indent: h[1], word: h[2], name, rest }, compose: false, post: [], pages: [{ marker: 'raw', raw: '', auto: null, rows: [] }] };
  let indentSeen = false;
  let inComments = false;
  for (const line of lines.slice(1)) {
    const t = line.trim();
    if (!t) continue;
    if (!indentSeen) { m.indent = line.match(/^\s*/)?.[0] || '  '; indentSeen = true; }
    const page = m.pages[m.pages.length - 1];
    if (t === '[댓글 쓰기]' && !m.compose) { m.compose = true; continue; }
    const refresh = t.match(REFRESH);
    if (refresh || /^\[댓글 등록 후/.test(t)) {
      inComments = true;
      m.pages.push(refresh ? { marker: 'refresh', raw: t, auto: refresh[1] ? Number(refresh[1]) : null, rows: [] } : { marker: 'raw', raw: t, auto: null, rows: [] });
      continue;
    }
    // > 다음 줄: 바로 위 댓글에 줄을 바꿔 이어 붙어요
    const more = t.match(/^>\s?(.*)$/);
    const lastRow = page.rows[page.rows.length - 1];
    if (more && lastRow?.kind === 'c') { lastRow.text += `\n${more[1].trim()}`; continue; }
    const lead = t.match(/^\[([^\]]+)\]\s*(\S.*)$/);
    const found = lead ? readBoardCommentMeta(lead[1]) : null;
    const rest = found ? lead[2] : t;
    const kv = rest.match(/^([^:：]{1,45})[:：]\s?(.*)$/);
    if (!kv || (found && POST_KEYS.includes(kv[1].trim()))) { (inComments ? page.rows : m.post).push({ kind: 'raw', text: t }); continue; }
    const key = kv[1].trim();
    if (POST_KEYS.includes(key)) {
      if (inComments) page.rows.push({ kind: 'raw', text: t });
      else m.post.push({ kind: 'post', key, value: kv[2].trim() });
      continue;
    }
    inComments = true;
    // ㄴ[부모] 이름 #아이디: 댓글 → 이름만 고치고 나머지 표시는 그대로
    const reply = /^ㄴ\s*/.test(key);
    const body = key.replace(/^ㄴ\s*/, '');
    const parent = reply ? body.match(/^\[[^\]]{1,24}\]\s*/)?.[0] ?? '' : '';
    const tagged = body.slice(parent.length).match(/^(.*?)((?:\s+#[a-z0-9_-]{1,24})?)$/i);
    /** @type {CommentMeta | null} */
    const meta = found ? { date: found.date ?? '', likes: found.likes ?? null, delay: found.delay !== undefined ? found.delay / 1000 : null, gray: found.gray === true, raw: `[${lead[1]}]`, orig: '' } : null;
    if (meta) meta.orig = metaKey(meta);
    page.rows.push({ kind: 'c', reply, pre: parent, name: tagged?.[1] ?? body, tag: tagged?.[2] ?? '', text: kv[2].trim(), meta });
  }
  return m;
}

/** @param {BoardModel} m */
export function writeBoardSource(m) {
  const name = clean(m.head.name, 60).replace(/[|\]]/g, '').trim();
  const arg = [name, ...m.head.rest].filter((x, i) => i === 0 || x).join(' | ');
  const out = [`${m.head.indent}[${m.head.word}${arg.trim() ? `: ${arg}` : ''}]`];
  const add = (s) => out.push(m.indent + s);
  if (paintLine(m.paint)) add(paintLine(m.paint));
  for (const r of m.post) {
    if (r.kind === 'raw') add(r.text);
    else if (clean(r.value, 1000).trim()) add(`${r.key}: ${clean(r.value, 1000).trim()}`);
  }
  if (m.compose) add('[댓글 쓰기]');
  m.pages.forEach((p, i) => {
    if (/** @type {any} */ (p).virtual && !p.rows.some((r) => r.kind === 'raw' || clean(r.text, 1000).trim())) return;
    if (i > 0) add(p.marker === 'refresh' ? (p.auto !== null ? `[새로고침: 자동 ${secText(p.auto)}초]` : '[새로고침]') : p.raw);
    for (const r of p.rows) {
      if (r.kind === 'raw') { add(r.text); continue; }
      const lines = String(r.text ?? '').slice(0, 1000).split(/\r\n|\n|\r/).map((x) => x.trim());
      while (lines.length && !lines[lines.length - 1]) lines.pop();
      while (lines.length && !lines[0]) lines.shift();
      if (!lines.length) continue; // 비어 있는 새 댓글은 글에 넣지 않아요
      const who = clean(r.name, 40).replace(/[:：[\]#]/g, '').trim() || '익명';
      const meta = metaText(r.meta);
      add(`${meta ? `${meta} ` : ''}${r.reply ? 'ㄴ' : ''}${r.pre}${who}${r.tag}: ${lines[0]}`);
      for (const more of lines.slice(1)) add(`> ${more}`.trimEnd());
    }
  });
  return out.join(m.nl);
}

/** 글자 자체를 고치는 칸 (흰 입력칸 없이, 점선만) */
function editable(tag, value, label, onText, cls = '', max = 200, multiline = false) {
  const node = el(tag, { class: `bvv-ed ${cls}`.trim(), role: 'textbox', 'aria-label': label, 'data-ph': label, spellcheck: 'false' });
  if (multiline) node.setAttribute('aria-multiline', 'true');
  node.setAttribute('contenteditable', 'plaintext-only');
  if (node.contentEditable !== 'plaintext-only') node.setAttribute('contenteditable', 'true');
  node.textContent = value;
  node.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !multiline) { e.preventDefault(); node.blur(); } });
  node.addEventListener('input', () => {
    let text = node.innerText ?? node.textContent ?? '';
    if (!multiline) text = text.replace(/[\r\n]+/g, ' ');
    onText(text.slice(0, max));
  });
  node.addEventListener('blur', () => { if (!node.textContent?.trim()) node.textContent = ''; });
  return node;
}

/** 줄 아이콘 (시계·하트·말풍선): 글자색을 따라가요 */
const ICONS = {
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7.5V12l3 1.8'],
  heart: ['M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z'],
  bubble: ['M4 5h16v11H9l-5 4z'],
};
function lineIcon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'scr-icon bvv-ico');
  for (const d of ICONS[name]) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

/**
 * 보며 고치기 화면
 * @param {string} raw
 * @returns {{ node: HTMLElement, value: () => string | null } | null}
 */
export function boardVisualFields(raw) {
  const first = readBoardSource(raw);
  if (!first) return null;
  /** @type {BoardModel} */
  let model = first;
  let tab = 0;
  let picked = -1;
  let codeOpen = false;
  let styleOpen = false;
  /** 댓글 미니 바의 ⏱(올라오는 때) 고르기가 열렸는지 */
  let timeOpen = false;
  const root = el('div', { class: 'bvv' });
  const code = el('textarea', { class: 'bvv-code', rows: 10, spellcheck: false, 'aria-label': '게시판 블록 원문' });
  const codeNote = el('p', { class: 'form-error', role: 'alert', hidden: true });
  const btn = (text, onclick, cls = '', label = '') => el('button', { type: 'button', class: `bvv-btn ${cls}`.trim(), text, onclick, ...(label ? { 'aria-label': label } : {}) });

  const getPost = (key) => model.post.filter((r) => r.kind === 'post' && r.key === key).map((r) => /** @type {any} */ (r).value);
  /** 한 칸짜리 글(제목·작성자·조회·공감): 있던 줄을 고치고, 없으면 끝에 새 줄 */
  const setPost = (key, value) => {
    const row = /** @type {any} */ (model.post.find((r) => r.kind === 'post' && r.key === key));
    if (row) row.value = value;
    else model.post.push({ kind: 'post', key, value });
  };
  /** 본문: 여러 줄 → 본문: 줄 여러 개 (첫 본문 줄 자리에) */
  const setBody = (text) => {
    const lines = text.split(/\r\n|\n|\r/).map((x) => x.trim()).filter(Boolean);
    const at = model.post.findIndex((r) => r.kind === 'post' && r.key === '본문');
    const rest = model.post.filter((r) => !(r.kind === 'post' && r.key === '본문'));
    const insertAt = at < 0 ? rest.length : model.post.slice(0, at).filter((r) => !(r.kind === 'post' && r.key === '본문')).length;
    rest.splice(insertAt, 0, ...lines.map((value) => ({ kind: /** @type {const} */ ('post'), key: '본문', value })));
    model.post = rest;
  };
  const lookNow = () => {
    const inHead = model.head.rest.map((p) => p.replace(/^모양\s*[:：]\s*/, '')).find((p) => LOOK_WORDS.includes(p));
    return getPost('모양')[0] ?? inHead ?? '';
  };
  const setLook = (word) => {
    model.head.rest = model.head.rest.filter((p) => !LOOK_WORDS.includes(p.replace(/^모양\s*[:：]\s*/, '')));
    model.post = model.post.filter((r) => !(r.kind === 'post' && r.key === '모양'));
    if (word) model.head.rest.push(word);
  };

  const paint = paintTools('board', { get: () => model.paint, set: (v) => { model.paint = v; }, redraw: () => draw() });
  function head() {
    return el('div', { class: 'bvv-head' },
      el('span', { class: 'bvv-head-title' }, el('span', { class: 'bvv-head-icon', 'aria-hidden': 'true' }), model.head.word === '학교게시판' ? '학교게시판 블록' : '익명게시판 블록'),
      codeOpen ? null : btn('스타일', () => { styleOpen = !styleOpen; draw(); }, `bvv-head-btn${styleOpen ? ' is-on' : ''}`, '게시판 모양·독자 댓글 설정'),
      codeOpen ? null : paint.button('bvv-btn bvv-head-btn'),
      btn('{ }', toggleCode, `bvv-head-btn bvv-mono${codeOpen ? ' is-on' : ''}`, codeOpen ? '보며 고치기로 돌아가기' : '코드로 보기'));
  }
  function stylePop() {
    if (!styleOpen || codeOpen) return null;
    const pill = (text, on, onclick) => el('button', { type: 'button', class: `bvv-pill${on ? ' is-on' : ''}`, 'aria-pressed': String(on), text, onclick });
    const look = lookNow();
    const norm = { 인티: '인스티즈', 에브리타임: '에타', 익명게시판: '', 기본: '' }[look] ?? look;
    return el('div', { class: 'bvv-pop', role: 'group', 'aria-label': '게시판 스타일' },
      model.head.word === '익명게시판' ? el('div', { class: 'bvv-pop-row' }, el('span', { text: '모양' }),
        el('span', { class: 'bvv-pop-pills' }, ...LOOKS.map(([word, label]) => pill(label, norm === word, () => { setLook(word); draw(); })))) : null,
      el('div', { class: 'bvv-pop-row' }, el('span', { text: '독자 댓글 쓰기' }),
        el('span', { class: 'bvv-pop-pills' }, pill('켜기', model.compose, () => { model.compose = true; draw(); }), pill('끄기', !model.compose, () => { model.compose = false; draw(); }))));
  }

  function post() {
    const meta = (key, label) => el('span', { class: 'bvv-meta-item' }, el('span', { text: label }),
      editable('span', getPost(key)[0] ?? '', label === '' ? key : `${label} 수`, (v) => { setPost(key, v); }, 'bvv-num', 12));
    const rawPost = model.post.filter((r) => r.kind === 'raw');
    return [
      el('div', { class: 'bvv-post' },
        editable('span', model.head.name, '게시판 이름', (v) => { model.head.name = v; }, 'bvv-board-name', 60),
        editable('h4', getPost('제목')[0] ?? '', '글 제목', (v) => { setPost('제목', v); }, 'bvv-title', 200),
        el('div', { class: 'bvv-meta' },
          editable('span', getPost('작성자')[0] ?? '', '작성자', (v) => { setPost('작성자', v); }, 'bvv-author', 40),
          el('span', { class: 'bvv-dot', 'aria-hidden': 'true', text: '·' }), meta('조회', '조회'),
          el('span', { class: 'bvv-dot', 'aria-hidden': 'true', text: '·' }), meta('공감', '공감')),
        editable('p', getPost('본문').join('\n'), '본문 (줄을 바꿔 여러 줄)', (v) => { setBody(v); }, 'bvv-body', 4000, true),
        ...rawPost.map((r) => el('p', { class: 'bvv-raw' }, el('span', { class: 'bvv-raw-tag', text: '원문' }),
          editable('span', /** @type {any} */ (r).text, '원문 줄', (v) => { /** @type {any} */ (r).text = v; }, '', 400)))),
    ];
  }

  function tabs() {
    const count = (p) => p.rows.filter((r) => r.kind === 'c').length;
    const label = (p, i) => i === 0 ? `초기 댓글 (${count(p)})` : p.marker === 'refresh' ? `${model.pages.length > 2 ? `새로고침 ${i}` : '새로고침 후'} (${count(p)})` : `원문 구간 (${count(p)})`;
    const tabBtn = (text, i) => el('button', { type: 'button', role: 'tab', class: `bvv-tab${i === tab ? ' is-on' : ''}${i > 0 ? ' is-later' : ''}`, 'aria-selected': String(i === tab), onclick: () => {
      // 새로고침 구간이 없으면 탭을 누를 때 빈 구간을 만들어요 (댓글을 안 넣으면 글에 남기지 않음)
      if (i >= model.pages.length) model.pages.push({ marker: 'refresh', raw: '[새로고침]', auto: null, rows: [], virtual: true });
      tab = i; picked = -1; draw();
    } }, i > 0 ? el('span', { class: 'bvv-refresh-icon', 'aria-hidden': 'true' }) : null, text);
    return el('div', { class: `bvv-tabs${model.pages.length > 2 ? ' is-many' : ''}`, role: 'tablist', 'aria-label': '댓글 구간' },
      ...model.pages.map((p, i) => tabBtn(label(p, i), i)),
      model.pages.length === 1 ? tabBtn('새로고침 후 (0)', 1) : null);
  }
  function pageBar(p) {
    if (tab === 0 || p.marker !== 'refresh') return null;
    const set = (v) => { p.auto = v; draw(); };
    return el('div', { class: 'bvv-pagebar' },
      el('span', { class: 'bvv-dim', text: '올라오는 때' }),
      btn('독자가 누르면', () => set(null), `bvv-pill${p.auto === null ? ' is-on' : ''}`),
      btn(p.auto === null ? '자동' : `자동 ${secText(p.auto)}초`, () => set(p.auto ?? 5), `bvv-pill${p.auto !== null ? ' is-on' : ''}`),
      p.auto !== null ? el('span', { class: 'bvv-step' },
        btn('−', () => set(Math.max(0.5, Math.round((p.auto - 0.5) * 10) / 10)), 'bvv-tiny', '자동 시간 줄이기'),
        btn('+', () => set(Math.min(60, Math.round((p.auto + 0.5) * 10) / 10)), 'bvv-tiny', '자동 시간 늘리기')) : null,
      tab === model.pages.length - 1 ? btn('+ 다음 새로고침', () => { model.pages.push({ marker: 'refresh', raw: '[새로고침]', auto: null, rows: [], virtual: true }); tab = model.pages.length - 1; picked = -1; draw(); }, 'bvv-text-btn bvv-green', '새로고침 구간 하나 더') : null,
      btn('구간 삭제', () => {
        const [gone] = model.pages.splice(tab, 1);
        model.pages[tab - 1].rows.push(...gone.rows);
        tab -= 1; picked = -1; draw();
      }, 'bvv-text-btn bvv-danger', '이 새로고침 구간 삭제 (댓글은 앞 구간으로)'));
  }

  function nextName() {
    let n = 0;
    for (const p of model.pages) for (const r of p.rows) if (r.kind === 'c') n = Math.max(n, Number(r.name.split(/\s*[·•]\s*/).pop()?.match(/^익명(\d+)$/)?.[1] ?? 0));
    return `익명${n + 1}`;
  }
  const isBlind = () => ['블라인드', '직장인'].includes(lookNow());
  const metaOf = (r) => (r.meta ??= { date: '', likes: null, delay: null, gray: false, raw: '', orig: '' });

  /** 직장인형 댓글: 소속 · 닉네임 / 본문 / 날짜 · 좋아요 · 대댓글 ··· (전부 바로 고쳐요) */
  function blindLine(r, i, p, delayBadge) {
    const parts = r.name.split(/\s*[·•]\s*/);
    let company = parts.length > 1 ? parts[0] : '';
    let nick = parts.length > 1 ? parts.slice(1).join(' · ') : r.name;
    const setName = () => { r.name = company.trim() && nick.trim() ? `${company.trim()} · ${nick.trim()}` : company.trim() || nick.trim(); };
    let replies = 0;
    if (!r.reply) for (let j = i + 1; j < p.rows.length && p.rows[j].kind === 'c' && p.rows[j].reply; j++) replies++;
    return [
      el('div', { class: 'blind-meta' },
        editable('span', company, '소속', (v) => { company = v; setName(); }, `blind-company${r.meta?.gray ? ' is-gray' : ''}`, 20),
        el('span', { class: 'blind-dot', 'aria-hidden': 'true', text: '·' }),
        editable('span', nick, '닉네임 (예: u*****)', (v) => { nick = v; setName(); }, 'blind-nick', 20)),
      editable('p', r.text, '댓글 내용 (줄을 바꿔 여러 줄)', (v) => { r.text = v; }, 'blind-body bvv-c-text', 1000, true),
      el('div', { class: 'blind-actions' },
        el('span', { class: 'blind-actions-left' },
          el('span', { class: 'blind-action-item' }, lineIcon('clock'), editable('span', r.meta?.date ?? '', '날짜 (예: 01.19)', (v) => { metaOf(r).date = v; }, 'bvv-blind-num', 12)),
          el('span', { class: 'blind-action-item' }, lineIcon('heart'), editable('span', r.meta?.likes != null ? String(r.meta.likes) : '', '좋아요', (v) => {
            const n = v.replace(/[^0-9]/g, '');
            metaOf(r).likes = n ? Number(n) : null;
          }, 'bvv-blind-num', 7)),
          r.reply ? null : el('span', { class: 'blind-action-item' }, lineIcon('bubble'), replies ? String(replies) : '대댓글'),
          delayBadge),
        el('span', { class: 'blind-more', 'aria-hidden': 'true', text: '···' })),
    ];
  }
  /** 댓글을 눌렀을 때만 뜨는 미니 바 */
  function miniBar(r, i, p, blind) {
    const focusAt = (k) => /** @type {HTMLElement | null} */ (root.querySelector(`[data-c="${k}"] .bvv-c-text`))?.focus();
    const isC = r.kind === 'c';
    const delay = isC ? r.meta?.delay ?? null : null;
    return el('div', { class: 'bvv-mini', role: 'group', 'aria-label': '이 댓글 설정' },
      isC ? el('button', { type: 'button', class: `bvv-btn bvv-text-btn bvv-clock-btn${delay !== null || timeOpen ? ' is-on' : ''}`, 'aria-expanded': String(timeOpen), 'aria-label': '이 댓글이 올라오는 때 (바로 · 직접 조정)', onclick: () => { timeOpen = !timeOpen; draw(); } },
        lineIcon('clock'), delay === null ? '바로' : `${secText(delay)}초 뒤`) : null,
      isC ? btn('ㄴ 대댓글', () => {
        let at = i + 1;
        if (!r.reply) while (at < p.rows.length && p.rows[at].kind === 'c' && /** @type {any} */ (p.rows[at]).reply) at++;
        p.rows.splice(at, 0, { kind: 'c', reply: true, pre: '', name: nextName(), tag: '', text: '', meta: null });
        picked = at; timeOpen = false; draw(); focusAt(at);
      }, 'bvv-text-btn bvv-strong') : null,
      isC && blind ? btn(`소속 색 ${r.meta?.gray ? '회색' : '청록'}`, () => { metaOf(r).gray = !r.meta?.gray; draw(); }, `bvv-text-btn bvv-company-btn${r.meta?.gray ? ' is-gray' : ''}`, '소속 글자색 청록 ↔ 회색') : null,
      btn('위', () => { if (i > 0) { [p.rows[i - 1], p.rows[i]] = [p.rows[i], p.rows[i - 1]]; picked = i - 1; draw(); } }, 'bvv-text-btn', '한 줄 위로'),
      btn('아래', () => { if (i < p.rows.length - 1) { [p.rows[i + 1], p.rows[i]] = [p.rows[i], p.rows[i + 1]]; picked = i + 1; draw(); } }, 'bvv-text-btn', '한 줄 아래로'),
      btn('복제', () => { p.rows.splice(i + 1, 0, structuredClone(r)); picked = i + 1; draw(); }, 'bvv-text-btn'),
      btn('✕', () => { p.rows.splice(i, 1); picked = -1; timeOpen = false; draw(); }, 'bvv-text-btn bvv-danger', '이 댓글 삭제'));
  }
  /** ⏱: 바로 / 앞 댓글에서 N초 뒤 */
  function timeBar(r) {
    const delay = r.meta?.delay ?? null;
    const set = (v) => { metaOf(r).delay = v; draw(); };
    const step = (d) => set(Math.min(60, Math.max(0.5, Math.round(((delay ?? 1.5) + d) * 10) / 10)));
    return el('div', { class: 'bvv-time', role: 'group', 'aria-label': '이 댓글이 올라오는 때' },
      btn('바로', () => set(null), `bvv-pill${delay === null ? ' is-on' : ''}`),
      btn('직접 조정', () => { if (delay === null) set(1.5); }, `bvv-pill${delay !== null ? ' is-on' : ''}`),
      delay !== null ? el('span', { class: 'bvv-step' },
        btn('−', () => step(-0.5), 'bvv-tiny', '0.5초 줄이기'),
        el('span', { class: 'bvv-time-val', text: `앞 댓글 ${secText(delay)}초 뒤` }),
        btn('+', () => step(0.5), 'bvv-tiny', '0.5초 늘리기')) : null);
  }
  function comments() {
    const p = model.pages[tab];
    const list = el('ul', { class: `bvv-comments${isBlind() ? ' blind-list' : ''}`, 'aria-label': '댓글' });
    const focusAt = (i, sel = '.bvv-c-text') => /** @type {HTMLElement | null} */ (root.querySelector(`[data-c="${i}"] ${sel}`))?.focus();
    const blind = isBlind();
    p.rows.forEach((r, i) => {
      const on = i === picked;
      const delayBadge = r.kind === 'c' && r.meta?.delay != null ? el('span', { class: 'bvv-delay-badge', text: `${secText(r.meta.delay)}초 뒤` }) : null;
      const line = r.kind === 'raw'
        ? el('div', { class: 'bvv-raw' }, el('span', { class: 'bvv-raw-tag', text: '원문' }), editable('span', r.text, '원문 줄', (v) => { r.text = v; }, 'bvv-c-text', 400))
        : blind ? blindLine(r, i, p, delayBadge)
        : [el('div', { class: 'bvv-c-head' },
          r.reply ? el('span', { class: 'bvv-reply-mark', 'aria-hidden': 'true', text: 'ㄴ' }) : null,
          editable('span', r.name, '댓글 쓴 사람', (v) => { r.name = v; }, `bvv-c-name${/^(글쓴이|작성자)$/.test(r.name) ? ' is-op' : ''}${r.name === '나' ? ' is-me' : ''}`, 40),
          /^(글쓴이|작성자)$/.test(r.name) ? el('span', { class: 'bvv-op-tag', text: '작성자' }) : null,
          delayBadge),
        editable('p', r.text, '댓글 내용 (줄을 바꿔 여러 줄)', (v) => { r.text = v; }, 'bvv-c-text', 1000, true)];
      const item = el('li', { class: `bvv-c${blind && r.kind === 'c' ? (r.reply ? ' blind-reply' : ' blind-comment') : ''}${r.kind === 'c' && r.reply ? ' is-reply' : ''}${on ? ' is-on' : ''}`, 'data-c': i }, line,
        on ? miniBar(r, i, p, blind) : null,
        on && timeOpen && r.kind === 'c' ? timeBar(r) : null);
      item.addEventListener('focusin', (e) => {
        if (picked === i) return;
        const k = [...item.querySelectorAll('.bvv-ed')].indexOf(/** @type {Element} */ (e.target));
        picked = i;
        timeOpen = false;
        draw();
        /** @type {HTMLElement | undefined} */ (root.querySelectorAll(`[data-c="${i}"] .bvv-ed`)[Math.max(0, k)])?.focus();
      });
      list.append(item);
    });
    if (!p.rows.length) list.append(el('li', { class: 'bvv-empty', text: tab === 0 ? '처음부터 달려 있는 댓글이 없어요' : '새로고침하면 올라올 댓글을 넣어 보세요' }));
    return el('div', { class: 'bvv-comment-box' }, tabs(), pageBar(p), list,
      btn(tab === 0 ? '+ 새 댓글 추가' : '+ 새로고침 후 뜰 댓글 추가', () => {
        p.rows.push({ kind: 'c', reply: false, pre: '', name: nextName(), tag: '', text: '', meta: null });
        picked = p.rows.length - 1;
        draw();
        focusAt(picked);
      }, `bvv-add${tab > 0 ? ' is-later' : ''}`));
  }

  function toggleCode() {
    if (codeOpen) {
      const next = readBoardSource(code.value);
      if (!next) { codeNote.hidden = false; codeNote.textContent = '첫 줄은 [익명게시판: 이름] 모양이어야 화면으로 볼 수 있어요.'; return; }
      model = next; paint.reset(); tab = 0; picked = -1; codeOpen = false;
    } else {
      code.value = writeBoardSource(model);
      codeOpen = true; styleOpen = false;
    }
    codeNote.hidden = true;
    draw();
  }
  function draw() {
    if (tab >= model.pages.length) tab = 0;
    root.replaceChildren(...[head(), stylePop(), ...(codeOpen ? [code, codeNote] : [paint.panel(), paint.card(...post(), comments())])].filter(Boolean));
  }
  draw();
  return { node: root, value: () => (codeOpen ? code.value : writeBoardSource(model)) };
}
