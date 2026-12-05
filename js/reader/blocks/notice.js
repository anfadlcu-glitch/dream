/**
 * 알림·공지 (라이트 에디토리얼): 상단 푸시 / 플로팅 토스트 / 시간 위젯
 * { type: 'notice', kind: 'push' | 'toast' | 'widget', text, app?, time? }
 * (기본 공지·긴급 경고는 시스템창 editorial 모양 → system.js)
 *
 * - push  : 화면 위에서 반투명 알림이 내려왔다가 3초 뒤(또는 탭하면) 사라져요. 본문에는 작은 기록이 남아요
 * - toast : 화면 아래에 먹색 캡슐 「SYSTEM // 내용」이 잠깐 떠요. 본문에는 옅은 한 줄이 남아요
 * - widget: 글 사이에 시각 | 상태 위젯 카드
 * 이모지·외부 그림 없이 글자와 선만 써요.
 */
import { el } from '../dom.js';

export const PUSH_MS = 3000;
export const TOAST_MS = 2600;
const LEAVE_MS = 240;

function pushCard(app, text) {
  return el('div', { class: 'nt-push-card' },
    el('div', { class: 'nt-push-head' },
      el('span', { class: 'nt-app-mark', 'aria-hidden': 'true', text: Array.from(app)[0] ?? '' }),
      el('span', { class: 'nt-app', text: app }),
      el('span', { class: 'nt-ago', text: '방금 전' }),
    ),
    el('p', { class: 'nt-push-text', text }),
  );
}

/** 화면에 잠깐 떴다 사라지는 것 (탭하면 바로 닫힘, 탭이 본문 넘기기로 새지 않게) */
function float(node, ms) {
  let gone = false;
  const leave = () => {
    if (gone) return;
    gone = true;
    node.classList.add('leaving');
    setTimeout(() => node.remove(), LEAVE_MS);
  };
  const stop = (e) => e.stopPropagation();
  node.addEventListener('pointerdown', stop);
  node.addEventListener('click', (e) => { stop(e); leave(); });
  document.body.append(node);
  setTimeout(leave, ms);
}

export function drawNotice(block, ctx) {
  const text = ctx.text(block.text ?? '');
  const kind = ['push', 'toast', 'widget'].includes(block.kind) ? block.kind : 'toast';

  if (kind === 'widget') {
    const time = block.time ? ctx.text(block.time) : '';
    ctx.append(el('section', { class: 'b-notice nt-widget', 'aria-label': time ? `${time} ${text}` : text },
      time ? el('span', { class: 'nt-time', text: time }) : null,
      time ? el('span', { class: 'nt-divider', 'aria-hidden': 'true' }) : null,
      el('p', { class: 'nt-status', text }),
    ));
    return;
  }

  if (kind === 'push') {
    const app = ctx.text(block.app || '알림');
    ctx.append(el('section', { class: 'b-notice nt-push', 'aria-label': `${app} 알림` }, pushCard(app, text)));
    if (!ctx.instant) float(el('div', { class: 'nt-push-banner', 'aria-hidden': 'true' }, pushCard(app, text)), PUSH_MS);
    return;
  }

  // toast
  ctx.append(el('p', { class: 'b-notice nt-toast-line', role: 'status' },
    el('span', { class: 'nt-tag', text: 'SYSTEM //' }), ` ${text}`));
  if (!ctx.instant) float(el('div', { class: 'nt-toast', 'aria-hidden': 'true' },
    el('span', { class: 'nt-tag', text: 'SYSTEM //' }), ` ${text}`), TOAST_MS);
}
