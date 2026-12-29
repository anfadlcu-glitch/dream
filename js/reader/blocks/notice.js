// 편집 원고의 [공지]: 잠깐 화면 위에 표시되거나, 글 사이에 기록되는 공지.
import { el } from '../dom.js';
import { applyPaint } from '../block-paint.js?v=ppr1';
import { showDisasterAlarm, alarmKind } from './disaster-alarm.js?v=ppr1';
import { DISASTER_KIND_NAMES } from '../../engine/disaster-alert.js?v=ntc1';
import { drawQuestLook } from './quest-notice.js?v=stg10';

const NS = 'http://www.w3.org/2000/svg';
export const BELL_ICON = 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0';
export function outlineIcon(pathData, className = 'notice-svg') {
  const icon = document.createElementNS(NS, 'svg');
  icon.setAttribute('class', className);
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', pathData);
  icon.append(path);
  return icon;
}

function transient(style, label, text, ctx) {
  if (ctx.instant) return;
  ctx.stage.querySelector(`[data-notice="${style}"]`)?.remove();
  const dock = el('aside', {
    class: `notice-float notice-${style}${ctx.insideScroller ? ' in-preview' : ''}${ctx.reduceMotion ? ' still' : ''}`,
    'data-notice': style,
    'aria-live': 'polite',
  });
  let expiry;
  let leaving = false;
  const close = () => {
    if (leaving || !dock.isConnected) return;
    leaving = true;
    clearTimeout(expiry);
    if (ctx.reduceMotion) dock.remove();
    else {
      dock.classList.add('leaving');
      setTimeout(() => dock.remove(), 240);
    }
  };
  if (style === 'push') {
    dock.append(el('button', { class: 'notice-banner', type: 'button', onclick: close, title: '알림 닫기' },
      el('span', { class: 'notice-banner-head' },
        outlineIcon(BELL_ICON),
        el('strong', { text: label || '알림' }),
        el('small', { text: '방금 전' })),
      el('span', { class: 'notice-banner-text', text }),
      el('span', { class: 'notice-sr', text: '누르면 닫기' }),
    ));
    ctx.stage.prepend(dock);
  } else {
    dock.append(el('p', { class: 'notice-pill', role: 'status' },
      el('span', { class: 'notice-kicker', text: 'SYSTEM //' }), text));
    ctx.stage.append(dock);
  }
  ctx.playOnce?.();
  expiry = setTimeout(close, style === 'push' ? 3500 : 2500);
}

export function drawNotice(block, ctx) {
  const text = ctx.text(block.text ?? '');
  const label = ctx.text(block.label ?? '');
  if (block.style === 'push' || block.style === 'toast') return transient(block.style, label, text, ctx);
  if (block.style === 'quest' && ['holo', 'cinema', 'comic'].includes(block.look)) return drawQuestLook(block, ctx);

  const box = el('section', { class: `notice-card notice-${block.style}`, 'aria-label': {
    widget: '시간 위젯', disaster: '긴급재난문자', quest: '퀘스트',
  }[block.style] });
  if (block.style === 'widget') {
    box.append(el('time', { class: 'notice-time', datetime: label, text: label }), el('p', { text }));
  } else if (block.style === 'disaster') {
    box.append(
      el('header', { class: 'notice-kicker' },
        el('strong', { text: `[${DISASTER_KIND_NAMES[alarmKind(block)]}]` }), el('span', { text: label })),
      el('p', { text }));
  } else if (block.style === 'quest') {
    box.append(
      el('p', { class: 'notice-kicker', text: 'QUEST // ACTIVE' }),
      el('header', { class: 'notice-quest-title' },
        outlineIcon('M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z', 'notice-svg notice-check'),
        el('strong', { text: label })),
      el('p', { class: 'notice-quest-detail', text }));
  }
  ctx.append(applyPaint(box, block.style, block.paint));
  if (block.style === 'disaster' && block.look === 'alarm') showDisasterAlarm(block, ctx);
}
