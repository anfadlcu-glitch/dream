/**
 * 휴대폰 알림: 화면 위에서 배너가 내려왔다 올라가고, 본문에는 작은 알림 카드가 남아요
 * { type: 'notify', app: '메시지', from: 'haru', title?, text, time? }
 */
import { el } from '../dom.js';

const APP_ICONS = { 메시지: '💬', 전화: '📞', 메일: '✉', 일정: '📅', 알람: '⏰', 뉴스: '📰', SNS: '📱', 은행: '💳', 날씨: '☂' };

function kakaoIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  for (const [key, value] of Object.entries({ class: 'n-icon', 'aria-hidden': 'true', viewBox: '0 0 20 20', width: '20', height: '20' })) svg.setAttribute(key, value);
  const base = document.createElementNS(ns, 'rect');
  for (const [key, value] of Object.entries({ width: '20', height: '20', rx: '5', fill: '#FAE100' })) base.setAttribute(key, value);
  const bubble = document.createElementNS(ns, 'path');
  bubble.setAttribute('d', 'M10 4.8c-3.7 0-6.4 2.1-6.4 4.8 0 1.7 1.1 3.1 2.8 4l-.6 2.1 3-1.6c.4.1.8.1 1.2.1 3.7 0 6.4-2.1 6.4-4.6S13.7 4.8 10 4.8Z');
  bubble.setAttribute('fill', '#2B2423');
  svg.append(base, bubble);
  return svg;
}

export function drawNotify(block, ctx) {
  const app = ctx.text(block.app || '메시지');
  const sender = block.from ? ctx.character(block.from).name : '';
  const title = block.title ? ctx.text(block.title) : sender;
  const card = () => el('div', { class: 'n-card' },
    el('div', { class: 'n-head' },
      ['카톡', '카카오톡'].includes(app) ? kakaoIcon() : el('span', { class: 'n-icon', 'aria-hidden': 'true', text: APP_ICONS[app] ?? '🔔' }),
      el('span', { class: 'n-app', text: app }),
      el('span', { class: 'n-time', text: block.time ? ctx.text(block.time) : '지금' }),
    ),
    title ? el('strong', { class: 'n-title', text: title }) : null,
    el('p', { class: 'n-text', text: ctx.text(block.text ?? '') }),
  );
  const still = ctx.instant || ctx.reduceMotion;
  ctx.append(el('section', { class: `b-notify${still ? '' : ' n-pop'}`, 'aria-label': `${app} 알림` }, card()));
  if (still) return;
  const banner = el('div', { class: 'n-banner', 'aria-hidden': 'true' }, card());
  document.body.append(banner);
  const timeout = setTimeout(() => { banner.remove(); off?.(); }, 2600);
  const off = ctx.onDispose?.(() => { clearTimeout(timeout); banner.remove(); });
}
