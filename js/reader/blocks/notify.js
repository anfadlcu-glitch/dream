/**
 * 휴대폰 알림: 화면 위에서 배너가 내려왔다 올라가고, 본문에는 작은 알림 카드가 남아요
 * { type: 'notify', app: '메시지', from: 'haru', title?, text, time? }
 */
import { el } from '../dom.js';

const APP_ICONS = { 메시지: '💬', 전화: '📞', 메일: '✉', 일정: '📅', 알람: '⏰', 뉴스: '📰', SNS: '📱', 은행: '💳', 날씨: '☂' };

export function drawNotify(block, ctx) {
  const app = ctx.text(block.app || '메시지');
  const sender = block.from ? ctx.character(block.from).name : '';
  const title = block.title ? ctx.text(block.title) : sender;
  const card = () => el('div', { class: 'n-card' },
    el('div', { class: 'n-head' },
      el('span', { class: 'n-icon', 'aria-hidden': 'true', text: APP_ICONS[app] ?? '🔔' }),
      el('span', { class: 'n-app', text: app }),
      el('span', { class: 'n-time', text: block.time ? ctx.text(block.time) : '지금' }),
    ),
    title ? el('strong', { class: 'n-title', text: title }) : null,
    el('p', { class: 'n-text', text: ctx.text(block.text ?? '') }),
  );
  ctx.append(el('section', { class: 'b-notify', 'aria-label': `${app} 알림` }, card()));
  if (ctx.instant || ctx.reduceMotion) return;
  const banner = el('div', { class: 'n-banner', 'aria-hidden': 'true' }, card());
  document.body.append(banner);
  setTimeout(() => banner.remove(), 2600);
}
