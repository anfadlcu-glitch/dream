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
 * 앱 이름·모양은 실제 서비스를 흉내 내지 않은 가상의 앱이에요 (상표·로고 없음).
 * 글은 전부 textContent로만 넣어요.
 */
import { el } from '../dom.js';
import { ensureReaderFont } from '../font-options.js';
import { DELIVERY_STEPS } from '../../engine/story.js';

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

// ─────────────────────────── 게시판 ───────────────────────────

export function drawBoard(block, ctx) {
  const school = block.style === 'school';
  const pages = Array.isArray(block.pages) && block.pages.length ? block.pages : [{ comments: [] }];
  const me = ctx.character('me').name;
  let shown = ctx.instant ? pages.length : 1; // 불러오기·다시 그리기에서는 다 올라온 상태
  let views = block.views ?? (school ? 120 : 0);
  const list = el('ul', { class: 'bd-comments', 'aria-live': 'polite' });
  const countText = el('span', {});
  const viewText = el('span', {});
  const status = el('span', { class: 'bd-status', 'aria-live': 'polite' });

  const commentName = (c) => {
    if (c.me) return school ? me : '익명(나)';
    if (c.op) return school ? (block.author || '작성자') : '익명(글쓴이)';
    return ctx.text(c.name);
  };
  const commentNode = (c, fresh) => el('li', { class: `bd-c${c.reply ? ' reply' : ''}${c.op ? ' op' : ''}${c.me ? ' me' : ''}${c.deleted ? ' deleted' : ''}${fresh && !ctx.reduceMotion ? ' new' : ''}` },
    el('div', { class: 'bd-c-head' },
      el('span', { class: 'bd-c-name', text: `${c.reply ? 'ㄴ ' : ''}${commentName(c)}` }),
      fresh ? el('span', { class: 'bd-c-time', text: '방금' }) : null),
    el('p', { class: 'bd-c-text', text: c.deleted ? '삭제된 댓글입니다.' : ctx.text(c.text) }),
  );
  const total = () => pages.slice(0, shown).reduce((n, p) => n + (p.comments?.length ?? 0), 0);
  const refreshCounts = () => {
    countText.textContent = `댓글 ${total()}`;
    viewText.textContent = school || block.views !== undefined ? `조회 ${views.toLocaleString('ko-KR')}` : '';
  };

  for (const page of pages.slice(0, shown)) for (const c of page.comments ?? []) list.append(commentNode(c, false));
  refreshCounts();

  let timer = 0;
  const reveal = () => {
    clearTimeout(timer);
    if (!section.isConnected && shown > 1) return;
    if (shown >= pages.length) {
      views += 1;
      refreshCounts();
      status.textContent = '새 댓글이 없어요';
      return;
    }
    const page = pages[shown];
    shown += 1;
    views += 1 + Math.floor(Math.random() * 3);
    for (const c of page.comments ?? []) list.append(commentNode(c, true));
    status.textContent = `새 댓글 ${page.comments?.length ?? 0}개`;
    refreshCounts();
    ctx.scroll();
    scheduleAuto();
  };
  const scheduleAuto = () => {
    const next = pages[shown];
    if (!ctx.instant && next?.auto) timer = window.setTimeout(reveal, next.auto);
  };

  const refresh = pages.length > 1
    ? el('button', { class: 'bd-refresh', type: 'button', onclick: reveal }, icon(REFRESH_ICON, 16), '새로고침')
    : null;

  const head = school
    ? el('div', { class: 'bd-head' }, icon(['M3 10l9-6 9 6', 'M5 10v9h14v-9', 'M10 19v-5h4v5']), el('b', { text: ctx.text(block.name || '자유게시판') }))
    : el('div', { class: 'bd-head' }, el('b', { text: ctx.text(block.name || '익명게시판') }), el('span', { text: '익명게시판' }));

  const section = el('section', { class: `b-board bd-${school ? 'school' : 'anon'}${ctx.instant ? '' : ' enter'}`, 'aria-label': school ? '학교 게시판' : '익명 게시판' },
    head,
    el('article', { class: 'bd-post' },
      el('div', { class: 'bd-author' },
        school ? null : el('span', { class: 'bd-avatar', 'aria-hidden': 'true', text: '?' }),
        el('b', { text: school ? ctx.text(block.author || '작성자') : '익명' }),
      ),
      block.title ? el('h3', { class: 'bd-title', text: ctx.text(block.title) }) : null,
      block.body ? el('p', { class: 'bd-body', text: ctx.text(block.body) }) : null,
      el('div', { class: 'bd-meta' }, block.likes !== undefined ? el('span', { text: `공감 ${block.likes}` }) : null, countText, viewText),
    ),
    list,
    refresh ? el('div', { class: 'bd-foot' }, refresh, status) : null,
  );
  ctx.append(section);
  scheduleAuto();
}

// ─────────────────────────── 포스트잇 ───────────────────────────

export async function drawPostit(block, ctx) {
  const notes = Array.isArray(block.notes) ? block.notes : [];
  // 꾸민 메모가 여러 장이면 휴대폰에서는 세로로 붙여 읽기 좋게 표시해요.
  const authored = notes.some((note) => note.font || note.ink || note.tilt || note.label || note.align);
  const grid = el('div', { class: `pi-grid${notes.length === 1 ? ' single' : ''}${authored ? ' has-appearance' : ''}` });
  ctx.append(el('section', { class: `b-postit${ctx.instant ? '' : ' enter'}`, 'aria-label': `포스트잇${block.name ? `: ${ctx.text(block.name)}` : ''}` },
    block.name ? el('p', { class: 'pi-name', text: ctx.text(block.name) }) : null,
    grid,
  ));
  for (const note of notes) {
    if (!ctx.instant && !ctx.skipping?.()) await ctx.wait(ctx.reduceMotion ? 120 : 380);
    if (note.font) ensureReaderFont(note.font);
    grid.append(el('p', {
      class: `pi-note pi-${note.color}${ctx.instant || ctx.reduceMotion ? '' : ' stick'}`,
      'data-note-font': note.font, 'data-note-ink': note.ink, 'data-note-tilt': note.tilt, 'data-note-align': note.align,
    }, note.label ? el('span', { class: 'pi-label', text: ctx.text(note.label) }) : null, ctx.text(note.text)));
    ctx.scroll();
  }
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
  ctx.append(el('section', { class: `b-poster ps-${block.style === 'old' ? 'old' : 'clean'}${ctx.instant ? '' : ' enter'}`, 'aria-label': `${label}${block.title ? `: ${ctx.text(block.title)}` : ''}` },
    el('header', { class: 'ps-head' },
      el('p', { class: 'ps-label', text: `[${label}]` }),
      block.title ? el('h3', { class: 'ps-title', text: ctx.text(block.title) }) : null,
    ),
    body.length ? el('div', { class: 'ps-body' }, body) : null,
    ctx.posterShare?.(block) ?? null,
  ));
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
  ctx.append(el('section', { class: `b-dm${ctx.instant ? '' : ' enter'}`, 'aria-label': `DM: ${account}` },
    el('div', { class: 'dm-head' },
      el('span', { class: 'dm-ring', 'aria-hidden': 'true' }, el('span', { text: Array.from(account)[0] ?? '?' })),
      el('span', { class: 'dm-who' }, el('b', { text: account }), el('small', { text: '활동 중' })),
    ),
    list,
    el('div', { class: 'dm-input', 'aria-hidden': 'true', text: '메시지 보내기…' }),
  ));
  await bubbles(block, ctx, list, { other: account });
  if (block.seen) {
    if (!ctx.instant) await ctx.wait(700);
    list.append(el('small', { class: 'dm-seen', text: '읽음' }));
    ctx.scroll();
  }
}

// ─────────────────────────── 배달 ───────────────────────────

const DELIVERY_TITLES = ['주문을 접수했어요', '맛있게 조리 중이에요', '배달 출발했어요', '배달 완료! 맛있게 드세요'];

export function drawDelivery(block, ctx) {
  const last = DELIVERY_STEPS.length - 1;
  let step = ctx.instant ? last : Math.min(block.step ?? 0, last);
  const items = Array.isArray(block.items) ? block.items : [];
  const total = items.reduce((n, it) => n + it.qty * it.price, 0) + (block.fee ?? 0);

  const title = el('b', { class: 'dv-title' });
  const steps = DELIVERY_STEPS.map((label) => el('li', {}, el('span', { class: 'dv-dot', 'aria-hidden': 'true' }), el('span', { text: label })));
  const track = el('ol', { class: 'dv-steps' }, steps);
  const rider = block.rider ? el('p', { class: 'dv-rider', hidden: true }, el('b', { text: '라이더 메모 ' }), ctx.text(block.rider)) : null;
  const button = el('button', { class: 'bd-refresh', type: 'button', onclick: () => {
    if (step < last) step += 1;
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
