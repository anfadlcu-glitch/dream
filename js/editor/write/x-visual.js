/**
 * X 타임라인 보며 고치기: 독자 화면과 같은 X 카드에서 이름·아이디·시간·본문을 바로 고치고,
 * 아래 밝은 편집 카드에서 시작 화면 · 테마 · 트윗 고르기/추가/삭제 · 프로필 색 · 인증 · 인용 · 멘션 추가.
 * 「{ }」는 저장될 원고를, 「독자 화면」은 독자가 보는 그대로(눌러서 스레드·인용 원글로) 보여 줘요.
 */
import { paintTools } from './paint-panel.js?v=ppr1';
import { takePaint, paintLine } from '../../engine/block-paint.js?v=ppr1';
import { el } from '../../reader/dom.js';
import { xView, xIcon } from '../../reader/blocks/twitter-x.js?v=ppr1';
import {
  defaultTwitterX, defaultTweet, defaultMention, readTwitterXLine, writeTwitterXSource, normalizeTwitterX, removeTweet,
  X_THEMES, X_THEME_NAMES, X_COLORS, X_COLOR_NAMES, X_VERIFIED, X_VERIFIED_NAMES, X_LIMITS,
} from '../../engine/twitter-x.js?v=tx2';

const HEAD = /^\s*\[(X\s*타임라인|X|엑스|트위터)(?:\s*[:：]\s*([^\]]*))?\]\s*$/i;

/** 원고 → 모양 (머리 줄이 아니면 null) */
export function readTwitterXSource(raw) {
  const { paint, lines: rows } = takePaint('twitter_x', String(raw).split(/\r\n|\n|\r/));
  const head = (rows[0] ?? '').match(HEAD);
  if (!head) return null;
  const block = defaultTwitterX();
  if (head[2]?.trim()) block.feedTitle = head[2].trim().slice(0, 20);
  const state = { field: null, tweet: null };
  let indent = '';
  for (const row of rows.slice(1)) {
    if (!row.trim()) continue;
    if (!indent) indent = row.match(/^\s*/)[0];
    readTwitterXLine(block, row.trim(), state);
  }
  return { word: head[1].replace(/^x/, 'X'), head: rows[0].trim(), indent: indent || '  ', paint, block: normalizeTwitterX(block) };
}

export function xVisualFields(raw) {
  const src = readTwitterXSource(raw);
  if (!src) return null;
  const m = src.block;
  if (!m.tweets.length) m.tweets.push(Object.assign(defaultTweet(1), { text: '새 트윗을 써 주세요' }));
  const state = () => JSON.stringify([m, src.paint]);
  const first = state();
  const firstFeed = m.feedTitle;
  const write = () => {
    const [head, ...rest] = writeTwitterXSource(m, src.indent, m.feedTitle === firstFeed ? src.head : `[${src.word}: ${m.feedTitle}]`).split('\n');
    return [head, ...(paintLine(src.paint) ? [`${src.indent}${paintLine(src.paint)}`] : []), ...rest].join('\n');
  };
  const paint = paintTools('twitter_x', { get: () => src.paint, set: (v) => { src.paint = v; code(); }, redraw: () => redraw() });
  let edit = true;
  let showCode = false;
  let active = m.tweets[0].id;
  /** @type {number[]} */
  let nav = m.startMode === 'single' ? [m.singleTweetId] : [];
  /** @type {any} */
  let view = null;

  const root = el('div', { class: 'xv' });
  const btn = (text, onclick, cls, more = {}) => el('button', { type: 'button', class: cls, text, onclick, ...more });
  const seg = (label, on, onclick) => btn(label, onclick, `xv-seg${on ? ' is-on' : ''}`, { 'aria-pressed': String(on) });
  const pill = (label, on, onclick, more = {}) => btn(label, onclick, `xv-pill${on ? ' is-on' : ''}`, { 'aria-pressed': String(on), ...more });
  const tw = () => m.tweets.find((t) => t.id === active) ?? m.tweets[0];
  const cardHost = el('div', { class: 'xv-card-host' });
  const codeHost = el('div', { class: 'xv-code-host' });

  function code() {
    codeHost.replaceChildren(showCode ? el('pre', { class: 'xv-code', 'aria-label': '저장될 원고', text: write() }) : '');
  }

  function card() {
    if (!edit) { cardHost.replaceChildren(); return; }
    const a = tw();
    const cur = nav.length ? nav[nav.length - 1] : null;
    const row = (label, ...kids) => el('div', { class: 'xv-row' }, el('span', { class: 'xv-label', text: label }), ...kids);
    const segs = (...kids) => el('span', { class: 'xv-segs' }, ...kids);
    const full = m.tweets.length >= X_LIMITS.tweets;
    const box = el('div', { class: 'xv-active' },
      el('div', { class: 'xv-row' },
        el('span', { class: 'xv-swatches' }, ...X_COLORS.map((c) => el('button', {
          type: 'button', class: `xv-sw c-${c}${a.color === c ? ' is-on' : ''}`, 'aria-label': `프로필 색 ${X_COLOR_NAMES[c]}`, 'aria-pressed': String(a.color === c),
          onclick: () => { a.color = c; redraw(); },
        }))),
        btn(X_VERIFIED_NAMES[a.verified], () => { a.verified = X_VERIFIED[(X_VERIFIED.indexOf(a.verified) + 1) % X_VERIFIED.length]; redraw(); }, `xv-badge is-${a.verified}`)),
      el('div', { class: 'xv-row xv-wrap' },
        el('span', { class: 'xv-label', text: '인용' }),
        pill('없음', a.quotedId == null, () => { a.quotedId = null; redraw(); }),
        ...m.tweets.filter((t) => t.id !== a.id).map((t) => pill(`인용: ${t.name || '이름 없음'}`, a.quotedId === t.id, () => { a.quotedId = t.id; redraw(); }))),
      el('div', { class: 'xv-row xv-wrap xv-left' },
        m.startMode === 'single' && nav.length <= 1 ? null : el('button', {
          type: 'button', class: 'xv-pill',
          onclick: () => { nav = cur != null ? (m.startMode === 'single' ? [m.singleTweetId] : []) : [a.id]; redraw(); },
        }, xIcon('reply', 13), cur != null ? '← 타임라인 보기' : '멘션 상세 보기'),
        btn('+ 멘션 추가', () => {
          if (a.mentions.length >= X_LIMITS.mentions) return;
          const id = a.mentions.reduce((mx, x) => Math.max(mx, x.id), 0) + 1;
          a.mentions.push(Object.assign(defaultMention(id), { color: X_COLORS[(id + 5) % X_COLORS.length], text: '답글을 써 주세요' }));
          if (nav[nav.length - 1] !== a.id) nav = m.startMode === 'single' && a.id !== m.singleTweetId ? [m.singleTweetId, a.id] : [a.id];
          redraw();
        }, 'xv-pill xv-blue', { disabled: a.mentions.length >= X_LIMITS.mentions }),
        btn('트윗 삭제', () => {
          if (!removeTweet(m, a.id)) return;
          active = m.tweets[0].id;
          nav = nav.filter((id) => id !== a.id);
          redraw();
        }, 'xv-pill xv-danger', { disabled: m.tweets.length <= 1 })));
    cardHost.replaceChildren(el('div', { class: 'xv-card' },
      row('시작 화면', segs(
        seg('타임라인 여러 글', m.startMode === 'timeline', () => { m.startMode = 'timeline'; nav = []; redraw(); }),
        seg('단일 트윗만', m.startMode === 'single', () => { m.startMode = 'single'; m.singleTweetId = active; nav = [active]; redraw(); }))),
      row('테마', segs(...X_THEMES.map((k) => seg(X_THEME_NAMES[k], m.theme === k, () => { m.theme = k; redraw(); })))),
      el('div', { class: 'xv-col' },
        el('span', { class: 'xv-label', text: `트윗 선택 (${m.tweets.length}개)` }),
        el('div', { class: 'xv-scroll' },
          ...m.tweets.map((t) => el('button', {
            type: 'button', class: `xv-pill${t.id === a.id ? ' is-on' : ''}`, 'aria-pressed': String(t.id === a.id),
            onclick: () => {
              active = t.id;
              if (m.startMode === 'single') { m.singleTweetId = t.id; nav = [t.id]; }
              redraw();
            },
          }, el('span', { class: `xv-dot c-${t.color}`, 'aria-hidden': 'true' }), t.name || '이름 없음')),
          btn('+ 트윗', () => {
            if (full) return;
            const id = m.tweets.reduce((mx, t) => Math.max(mx, t.id), 0) + 1;
            m.tweets.push(Object.assign(defaultTweet(id), { text: '새 트윗을 써 주세요' }));
            active = id;
            if (m.startMode === 'single') { m.singleTweetId = id; nav = [id]; }
            redraw();
          }, 'xv-pill xv-add', { disabled: full }))),
      box,
      el('p', { class: 'xv-hint', text: 'X 카드 위 이름·아이디·시간·본문을 눌러 바로 고쳐요. @아이디와 #해시태그는 독자 화면에서 파랗게 보여요. 독자 화면에서는 트윗을 누르면 답글 스레드가, 인용 카드를 누르면 원글이 열려요.' })));
  }

  function redraw() {
    view = xView(m, {
      edit, active,
      onChange: () => { card(); code(); },
      onPick: (id) => { active = id; card(); },
      onNav: () => { nav = view.state.nav.slice(); card(); },
    });
    view.setNav(nav);
    nav = view.state.nav.slice();
    const top = el('div', { class: 'xv-top' },
      el('span', { class: 'xv-title', text: edit ? '편집 모드' : '독자 화면 미리보기' }),
      el('span', { class: 'xv-topr' },
        edit ? paint.button('xv-code-btn') : null,
        btn('{ }', () => { showCode = !showCode; code(); top.querySelector('.xv-src-btn')?.setAttribute('aria-pressed', String(showCode)); top.querySelector('.xv-src-btn')?.classList.toggle('is-on', showCode); },
          `xv-code-btn xv-src-btn${showCode ? ' is-on' : ''}`, { 'aria-label': '저장될 원고 보기', 'aria-pressed': String(showCode) }),
        btn(edit ? '독자 화면' : '편집 모드로', () => { edit = !edit; redraw(); }, 'xv-mode')));
    const shown = paint.card(view.node);
    shown.classList.add('b-x');
    root.replaceChildren(...[top, codeHost, edit ? paint.panel() : null, shown, cardHost].filter(Boolean));
    card();
    code();
  }
  redraw();
  return {
    node: root,
    value: () => (state() === first ? raw : write()),
  };
}
