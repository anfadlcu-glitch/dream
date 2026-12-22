/**
 * X 타임라인 (twitter_x): 타임라인 피드 또는 트윗 하나 → 눌러서 상세 + 답글 스레드,
 * 인용 카드를 누르면 원글로 (← 로 한 단계씩 돌아와요)
 * { type: 'twitter_x', startMode, singleTweetId, theme, feedTitle, tweets: [...] }  (engine/twitter-x.js)
 * 편집기 「X 보며 고치기」도 xView를 같이 써요 (edit: true면 글자 칸을 바로 고침).
 */
import { el } from '../dom.js';
import { applyPaint } from '../block-paint.js?v=ntc1';
import { formatXCount, xTextParts } from '../../engine/twitter-x.js?v=tx2';

const NS = 'http://www.w3.org/2000/svg';
const ICONS = {
  reply: ['M4.5 11.5a7.5 6.8 0 1 1 3.6 5.8L4.5 19l1.1-3.4a6.4 6.4 0 0 1-1.1-4.1z'],
  repost: ['M7 4L4 7l3 3M4 7h11a3 3 0 0 1 3 3v1.5M17 20l3-3-3-3M20 17H9a3 3 0 0 1-3-3v-1.5'],
  like: ['M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z'],
  views: ['M5 20v-7M10 20V5M15 20v-10M20 20V9'],
  bookmark: ['M6.5 4h11v16l-5.5-3.8L6.5 20z'],
  back: ['M19 12H5M11 6l-6 6 6 6'],
  mark: ['M12 3v5M12 16v5M3 12h5M16 12h5'],
  seal: ['M12 2l2.4 2.1 3.2-.4.9 3.1 2.8 1.6-1.2 3 1.2 3-2.8 1.6-.9 3.1-3.2-.4L12 22l-2.4-2.1-3.2.4-.9-3.1-2.8-1.6 1.2-3-1.2-3 2.8-1.6.9-3.1 3.2.4z'],
  check: ['M8.3 12.3l2.5 2.5 4.9-5'],
};

/** 작은 SVG 아이콘 (글자색을 따라가요) */
export function xIcon(name, size = 17, cls = '') {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', `xx-ic xx-ic-${name} ${cls}`.trim());
  for (const d of ICONS[name]) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  if (name === 'mark') {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', '12'); c.setAttribute('cy', '12'); c.setAttribute('r', '2');
    svg.append(c);
  }
  return svg;
}

function badge(verified) {
  if (verified !== 'blue' && verified !== 'gold') return null;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', verified === 'gold' ? '골드 인증' : '인증 계정');
  svg.setAttribute('class', `xx-badge is-${verified}`);
  for (const [d, c] of [[ICONS.seal[0], 'xx-seal'], [ICONS.check[0], 'xx-check']]) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    p.setAttribute('class', c);
    svg.append(p);
  }
  return svg;
}

const av = (color, size) => el('span', { class: `xx-av xx-av-${size} c-${color}`, 'aria-hidden': 'true' });

/**
 * X 카드 하나 (독자 화면 · 편집기 공용)
 * @param {any} block
 * @param {{ text?: (t: string) => string, edit?: boolean, onChange?: () => void, active?: number,
 *   onPick?: (id: number) => void, onNav?: () => void }} [opts]
 */
export function xView(block, opts = {}) {
  const text = opts.text ?? ((t) => t);
  const st = {
    nav: block.startMode === 'single' && block.tweets.some((t) => t.id === block.singleTweetId) ? [block.singleTweetId] : [],
    edit: Boolean(opts.edit),
    active: opts.active ?? block.tweets[0]?.id,
  };
  /** 독자가 누른 마음·리포스트·북마크 (작품 데이터는 그대로) */
  const marks = new Map();
  const mark = (t) => {
    if (!marks.has(t.id)) marks.set(t.id, { liked: t.liked, retweeted: t.retweeted, bookmarked: t.bookmarked, likes: t.likes, retweets: t.retweets });
    return marks.get(t.id);
  };
  const root = el('div', { class: 'xx' });
  const byId = (id) => block.tweets.find((t) => t.id === id) ?? null;

  const push = (id) => { st.nav.push(id); draw(); opts.onNav?.(); };
  const back = () => { st.nav.pop(); draw(); opts.onNav?.(); };

  /** 글자 칸: 편집이면 바로 고치는 칸, 아니면 그냥 글 */
  const field = (tag, cls, value, save, { multi = false, rich = false } = {}) => {
    if (!st.edit) {
      if (!rich) return el(tag, { class: cls, text: text(value) });
      return el(tag, { class: cls }, ...xTextParts(text(value)).map((p) => (p.accent ? el('span', { class: 'xx-ac', text: p.text }) : p.text)));
    }
    const n = el(tag, { class: `${cls} xx-ed`, contenteditable: 'plaintext-only', spellcheck: 'false', text: value });
    n.addEventListener('click', (e) => e.stopPropagation());
    n.addEventListener('keydown', (e) => { if (!multi && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); n.blur(); } });
    n.addEventListener('blur', () => {
      let v = n.innerText.replace(/\n+$/, '');
      if (!multi) v = v.replace(/\s*\n\s*/g, ' ').trim();
      if (v === value) return;
      save(v);
      opts.onChange?.();
    });
    return n;
  };
  const who = (t, size, nameCls, editable) => {
    const name = editable ? field('b', `xx-name ${nameCls}`, t.name, (v) => { t.name = v; }) : el('b', { class: `xx-name ${nameCls}`, text: text(t.name) });
    const handle = editable ? field('span', '', t.handle, (v) => { t.handle = v.replace(/^@+/, '').replace(/\s+/g, ''); }) : el('span', { text: t.handle });
    return [name, badge(t.verified), el('span', { class: `xx-handle xx-sub-${size}` }, '@', handle)];
  };
  const timeEl = (t, size, editable) => el('span', { class: `xx-time xx-sub-${size}` }, '· ',
    editable ? field('span', '', t.time, (v) => { t.time = v; }) : t.time);

  const quoteCard = (t) => {
    const q = t.quotedId != null ? byId(t.quotedId) : null;
    if (!q) return null;
    return el('button', { type: 'button', class: 'xx-quote', 'aria-label': `인용된 게시물: ${q.name}`, onclick: (e) => { e.stopPropagation(); push(q.id); } },
      el('span', { class: 'xx-qhead' }, av(q.color, 20), el('b', { class: 'xx-name xx-n13', text: text(q.name) }), badge(q.verified),
        el('span', { class: 'xx-handle xx-sub-13', text: `@${q.handle}` }), el('span', { class: 'xx-time xx-sub-13', text: `· ${q.time}` })),
      el('span', { class: 'xx-qtext' }, ...xTextParts(text(q.text)).map((p) => (p.accent ? el('span', { class: 'xx-ac', text: p.text }) : p.text))));
  };
  const toggle = (t, key, count) => (e) => {
    e.stopPropagation();
    if (st.edit) return;
    const m = mark(t);
    m[key] = !m[key];
    if (count) m[count] += m[key] ? 1 : -1;
    draw();
  };
  const act = (name, label, on, onclick, count, extra = '') => el('button', {
    type: 'button', class: `xx-act xx-act-${name}${on ? ' is-on' : ''}${extra}`, 'aria-label': label, 'aria-pressed': name === 'reply' ? null : String(Boolean(on)), onclick,
  }, xIcon(name), count == null ? null : el('span', { text: count }));

  const header = () => {
    const cur = st.nav.length ? byId(st.nav[st.nav.length - 1]) : null;
    if (!cur) {
      return el('div', { class: 'xx-top' },
        el('span', { class: 'xx-me', 'aria-hidden': 'true', text: '나' }),
        el('div', { class: 'xx-tabs' },
          field('span', 'xx-tab is-on', block.feedTitle, (v) => { block.feedTitle = v || '추천'; }),
          el('span', { class: 'xx-tab', text: '팔로잉' })),
        xIcon('mark', 16));
    }
    const canBack = block.startMode === 'single' ? st.nav.length > 1 : st.nav.length > 0;
    return el('div', { class: 'xx-top' },
      el('div', { class: 'xx-topl' },
        canBack ? el('button', { type: 'button', class: 'xx-back', 'aria-label': '뒤로', onclick: (e) => { e.stopPropagation(); back(); } }, xIcon('back', 18)) : null,
        el('b', { class: 'xx-toptitle', text: '게시물' })),
      xIcon('mark', 16));
  };

  const row = (t) => {
    const m = mark(t);
    const body = el('div', { class: 'xx-rbody' },
      el('div', { class: 'xx-line' }, ...who(t, 13, 'xx-n14', st.edit), timeEl(t, 13, st.edit)),
      field('div', 'xx-text15', t.text, (v) => { t.text = v; }, { multi: true, rich: true }),
      quoteCard(t),
      el('div', { class: 'xx-acts' },
        act('reply', '답글 보기', false, (e) => { e.stopPropagation(); push(t.id); }, String(t.mentions.length || t.repliesCount || '')),
        act('repost', '리포스트', m.retweeted, toggle(t, 'retweeted', 'retweets'), formatXCount(m.retweets)),
        act('like', '마음에 들어요', m.liked, toggle(t, 'liked', 'likes'), formatXCount(m.likes)),
        el('span', { class: 'xx-views' }, xIcon('views', 16), el('span', { text: t.views })),
        act('bookmark', '북마크', m.bookmarked, toggle(t, 'bookmarked'), null)));
    return el('article', {
      class: `xx-row${st.edit && st.active === t.id ? ' is-active' : ''}`,
      onclick: () => { if (st.edit) { st.active = t.id; opts.onPick?.(t.id); draw(); } else push(t.id); },
    }, av(t.color, 40), body);
  };

  const detail = (t) => {
    const m = mark(t);
    const mentions = t.mentions.map((x, i, arr) => {
      const line = x.hasThreadNext && i < arr.length - 1;
      const prev = i > 0 && arr[i - 1].hasThreadNext;
      return el('div', { class: `xx-men${line ? ' has-line' : ''}${prev ? ' after-line' : ''}` },
        el('div', { class: 'xx-mcol' }, av(x.color, 36), line ? el('span', { class: 'xx-thread', 'aria-hidden': 'true' }) : null),
        el('div', { class: 'xx-rbody' },
          el('div', { class: 'xx-line' }, ...who(x, 12, 'xx-n13h', st.edit), el('span', { class: 'xx-time xx-sub-12', text: `· ${x.time}` })),
          field('div', 'xx-text14', x.text, (v) => { x.text = v; }, { multi: true, rich: true }),
          el('div', { class: 'xx-macts' },
            el('span', {}, xIcon('reply', 15)),
            el('span', {}, xIcon('repost', 15), formatXCount(x.retweets)),
            el('span', {}, xIcon('like', 15), formatXCount(x.likes)))));
    });
    return el('div', { class: 'xx-detail' },
      el('div', { class: 'xx-main' },
        el('div', { class: 'xx-author' },
          el('div', { class: 'xx-authorl' }, av(t.color, 40),
            el('div', { class: 'xx-stack' },
              el('span', { class: 'xx-line' }, ...who(t, 13, 'xx-n15', st.edit).slice(0, 2)),
              who(t, 13, 'xx-n15', st.edit)[2])),
          el('span', { class: 'xx-follow', 'aria-hidden': 'true', text: '팔로우' })),
        field('div', 'xx-text17', t.text, (v) => { t.text = v; }, { multi: true, rich: true }),
        quoteCard(t),
        el('div', { class: 'xx-stamp' },
          t.fullTime || st.edit ? field('span', '', t.fullTime, (v) => { t.fullTime = v; }) : null,
          t.views ? el('span', {}, t.fullTime || st.edit ? ' · ' : '', el('b', { text: t.views }), ' 조회수') : null),
        el('div', { class: 'xx-stats' },
          el('span', {}, el('b', { text: formatXCount(m.retweets) }), ' 리포스트'),
          t.quotedId != null && byId(t.quotedId) ? el('span', {}, el('b', { text: '1' }), ' 인용') : null,
          el('span', {}, el('b', { text: formatXCount(m.likes) }), ' 마음에 들어요')),
        el('div', { class: 'xx-bar' },
          act('reply', '답글', false, (e) => e.stopPropagation(), null),
          act('repost', '리포스트', m.retweeted, toggle(t, 'retweeted', 'retweets'), null),
          act('like', '마음에 들어요', m.liked, toggle(t, 'liked', 'likes'), null),
          act('bookmark', '북마크', m.bookmarked, toggle(t, 'bookmarked'), null))),
      mentions.length ? el('div', { class: 'xx-mens' }, ...mentions) : el('p', { class: 'xx-empty', text: '아직 달린 답글이 없어요' }));
  };

  function draw() {
    // 지운 트윗을 가리키던 길은 지워요
    st.nav = st.nav.filter((id) => byId(id));
    if (block.startMode === 'single' && !st.nav.length && block.tweets.length) st.nav = [byId(block.singleTweetId) ? block.singleTweetId : block.tweets[0].id];
    root.className = `xx is-${block.theme}${st.edit ? ' is-edit' : ''}`;
    const cur = st.nav.length ? byId(st.nav[st.nav.length - 1]) : null;
    root.replaceChildren(header(), cur ? detail(cur) : el('div', { class: 'xx-feed' }, ...block.tweets.map(row)));
  }
  draw();
  return {
    node: root,
    state: st,
    draw,
    /** 편집기: 화면 길 다시 정하기 */
    setNav(nav) { st.nav = nav.slice(); draw(); },
  };
}

export function drawTwitterX(block, ctx) {
  if (!block.tweets?.length) return;
  const view = xView(block, { text: ctx.text });
  const root = el('section', { class: 'b-x', 'aria-label': `X 타임라인: ${block.feedTitle}` }, view.node);
  // 카드 안을 누르는 건 다음 장면으로 넘기는 탭이 아니에요
  root.addEventListener('click', (e) => e.stopPropagation());
  ctx.append(applyPaint(root, 'twitter_x', block.paint));
}
