/**
 * 카운트다운: 큰 디지털 숫자
 * { type: 'countdown', label?: '폭발까지', time: '00:10:00' | '03:00' | 'D-3', ticking?: true }
 * ticking이면 실제로 1초씩 줄어들어요 (연출용. 0이 돼도 이야기는 독자가 탭해야 넘어가요)
 * '연출 효과 끄기'를 켜면 멈춰 있어요.
 */
import { el } from '../dom.js';

/** "01:02:03" → 3723초, "02:03" → 123초. 다른 모양이면 null */
export function parseClock(text) {
  const m = /^(?:(\d{1,3}):)?(\d{1,2}):(\d{2})$/.exec(String(text ?? '').trim());
  if (!m) return null;
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}
export function formatClock(seconds, withHours) {
  const pad = (n) => String(n).padStart(2, '0');
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return withHours ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function drawCountdown(block, ctx) {
  const raw = ctx.text(block.time ?? '');
  const digits = el('strong', { class: 'cd-digits', text: raw || '00:00' });
  const box = el('section', { class: `b-countdown${ctx.instant ? '' : ' enter'}`, role: 'timer', 'aria-label': block.label ? ctx.text(block.label) : '남은 시간' },
    block.label ? el('span', { class: 'cd-label', text: ctx.text(block.label) }) : null,
    digits,
  );
  ctx.append(box);

  let left = parseClock(raw);
  if (!block.ticking || left === null || ctx.instant || ctx.reduceMotion) return;
  const withHours = raw.split(':').length === 3;
  box.classList.add('ticking');
  const tick = setInterval(() => {
    if (!box.isConnected || left <= 0) {
      clearInterval(tick);
      box.classList.remove('ticking');
      if (left <= 0) box.classList.add('zero');
      return;
    }
    left -= 1;
    digits.textContent = formatClock(left, withHours);
  }, 1000);
}
