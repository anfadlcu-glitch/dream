/**
 * 여권 도장: 책상 위로 여권이 떠오름 → 표지가 열림 → 비자 면에 도장 쾅 (흔들림·잉크 번짐)
 * → 비자 카드가 미끄러져 나옴 (기울이면 홀로그램) → 색종이
 * { type: 'passport', cover, head, body, stamp, visa, mrz, tap, confetti }  (engine/passport.js)
 * tap: true면 독자가 도장 칸을 눌러야 찍혀요. 바로 그리기(instant)·움직임 줄이기면 찍힌 모습으로.
 */
import { el } from '../dom.js';
import { applyPaint } from '../block-paint.js?v=ppr1';
import { fillRich, typeRich } from '../styled-text.js?v=ppr1';
import { stampDate } from '../../engine/passport.js?v=pp3';

const CONFETTI = 36;

/** 여권 한 권 (편집기 미리보기도 같이 써요) */
export function passportNode(block, { text = (t) => t, typers } = {}) {
  const c = block.cover, st = block.stamp, v = block.visa;
  const cover = el('div', { class: 'pp-cover', 'aria-hidden': 'true' },
    el('div', { class: 'pp-cf' },
      el('div', { class: 'pp-emb' }),
      el('p', { class: 'pp-cko', text: c.country }),
      el('p', { class: 'pp-cen', text: c.countryEn }),
      el('p', { class: 'pp-title' }, c.title, el('br'), el('span', { text: c.titleEn })),
      el('div', { class: 'pp-chip' }),
      el('i', { class: 'pp-foil' })),
    el('div', { class: 'pp-cb' }));
  const body = block.body ? fillRich(el('p', { class: 'pp-body' }), block.body, text, typers) : null;
  const stamp = el('div', { class: `pp-stamp c-${st.color}`, vars: { '--n': String(Math.max(6, Array.from(st.word).length)) } },
    st.top ? el('small', { text: st.top }) : null,
    el('b', { text: st.word }),
    el('span', { text: stampDate(st.date) }),
    st.bottom ? el('small', { text: st.bottom }) : null);
  const zone = el('div', { class: 'pp-zone' }, el('div', { class: 'pp-ink' }), el('div', { class: 'pp-slot', 'aria-hidden': 'true' }), stamp,
    el('span', { class: 'pp-tap', text: '탭해서 도장 찍기' }));
  const visa = v.on ? el('div', { class: `pp-visa v-${v.color}` },
    el('i', { class: 'pp-holo' }),
    el('div', { class: 'pp-vh' }, el('span', { text: v.label }), el('span', { text: v.code })),
    v.title ? el('b', { text: v.title }) : null,
    v.sub ? el('p', { text: v.sub }) : null,
    ...v.rows.map((r) => el('div', { class: 'pp-vrow' }, el('span', { text: r.k }), el('span', { text: r.v })))) : null;
  const page = el('div', { class: 'pp-pg' },
    el('div', { class: 'pp-pgh' }, el('span', { text: block.head[0] }), el('span', { text: block.head[1] })),
    body, zone, visa,
    block.mrz ? el('p', { class: 'pp-mrz', text: block.mrz }) : null);
  const book = el('div', { class: 'pp-book' }, cover, el('div', { class: 'pp-edge' }), page);
  return { book, zone, visa, stamp };
}

export function drawPassport(block, ctx) {
  const still = Boolean(ctx.instant || ctx.reduceMotion);
  const typers = still ? undefined : [];
  const { book, zone, visa } = passportNode(block, { text: ctx.text, typers });
  const conf = block.confetti && !still ? el('div', { class: 'pp-conf', 'aria-hidden': 'true' },
    ...Array.from({ length: CONFETTI }, (_, i) => el('i', { class: `k${i % 5}`, vars: {
      '--x': `${Math.round(Math.random() * 100)}%`, '--d': `${(0.9 + Math.random() * 0.6).toFixed(2)}s`,
      '--t': `${(2.2 + Math.random() * 1.6).toFixed(2)}s`, '--r': `${Math.round(Math.random() * 360)}deg` } }))) : null;
  const replay = el('button', { type: 'button', class: 'pp-replay', text: '↺ 다시 보기', hidden: true });
  const root = el('section', { class: 'b-passport', 'aria-label': `여권 도장: ${block.stamp.word}` },
    el('div', { class: 'pp-desk' }, book), conf, replay);
  /** @type {number[]} */
  const timers = [];
  const later = (fn, ms) => timers.push(window.setTimeout(fn, ms));
  let slammed = false;

  const slam = () => {
    if (slammed) return;
    slammed = true;
    root.classList.add('is-slam');
    zone.removeAttribute('role');
    zone.removeAttribute('tabindex');
    zone.removeAttribute('aria-label');
    if (!still) ctx.vibrate?.([40]);
    later(() => { replay.hidden = still; }, still ? 0 : 2200);
  };
  const play = () => {
    timers.splice(0).forEach((t) => clearTimeout(t));
    slammed = false;
    replay.hidden = true;
    root.classList.remove('is-slam', 'is-open', 'is-rising', 'is-ready');
    if (still) {
      root.classList.add('is-open', 'is-still');
      if (block.tap) armTap(); else slam();
      return;
    }
    void root.offsetWidth; // 애니메이션 처음부터
    root.classList.add('is-rising');
    later(() => root.classList.add('is-open'), 1000);
    later(() => {
      root.classList.add('is-ready');
      if (typers?.length) typeRich(typers.splice(0), ctx);
      if (block.tap) armTap(); else later(slam, 350);
    }, 2500);
  };
  const armTap = () => {
    zone.setAttribute('role', 'button');
    zone.setAttribute('tabindex', '0');
    zone.setAttribute('aria-label', '도장 찍기');
    root.classList.add('is-ready', 'is-tap');
  };
  zone.addEventListener('click', (e) => { if (block.tap && !slammed && root.classList.contains('is-ready')) { e.stopPropagation(); slam(); } });
  zone.addEventListener('keydown', (e) => {
    if (block.tap && !slammed && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); slam(); }
  });
  replay.addEventListener('click', (e) => { e.stopPropagation(); play(); });
  // 비자 카드: 손가락·마우스 따라 살짝 기울고 홀로그램이 움직여요
  if (visa && !still) {
    root.addEventListener('pointermove', (e) => {
      if (!slammed) return;
      const r = visa.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      visa.style.setProperty('--rx', `${(Math.max(-1, Math.min(1, py)) * -12).toFixed(1)}deg`);
      visa.style.setProperty('--ry', `${(Math.max(-1, Math.min(1, px)) * 16).toFixed(1)}deg`);
      visa.style.setProperty('--hx', `${Math.round(px * 100 + 50)}%`);
    });
  }
  ctx.append(applyPaint(root, 'passport', block.paint));
  ctx.onDispose?.(() => timers.forEach((t) => clearTimeout(t)));
  play();
}
