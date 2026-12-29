/**
 * 화면 블록 (10버전): 게시판(익명/학교) · 포스트잇 · 중고거래 · DM · 배달
 *
 *   board    { style: 'anon'|'school', name, title, author, body, likes, views, pages: [{ comments, auto? }] }
 *            → 첫 묶음 댓글만 보이고, [새로고침]을 누를 때마다 다음 묶음이 '방금' 올라옴 (auto = 몇 ms 뒤 저절로)
 *   postit   { name, notes: [{ color, text, font?, ink?, tilt?, label?, align? }] }
 *   market   { app, item: { name, price, place, status }, manner, meet, messages: [{ from, text | photo }] }
 *   dm       { account, messages: [{ from, text | photo, heart? }], seen? }
 *   delivery { app, store, items: [{ name, qty, price }], fee, request, rider, eta, step }
 *            → [새로고침]을 누를 때마다 주문 접수 → 조리 중 → 배달 출발 → 도착
 *
 * 앱 이름·모양은 가상의 앱이에요 (상표·로고 없음). 익명게시판의 look(더쿠·인스티즈·에브리타임)만
 * 작가가 고르면 그 커뮤니티의 화면 배치·색 느낌을 따라가요 (로고·사이트 이름은 그리지 않고, 게시판 이름은 작가가 쓴 대로).
 * 글은 전부 textContent로만 넣어요.
 */
import { el } from '../dom.js';
import { applyPaint } from '../block-paint.js?v=ppr1';
import { ensureReaderFont } from '../font-options.js';
import { paper3dOk, paintDom, frameOf, clipOf, play3d, landSheets, tiltOf, bakeSheet, afterFonts, hold3d, release3d } from '../gl/paper3d.js?v=fxs2';
import { bakeLayer } from '../gl/paper3d-b.js?v=fxs2';
import { BOARD_COMMENT_LENGTH, BOARD_STYLE_LABELS, BOARD_LOOK_LABELS, DELIVERY_STEPS } from '../../engine/story.js?v=stg19';

const wonText = (n) => `${Number(n || 0).toLocaleString('ko-KR')}원`;
const icon = (paths, size = 18) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'scr-icon');
  for (const d of paths) {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  return svg;
};
const REFRESH_ICON = ['M20 11a8 8 0 1 0-2.3 5.7', 'M20 4v7h-7'];
const PERSON_ICON = ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6'];
const CLOCK_ICON = ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7.5V12l3 1.8'];
const LOOK_ICONS = {
  back: ['M15 5l-7 7 7 7'],
  heart: ['M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z'],
  thumb: ['M7 11v9H4v-9z', 'M7 11l4-7c1.5 0 2.5 1 2 3l-1 3h6a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 16.8 20H7'],
  bubble: ['M4 5h16v11H9l-5 4z'],
  star: ['M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z'],
  eye: ['M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
};

// ─────────────────────────── 게시판 ───────────────────────────

export function drawBoard(block, ctx) {
  const style = Object.hasOwn(BOARD_STYLE_LABELS, block.style) ? block.style : 'anon';
  const school = style === 'school';
  const community = style === 'talk' || style === 'fan';
  // 커뮤니티 모양 (익명게시판만): qoo 목록형 · instiz 익인 · everytime 앱
  const look = style === 'anon' && Object.hasOwn(BOARD_LOOK_LABELS, block.look) ? block.look : '';
  // blind: 직장인 익명 게시판 모양 (소속 · 닉네임 / 본문 / 날짜 · 좋아요 · 대댓글)
  const blind = look === 'blind';
  let topNo = 0;
  const viewsLabel = () => (block.views !== undefined ? `${look === 'qoo' ? '조회 수' : '조회'} ${views.toLocaleString('ko-KR')}` : '');
  const compose = block.compose === true;
  const pages = Array.isArray(block.pages) && block.pages.length ? block.pages : [{ comments: [] }];
  const threaded = community || compose || Boolean(block.look && style === 'anon') || pages.some((p) => p.comments?.some((c) => c.id || c.parent));
  const me = ctx.character('me').name;
  const gated = pages.findIndex((p, i) => i > 0 && p.afterPost);
  let shown = ctx.instant ? (gated < 0 ? pages.length : gated) : 1;
  let views = block.views ?? (school ? 120 : 0);
  let count = 0, posted = false, timer = 0, revealing = false;
  let replyTo = null, latest = null;
  const anchors = new Map();
  const list = el('ul', { class: 'bd-comments' });
  const countText = el('span', {});
  const viewText = el('span', {});
  const status = el('span', { class: 'bd-status', role: 'status' });
  let firstNew = null;
  const jump = el('button', {
    class: 'bd-reply-link', type: 'button', text: '새 댓글 보기', hidden: true, onclick: () => {
      firstNew?.focus({ preventScroll: true });
      firstNew?.scrollIntoView({ block: 'nearest' });
    },
  });
  const composerHint = el('span', { class: 'bd-compose-hint', text: '작품 속에만 표시되며 다른 독자에게 공개되지 않아요.' });
  const input = /** @type {HTMLTextAreaElement} */ (el('textarea', {
    'aria-label': '작품 속 댓글', placeholder: '여기에 댓글을 남겨 보세요', rows: 2, maxlength: BOARD_COMMENT_LENGTH,
  }));
  const replyContext = el('span', { class: 'bd-reply-context', role: 'status' });
  const clearTarget = el('button', { type: 'button', class: 'bd-reply-link', text: '대댓글 취소', hidden: true, onclick: () => target(null) });

  const commentName = (c) => {
    if (c.me) return school ? me : '익명(나)';
    if (c.op) return school || community ? ctx.text(block.author || '글쓴이') : look === 'qoo' || look === 'instiz' ? '글쓴이' : '익명(글쓴이)';
    return ctx.text(c.name);
  };
  const target = (next) => {
    replyTo = next;
    replyContext.textContent = next ? `${next.name}에게 답글 쓰기` : '';
    clearTarget.hidden = !next;
    input.focus();
  };
  /** 직장인 익명 모양 댓글 한 개: 소속 · 닉네임 / 본문 / 날짜 · 좋아요 · 대댓글 ··· */
  const blindEntry = (c, name, nested, fresh, options, counter) => {
    const parts = c.me || c.op ? [name] : String(c.name ?? '').split(/\s*[·•]\s*/).filter(Boolean);
    const company = parts.length > 1 ? ctx.text(parts[0]) : '';
    const nick = parts.length > 1 ? ctx.text(parts.slice(1).join(' · ')) : (c.me || c.op ? name : ctx.text(parts[0] ?? ''));
    const reply = nested || c.reply;
    const date = c.date ? ctx.text(c.date) : fresh ? '방금' : '';
    counter.el = reply ? null : el('span', { text: '대댓글' });
    return el('li', { tabindex: fresh && threaded ? '-1' : undefined, class: `bd-c ${reply ? 'blind-reply reply' : 'blind-comment'}${c.me ? ' me' : ''}${c.deleted ? ' deleted' : ''}${fresh && !ctx.reduceMotion ? ' new' : ''}` },
      el('div', { class: 'blind-meta' },
        company ? el('span', { class: `blind-company${c.gray ? ' is-gray' : ''}`, text: company }) : null,
        company ? el('span', { class: 'blind-dot', 'aria-hidden': 'true', text: '·' }) : null,
        el('span', { class: 'blind-nick', text: nick })),
      el('p', { class: 'blind-body', text: c.deleted ? '삭제된 댓글입니다.' : options.literal ? c.text : ctx.text(c.text) }),
      el('div', { class: 'blind-actions' },
        el('span', { class: 'blind-actions-left' },
          date ? el('span', { class: 'blind-action-item' }, icon(CLOCK_ICON, 15), date) : null,
          el('span', { class: 'blind-action-item', 'aria-label': `좋아요 ${c.likes ?? 0}` }, icon(LOOK_ICONS.heart, 15), `${c.likes ?? 0}`),
          counter.el ? (compose && !c.deleted && !options.literal
            ? el('button', { type: 'button', class: 'blind-action-item blind-reply-btn', 'aria-label': `${nick}에게 대댓글` }, icon(LOOK_ICONS.bubble, 15), counter.el)
            : el('span', { class: 'blind-action-item' }, icon(LOOK_ICONS.bubble, 15), counter.el)) : null),
        el('span', { class: 'blind-more', 'aria-hidden': 'true', text: '···' })));
  };
  const appendComment = (c, fresh, options = {}) => {
    const parent = options.target || (c.parent ? anchors.get(c.parent) : null) || (c.reply ? latest : null);
    const nested = Boolean(threaded && (parent || c.reply));
    const name = commentName(c);
    const counter = { n: 0, el: /** @type {HTMLElement | null} */ (null) };
    const entry = blind ? blindEntry(c, name, nested, fresh, options, counter) : el('li', { tabindex: fresh && threaded ? '-1' : undefined, class: `bd-c${nested || c.reply ? ' reply' : ''}${c.op ? ' op' : ''}${c.me ? ' me' : ''}${c.deleted ? ' deleted' : ''}${fresh && !ctx.reduceMotion ? ' new' : ''}` },
      el('div', { class: 'bd-c-head' },
        look === 'everytime' ? el('span', { class: 'bd-c-avatar', 'aria-hidden': 'true' }, icon(PERSON_ICON, 14)) : null,
        look && look !== 'everytime' && !(nested || c.reply) ? el('span', { class: 'bd-c-no', text: `${++topNo}` }) : null,
        el('span', { class: 'bd-c-name', text: `${(nested || c.reply) && !look ? 'ㄴ ' : ''}${name}` }),
        fresh ? el('span', { class: 'bd-c-time', text: '방금' }) : null),
      el('p', { class: 'bd-c-text', text: c.deleted ? '삭제된 댓글입니다.' : options.literal ? c.text : ctx.text(c.text) }),
    );
    const thread = parent?.thread ?? { root: entry, replies: null };
    if (parent && threaded) {
      if (!thread.replies) {
        thread.replies = el('ul', { class: 'bd-replies', 'aria-label': `${parent.name}의 대댓글` });
        thread.root.append(thread.replies);
      }
      thread.replies.append(entry);
    } else list.append(entry);
    const anchor = { name, thread, counter };
    if (blind && parent && threaded && parent.counter?.el) parent.counter.el.textContent = String(++parent.counter.n);
    if (!c.reply && !options.target && !options.literal) latest = anchor;
    if (options.literal && !anchors.has('reader')) anchors.set('reader', anchor);
    if (c.id && c.id !== 'reader' && !anchors.has(c.id)) anchors.set(c.id, anchor);
    if (blind && counter.el && compose && !c.deleted && !options.literal) counter.el.closest('button')?.addEventListener('click', () => target(anchor));
    if (compose && !c.deleted && !options.literal && !blind) {
      entry.querySelector('.bd-c-head').append(el('button', {
        class: 'bd-reply-link', type: 'button', 'aria-label': `${name}에게 답글`, text: '답글', onclick: () => target(anchor),
      }));
    }
    count++;
    return entry;
  };
  const refreshCounts = () => {
    countText.textContent = look === 'everytime' ? `${count}` : `댓글 ${count}`;
    viewText.textContent = look ? viewsLabel() : school || block.views !== undefined ? `조회 ${views.toLocaleString('ko-KR')}` : '';
  };

  /** 댓글을 차례로 붙여요. [2초 뒤]가 있는 댓글은 앞 댓글이 뜨고 그만큼 기다렸다가 올라와요 */
  const addComments = async (comments, fresh) => {
    const entries = [];
    for (const c of comments) {
      if (c.delay && !ctx.instant) {
        await ctx.wait(c.delay);
        if (!section.isConnected) return entries;
        fresh = true;
      }
      entries.push(appendComment(c, fresh));
      refreshCounts();
      if (c.delay && !ctx.instant && !compose && !community) ctx.scroll();
    }
    return entries;
  };
  const initial = pages.slice(0, shown).flatMap((p) => p.comments ?? []);
  const instantFirst = initial.findIndex((c) => c.delay && !ctx.instant);
  for (const c of instantFirst < 0 ? initial : initial.slice(0, instantFirst)) appendComment(c, false);
  refreshCounts();

  const scheduleAuto = () => {
    const next = pages[shown];
    if (next?.auto && (!next.afterPost || posted) && (!ctx.instant || compose)) {
      timer = window.setTimeout(reveal, next.auto);
    }
  };
  const reveal = () => {
    clearTimeout(timer);
    if (!section.isConnected || revealing) return;
    const page = pages[shown];
    if (!page || (page.afterPost && !posted)) {
      if (!page) { views += 1; refreshCounts(); }
      status.textContent = '새 댓글이 없어요';
      return;
    }
    shown++;
    views += 1 + Math.floor(Math.random() * 3);
    const delayed = (page.comments ?? []).findIndex((c) => c.delay && !ctx.instant);
    const now = delayed < 0 ? page.comments ?? [] : (page.comments ?? []).slice(0, delayed);
    const entries = now.map((c) => appendComment(c, true));
    if (threaded && entries.length) {
      firstNew = entries[0];
      jump.hidden = false;
    }
    status.textContent = `새 댓글 ${page.comments?.length ?? 0}개`;
    refreshCounts();
    if (!compose && !community) ctx.scroll();
    if (delayed < 0) scheduleAuto();
    else {
      revealing = true;
      addComments((page.comments ?? []).slice(delayed), true).then((more) => {
        revealing = false;
        if (threaded && !firstNew && more.length) { firstNew = more[0]; jump.hidden = false; }
        if (section.isConnected) scheduleAuto();
      });
    }
  };

  const form = compose ? el('form', { class: 'bd-compose', onsubmit: (event) => {
    event.preventDefault();
    const value = input.value.trim();
    if (!value) { status.textContent = '댓글 내용을 써 주세요.'; input.focus(); return; }
    appendComment({ text: value.slice(0, BOARD_COMMENT_LENGTH), me: true }, true, { literal: true, target: replyTo });
    input.value = '';
    replyTo = null;
    replyContext.textContent = '';
    clearTarget.hidden = true;
    status.textContent = '댓글을 남겼어요.';
    refreshCounts();
    if (!posted) {
      posted = true;
      if (pages[shown]?.afterPost) scheduleAuto();
    }
  } }, el('div', { class: 'bd-compose-target' }, replyContext, clearTarget), input,
  el('div', { class: 'bd-compose-bottom' }, composerHint, el('button', { class: 'bd-send', type: 'submit', text: '등록' }))) : null;
  const refresh = pages.length > 1
    ? el('button', { class: 'bd-refresh', type: 'button', onclick: reveal }, icon(REFRESH_ICON, 16), '새로고침')
    : null;
  const displayName = ctx.text(block.name || BOARD_STYLE_LABELS[style]);
  const head = school
    ? el('div', { class: 'bd-head' }, icon(['M3 10l9-6 9 6', 'M5 10v9h14v-9', 'M10 19v-5h4v5']), el('b', { text: displayName }))
    : look === 'everytime' || blind
      ? el('div', { class: 'bd-head' }, icon(LOOK_ICONS.back, 20), el('b', { text: displayName }), el('span', { class: 'bd-head-space', 'aria-hidden': 'true' }))
      : look
        ? el('div', { class: 'bd-head' }, el('b', { text: displayName }), el('span', { text: look === 'qoo' ? '전체 글' : '익명' }))
        : el('div', { class: 'bd-head' }, el('b', { text: displayName }), el('span', { text: BOARD_STYLE_LABELS[style] }));
  const titleText = block.title ? ctx.text(block.title) : '';
  const category = (community || look) && block.category ? ctx.text(block.category) : '';
  const post = !look ? el('article', { class: 'bd-post' },
      community && block.category ? el('span', { class: 'bd-category', text: ctx.text(block.category) }) : null,
      el('div', { class: 'bd-author' },
        style === 'anon' ? el('span', { class: 'bd-avatar', 'aria-hidden': 'true', text: '?' }) : null,
        el('b', { text: school || community ? ctx.text(block.author || '작성자') : '익명' }),
      ),
      block.title ? el('h3', { class: 'bd-title', text: ctx.text(block.title) }) : null,
      block.body ? el('p', { class: 'bd-body', text: ctx.text(block.body) }) : null,
      el('div', { class: 'bd-meta' }, block.likes !== undefined ? el('span', { text: `공감 ${block.likes}` }) : null, countText, viewText),
    )
    : look === 'everytime' ? el('article', { class: 'bd-post' },
      el('div', { class: 'bd-author' },
        el('span', { class: 'bd-avatar', 'aria-hidden': 'true' }, icon(PERSON_ICON, 22)),
        el('div', { class: 'bd-author-text' }, el('b', { text: '익명' }), el('small', { text: '방금' })),
      ),
      titleText ? el('h3', { class: 'bd-title', text: titleText }) : null,
      block.body ? el('p', { class: 'bd-body', text: ctx.text(block.body) }) : null,
      el('div', { class: 'bd-meta' },
        el('span', { class: 'bd-m-like' }, icon(LOOK_ICONS.thumb, 14), `${block.likes ?? 0}`),
        el('span', { class: 'bd-m-comment' }, icon(LOOK_ICONS.bubble, 14), countText),
        el('span', { class: 'bd-m-scrap' }, icon(LOOK_ICONS.star, 14), '0')),
      el('div', { class: 'bd-actions', 'aria-hidden': 'true' }, el('span', {}, icon(LOOK_ICONS.thumb, 14), '공감'), el('span', {}, icon(LOOK_ICONS.star, 14), '스크랩')),
    )
    : blind ? el('article', { class: 'bd-post' },
      category ? el('span', { class: 'bd-category', text: category }) : null,
      titleText ? el('h3', { class: 'bd-title', text: titleText }) : null,
      el('div', { class: 'blind-meta' }, el('span', { class: 'blind-nick', text: block.author ? ctx.text(block.author) : '익명' }), el('span', { class: 'blind-dot', 'aria-hidden': 'true', text: '·' }), viewText),
      block.body ? el('p', { class: 'bd-body', text: ctx.text(block.body) }) : null,
      el('div', { class: 'blind-actions' }, el('span', { class: 'blind-actions-left' },
        el('span', { class: 'blind-action-item' }, icon(LOOK_ICONS.heart, 15), `${block.likes ?? 0}`),
        el('span', { class: 'blind-action-item' }, icon(LOOK_ICONS.bubble, 15), countText))),
    )
    : el('article', { class: 'bd-post' },
      el('h3', { class: 'bd-title' }, category ? el('span', { class: 'bd-category', text: category }) : null, titleText),
      el('div', { class: 'bd-meta' }, el('span', { class: 'bd-m-author', text: '익명' }), el('span', { text: '방금' }), viewText),
      block.body ? el('p', { class: 'bd-body', text: ctx.text(block.body) }) : null,
      block.likes !== undefined ? el('div', { class: 'bd-like' }, el('span', { class: 'bd-like-box' }, icon(look === 'qoo' ? LOOK_ICONS.heart : LOOK_ICONS.thumb, 16), el('b', { text: `${block.likes}` }))) : null,
      el('div', { class: 'bd-c-count' }, icon(LOOK_ICONS.bubble, 14), countText),
    );

  const section = el('section', { class: `b-board bd-${style}${look ? ` bd-look bd-look-${look}` : ''}${ctx.instant ? '' : ' enter'}`, 'aria-label': look ? `${BOARD_LOOK_LABELS[look]} 모양 게시판` : BOARD_STYLE_LABELS[style] },
    head,
    post,
    list, form,
    refresh || compose ? el('div', { class: 'bd-foot' }, refresh, status, jump) : null,
  );
  applyPaint(section, 'board', block.paint);
  ctx.append(section);
  if (instantFirst >= 0) {
    revealing = true;
    addComments(initial.slice(instantFirst), false).then(() => { revealing = false; if (section.isConnected) scheduleAuto(); });
  } else if (!ctx.instant) scheduleAuto();
  ctx.onDispose?.(() => clearTimeout(timer));
}

// ─────────────────────────── 포스트잇 ───────────────────────────

export function drawPostit(block, ctx) {
  const notes = Array.isArray(block.notes) ? block.notes : [];
  // Build the whole board before inserting it so notes don't take turns
  // jumping into view or repeatedly moving the reader's scroll position.
  const authored = notes.some((note) => note.font || note.ink || note.tilt || note.label || note.align);
  const grid = el('div', { class: `pi-grid${notes.length === 1 ? ' single' : ''}${authored ? ' has-appearance' : ''}` });
  for (const note of notes) {
    if (note.font) ensureReaderFont(note.font);
    grid.append(el('p', {
      class: `pi-note pi-${note.color}`,
      'data-note-font': note.font, 'data-note-ink': note.ink, 'data-note-tilt': note.tilt, 'data-note-align': note.align,
    }, note.label ? el('span', { class: 'pi-label', text: ctx.text(note.label) }) : null, ctx.text(note.text)));
  }
  const section = el('section', { class: 'b-postit', 'aria-label': `포스트잇${block.name ? `: ${ctx.text(block.name)}` : ''}` },
    block.name ? el('p', { class: 'pi-name', text: ctx.text(block.name) }) : null,
    grid,
  );
  ctx.append(section);
  if (paper3dOk(ctx) && notes.length && hold3d(section)) afterFonts(() => landPostits(section, grid, ctx), section);
}

/**
 * 진짜 종이처럼: 포스트잇을 한 장씩 손으로 꾹 눌러 붙여요. 아래쪽은 말려 들려 있어요.
 * 다 붙으면 3D 모습 그대로 구워 DOM 자리에 둬요 (글자는 DOM에 그대로 있어 읽어 주기·복사가 돼요).
 * 화면 크기·밝기가 바뀌면 다시 구워요.
 */
const PIN_PAD = 30;
function postitTexture(note) {
  const css = getComputedStyle(note);
  return paintDom(note, { flat: true, decorate: (g, w, h) => {
    const top = g.createLinearGradient(0, 0, 0, h * .31);
    top.addColorStop(0, css.getPropertyValue('--prop-sticky-adhesive').trim() || 'transparent');
    top.addColorStop(1, 'transparent');
    g.fillStyle = top;
    g.fillRect(1, 1, w - 2, h * .31);
    g.fillStyle = css.getPropertyValue('--prop-sticky-crease').trim() || 'transparent';
    g.fillRect(1, 22, w - 2, 1);
  } });
}
function landPostits(section, grid, ctx) {
  if (!section.isConnected || !paper3dOk(ctx)) return release3d(section);
  const notes = [...grid.children];
  const STEP = 170;
  const fronts = notes.map(postitTexture);
  const items = notes.map((note, i) => ({ el: note, tilt: tiltOf(note), front: fronts[i], delay: i * STEP, pin: false, sign: i % 2 ? -1 : 1 }));
  let handle = null;
  const bakeAll = (repaint) => {
    let ok = true;
    notes.forEach((note, i) => {
      if (repaint) { note.classList.remove('p3-img'); fronts[i] = postitTexture(note); }
      if (bakeSheet(note, fronts[i], PIN_PAD, items[i].sign, false)) note.classList.add('p3-img');
      else { ok = false; note.classList.remove('p3-img'); }
    });
    return ok;
  };
  const watch = () => {
    let sizes = notes.map((n) => `${n.offsetWidth}x${n.offsetHeight}`), frame = 0;
    const again = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => { if (section.isConnected) bakeAll(true); });
    };
    const resized = new ResizeObserver(() => {
      const now = notes.map((n) => `${n.offsetWidth}x${n.offsetHeight}`);
      if (now.join() !== sizes.join()) { sizes = now; again(); }
    });
    for (const n of notes) resized.observe(n);
    const themed = new MutationObserver(again);
    themed.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] });
    if (document.body) themed.observe(document.body, { attributes: true, attributeFilter: ['data-theme'] });
    ctx.onDispose?.(() => { resized.disconnect(); themed.disconnect(); cancelAnimationFrame(frame); });
  };
  const timer = setTimeout(() => {
    // 마지막 모습과 구운 그림이 같아서 겹쳐 바꿔도 티가 안 나요
    if (bakeAll(false)) watch();
    section.classList.add('p3-done');
    setTimeout(() => handle?.remove(), 200);
  }, (notes.length - 1) * STEP + 1150);
  ctx.onDispose?.(() => clearTimeout(timer));
  section.classList.add('p3');
  handle = play3d(landSheets({ items }), frameOf(grid, { l: 50, r: 50, t: 60, b: 60 }, clipOf(ctx)), () => {
    handle = null;
    clearTimeout(timer);
    section.classList.remove('p3', 'p3-done');
  });
  if (!handle) { clearTimeout(timer); section.classList.remove('p3'); }
}

// ─────────────────────────── 안내문·벽보 ───────────────────────────

/** 강조: *별표로 감싼 글*은 붉은 잉크. 별표가 없고 「주의:」「절대」「경고」가 든 줄은 줄 전체 */
const WARN_WORDS = /주의\s*[:：]|절대|경고\s*[:：]/;

function posterLine(text) {
  const parts = text.split(/\*([^*]+)\*/);
  if (parts.length > 1) return parts.map((s, i) => (i % 2 ? el('span', { class: 'ps-red', text: s }) : s)).filter((s) => s !== '');
  return [WARN_WORDS.test(text) ? el('span', { class: 'ps-red', text }) : text];
}

export function drawPoster(block, ctx) {
  const lines = Array.isArray(block.lines) ? block.lines.map((s) => ctx.text(s)) : [];
  const label = block.label || '안내문';
  // 줄이 "1." "2)"로 시작하면 번호 목록, 아니면 그냥 문단
  const body = [];
  let list = null;
  for (const line of lines) {
    const m = line.match(/^(\d{1,2})[.)]\s*(.*)$/);
    if (m) {
      if (!list) body.push(list = el('ol', { class: 'ps-list' }));
      list.append(el('li', {}, el('span', { class: 'ps-num', text: `${m[1]}.` }), el('span', { class: 'ps-text' }, posterLine(m[2]))));
    } else {
      list = null;
      body.push(el('p', { class: 'ps-p' }, posterLine(line)));
    }
  }
  const share = ctx.posterShare?.(block) ?? null;
  share?.setAttribute('data-p3-skip', '');
  const old = block.style === 'old';
  const poster = el('section', { class: `b-poster ps-${old ? 'old' : 'clean'}${ctx.instant ? '' : ' enter'}`, 'aria-label': `${label}${block.title ? `: ${ctx.text(block.title)}` : ''}` },
    el('header', { class: 'ps-head' },
      el('p', { class: 'ps-label', text: `[${label}]` }),
      block.title ? el('h3', { class: 'ps-title', text: ctx.text(block.title) }) : null,
    ),
    body.length ? el('div', { class: 'ps-body' }, body) : null,
    share,
  );
  ctx.append(poster);
  if (paper3dOk(ctx) && hold3d(poster)) afterFonts(() => slapPoster(poster, old, ctx), poster);
}

/**
 * 진짜 종이처럼: 벽보를 벽에 탁 붙이고 테이프를 붙여요. 종이는 살짝 울어 있고(낡은 건 더), 아래쪽은 조금 들려 그림자가 져요.
 * 다 붙은 모습은 구워 그 자리에 둬요 (글자는 DOM에 그대로).
 */
function slapPoster(poster, old, ctx) {
  if (!poster.isConnected || !paper3dOk(ctx)) return release3d(poster);
  const W = poster.offsetWidth, H = poster.offsetHeight;
  // CSS 테이프(::before, ::after) 자리 그대로: 가운데 좌표(비율)·크기(px)·기울기(도)
  const tapes = old
    ? [{ x: 0, y: 0.5 - 10 / H, w: 70, h: 20, rot: -2 }]
    : [{ x: 17 / W - 0.5, y: 0.5 - 1 / H, w: 62, h: 22, rot: -38 }, { x: 0.5 - 17 / W, y: 0.5 - 1 / H, w: 62, h: 22, rot: 38 }];
  const oldPaper = old ? getComputedStyle(document.body).getPropertyValue('--color-poster-old-paper').trim() : '';
  const item = { el: poster, front: paintDom(poster, { flat: true, paper: oldPaper || undefined }), tapeColor: old ? '--color-poster-old-tape' : '--color-poster-tape', tilt: tiltOf(poster), pin: false, tapes, curl: 0.1, cockle: old ? 1.8 : 0.7, shadow: old ? '--color-poster-old-shadow' : '--color-poster-shadow', blur: 12 };
  let handle = null;
  const timer = setTimeout(() => {
    const layer = el('span', { class: 'p3-layer', 'aria-hidden': 'true' });
    poster.append(layer);
    if (bakeLayer(poster, layer, landSheets({ items: [{ ...item, tilt: 0 }], bake: true, margin: 36 }), 36)) poster.classList.add('p3-img');
    else layer.remove();
    poster.classList.add('p3-done');
    setTimeout(() => handle?.remove(), 200);
  }, 1150);
  ctx.onDispose?.(() => clearTimeout(timer));
  handle = play3d(landSheets({ items: [item] }), frameOf(poster, { l: 60, r: 60, t: 60, b: 70 }, clipOf(ctx)), () => {
    handle = null;
    clearTimeout(timer);
    poster.classList.remove('p3', 'p3-done');
  });
  if (!handle) { clearTimeout(timer); poster.classList.remove('p3'); }
}

// ─────────────────────────── 말풍선 (중고거래·DM 공통) ───────────────────────────

async function bubbles(block, ctx, list, { other, onEach }) {
  for (const m of Array.isArray(block.messages) ? block.messages : []) {
    const mine = m.from === 'me';
    if (!ctx.instant) {
      const len = (m.text ?? '').length;
      await ctx.wait(mine ? 450 : Math.min(500 + len * 40, 1800));
    }
    const content = m.photo !== undefined
      ? el('span', { class: 'sc-photo', role: 'img', 'aria-label': `사진: ${ctx.text(m.photo)}` }, el('span', { class: 'sc-photo-cap', text: ctx.text(m.photo) }))
      : el('span', { class: 'sc-bubble', text: ctx.text(m.text ?? '') });
    const row = el('div', { class: `sc-row${mine ? ' mine' : ''}${ctx.instant || ctx.reduceMotion ? '' : ' pop'}` },
      mine ? null : el('span', { class: 'sc-avatar', 'aria-hidden': 'true', text: Array.from(other)[0] ?? '?' }),
      el('span', { class: 'sc-wrap' }, content, m.heart ? el('span', { class: 'sc-heart', 'aria-label': '하트', text: '♥' }) : null),
    );
    list.append(row);
    onEach?.(row, m);
    ctx.scroll();
  }
}

// ─────────────────────────── 중고거래 ───────────────────────────

const MARKET_STATUS = { selling: '판매중', reserved: '예약중', sold: '거래완료' };

export async function drawMarket(block, ctx) {
  const firstOther = (block.messages ?? []).find((m) => m.from !== 'me')?.from;
  const other = firstOther ? ctx.character(firstOther).name : '상대';
  const item = block.item ?? {};
  const list = el('div', { class: 'sc-list' });
  const section = el('section', { class: `b-market${ctx.instant ? '' : ' enter'}`, 'aria-label': `중고거래 채팅: ${ctx.text(block.app || '')}` },
    el('div', { class: 'mk-head' },
      el('b', { text: other }),
      block.manner ? el('span', { class: 'mk-manner', text: `매너 ${ctx.text(block.manner)}°` }) : null,
      el('span', { class: 'mk-app', text: ctx.text(block.app || '') }),
    ),
    item.name ? el('div', { class: 'mk-item' },
      el('span', { class: 'mk-thumb', 'aria-hidden': 'true' }),
      el('div', { class: 'mk-info' },
        el('span', { class: `mk-status mk-${item.status}`, text: MARKET_STATUS[item.status] ?? '판매중' }),
        el('b', { text: ctx.text(item.name) }),
        el('span', { class: 'mk-price', text: [ctx.text(item.price || ''), ctx.text(item.place || '')].filter(Boolean).join(' · ') }),
      ),
    ) : null,
    list,
  );
  ctx.append(section);
  await bubbles(block, ctx, list, { other });
  if (block.meet) {
    if (!ctx.instant) await ctx.wait(500);
    list.append(el('div', { class: `mk-meet${ctx.instant || ctx.reduceMotion ? '' : ' pop'}` },
      icon(['M4 6h16v14H4z', 'M4 10h16', 'M8 3v4', 'M16 3v4']),
      el('span', {}, el('b', { text: '약속 잡기' }), el('span', { text: ctx.text(block.meet) })),
    ));
    ctx.scroll();
  }
}

// ─────────────────────────── DM ───────────────────────────

export async function drawDm(block, ctx) {
  const account = ctx.text(block.account || '');
  const list = el('div', { class: 'sc-list' });
  ctx.append(applyPaint(el('section', { class: `b-dm${ctx.instant ? '' : ' enter'}`, 'aria-label': `DM: ${account}` },
    el('div', { class: 'dm-head' },
      el('span', { class: 'dm-ring', 'aria-hidden': 'true' }, el('span', { text: Array.from(account)[0] ?? '?' })),
      el('span', { class: 'dm-who' }, el('b', { text: account }), el('small', { text: '활동 중' })),
    ),
    list,
    el('div', { class: 'dm-input', 'aria-hidden': 'true', text: '메시지 보내기…' }),
  ), 'dm', block.paint));
  await bubbles(block, ctx, list, { other: account });
  if (block.seen) {
    if (!ctx.instant) await ctx.wait(700);
    list.append(el('small', { class: 'dm-seen', text: '읽음' }));
    ctx.scroll();
  }
}

// ─────────────────────────── 배달 ───────────────────────────

const DELIVERY_TITLES = ['주문을 접수했어요', '맛있게 조리 중이에요', '배달 출발했어요', '배달 완료! 맛있게 드세요'];

export function drawDelivery(block, ctx, { previewStep, onStep } = {}) {
  const last = DELIVERY_STEPS.length - 1;
  let step = previewStep ?? (ctx.instant ? last : Math.min(block.step ?? 0, last));
  const items = Array.isArray(block.items) ? block.items : [];
  const total = items.reduce((n, it) => n + it.qty * it.price, 0) + (block.fee ?? 0);

  const title = el('b', { class: 'dv-title' });
  const steps = DELIVERY_STEPS.map((label) => el('li', {}, el('span', { class: 'dv-dot', 'aria-hidden': 'true' }), el('span', { text: label })));
  const track = el('ol', { class: 'dv-steps' }, steps);
  const rider = block.rider ? el('p', { class: 'dv-rider', hidden: true }, el('b', { text: '라이더 메모 ' }), ctx.text(block.rider)) : null;
  const button = el('button', { class: 'bd-refresh', type: 'button', onclick: () => {
    if (step < last) step += 1;
    onStep?.(step);
    paint();
    ctx.scroll();
  } }, icon(REFRESH_ICON, 16), '새로고침');

  function paint() {
    title.textContent = DELIVERY_TITLES[step];
    track.style.setProperty('--dv-progress', String(step / last));
    steps.forEach((li, i) => {
      li.className = i < step ? 'done' : i === step ? 'now' : '';
      if (i === step) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });
    if (rider) rider.hidden = step < last;
    button.disabled = step >= last;
  }

  ctx.append(el('section', { class: `b-delivery${ctx.instant ? '' : ' enter'}`, 'aria-label': `배달 주문: ${ctx.text(block.app || '')}` },
    el('div', { class: 'dv-top' },
      el('span', { class: 'dv-app', text: ctx.text(block.app || '') }),
      title,
      block.eta ? el('span', { class: 'dv-eta', text: `도착 예정 ${ctx.text(block.eta)}` }) : null,
    ),
    track,
    el('div', { class: 'dv-order' },
      block.store ? el('b', { text: ctx.text(block.store) }) : null,
      items.map((it) => el('div', { class: 'dv-line' }, el('span', { text: `${ctx.text(it.name)} × ${it.qty}` }), el('span', { text: wonText(it.qty * it.price) }))),
      block.fee ? el('div', { class: 'dv-line soft' }, el('span', { text: '배달팁' }), el('span', { text: wonText(block.fee) })) : null,
      el('div', { class: 'dv-line total' }, el('span', { text: '합계' }), el('span', { text: wonText(total) })),
    ),
    block.request ? el('p', { class: 'dv-request' }, el('b', { text: '요청사항 ' }), ctx.text(block.request)) : null,
    rider,
    el('div', { class: 'bd-foot' }, button),
  ));
  paint();
}
