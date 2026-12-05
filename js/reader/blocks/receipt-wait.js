// 내가 보낸 마지막 한 줄. 숫자 ‘1’이 사라지는 것 자체가 장면의 단서입니다.
import { el } from '../dom.js';

const MIN_MS = 1000;
const MAX_MS = 8000;
const DEFAULT_MS = 2500;

export function receiptWaitDelay(ms, ctx = {}) {
  if (ctx.instant || ctx.reduceMotion || ctx.noTimer || ctx.readAll || ctx.skipping?.()) return 0;
  const delay = typeof ms === 'number' && Number.isFinite(ms) ? Math.round(ms) : DEFAULT_MS;
  return Math.min(MAX_MS, Math.max(MIN_MS, delay));
}

export function drawReceiptWait(block, ctx) {
  const delay = receiptWaitDelay(block.ms, ctx);
  let read = delay === 0;
  let picked = false;
  let timeout;
  const number = el('span', { class: 'receipt-wait-number', 'aria-hidden': 'true', text: '1', hidden: read });
  const status = el('span', {
    class: `receipt-wait-status${read ? '' : ' wait-sr'}`, role: 'status', 'aria-atomic': 'true',
    text: read ? '읽음' : '읽지 않음',
  });
  const fallback = ctx.instant ? null : el('button', {
    type: 'button', class: 'btn ghost receipt-wait-fallback', text: '기다리지 않고 확인', hidden: read,
  });
  const next = ctx.instant ? null : el('button', {
    type: 'button', class: 'btn primary receipt-wait-next', text: '계속 읽기', hidden: !read,
  });
  const card = el('section', { class: 'b-receipt-wait', 'aria-label': '보낸 메시지' },
    el('div', { class: 'receipt-wait-row' },
      el('div', { class: 'receipt-wait-mark' }, number, status),
      el('p', { class: 'receipt-wait-bubble', text: ctx.text(block.text ?? '') }),
    ),
    next ? el('div', { class: 'receipt-wait-actions' }, fallback, next) : null,
  );

  function reveal() {
    if (read || !card.isConnected) return;
    read = true;
    clearTimeout(timeout);
    number.hidden = true;
    status.classList.remove('wait-sr');
    status.textContent = '읽음';
    if (!next) return;
    next.hidden = false;
    // 먼저 초점을 옮긴 뒤 버튼을 숨겨 키보드 초점을 잃지 않아요.
    if (document.activeElement === fallback) next.focus({ preventScroll: true });
    fallback.hidden = true;
    ctx.scroll?.();
  }
  fallback?.addEventListener('click', reveal);
  next?.addEventListener('click', () => {
    if (!read || picked) return;
    picked = true;
    clearTimeout(timeout);
    next.hidden = true;
    ctx.onChoose(0);
  });
  ctx.append(card);
  if (delay > 0) {
    timeout = setTimeout(reveal, delay);
    // 리더가 정리 콜백을 주는 경우 화면을 나갈 때도 즉시 예약을 취소해요.
    ctx.onDispose?.(() => clearTimeout(timeout));
  }
  return 1;
}
