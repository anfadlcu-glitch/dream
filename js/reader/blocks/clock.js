// [시계]: 꺼진 폰을 한 번 누르면 시간을, 다시 누르면 본문을 보여 줍니다.
import { el } from '../dom.js';

const SLIDE_MS = 420;
const SWIPE_Y = 36;

export function drawClock(block, ctx) {
  const time = ctx.text(block.time);
  const date = block.date ? ctx.text(block.date) : '';
  const status = block.status ? ctx.text(block.status) : '';
  const details = [time, date, status].filter(Boolean);
  const record = () => el('p', { class: 'clock-record', text: ['휴대폰 시계', ...details].join(' · ') });

  if (ctx.instant) {
    if (ctx.chosen !== undefined) ctx.append(record());
    return 1;
  }
  const frame = el('div', { class: `clock-dock${ctx.insideScroller ? ' in-preview' : ''}${ctx.reduceMotion ? ' still' : ''}` });
  const prompt = el('span', { class: 'clock-prompt', text: '탭하여 화면 켜기' });
  const face = el('span', { class: 'clock-face', 'aria-hidden': 'true' },
    el('span', { class: 'clock-time', text: time }),
    date ? el('span', { class: 'clock-date', text: date }) : null,
    status ? el('span', { class: 'clock-status', text: status }) : null);
  const phone = el('button', {
    type: 'button', class: 'clock-device', 'aria-label': prompt.textContent,
  }, el('span', { class: 'clock-camera', 'aria-hidden': 'true' }), prompt, face);

  let lit = false;
  let leaving = false;
  let touchStart = null;
  const finish = () => {
    if (!frame.isConnected) return;
    frame.remove();
    ctx.stage.classList.remove('clock-active');
    ctx.append(record());
    ctx.onChoose(0);
    // 버튼이 사라졌다면 이어지는 내용을 키보드로 바로 진행할 수 있게 합니다.
    if (document.activeElement === document.body) ctx.stage.focus({ preventScroll: true });
  };
  function dismiss() {
    if (leaving) return;
    leaving = true;
    phone.disabled = true;
    frame.classList.remove('lit', 'raised');
    if (ctx.reduceMotion) finish();
    else setTimeout(finish, SLIDE_MS);
  }
  phone.addEventListener('click', (event) => {
    event.stopPropagation();
    if (lit) return dismiss();
    if (leaving) return;
    lit = true;
    prompt.setAttribute('aria-hidden', 'true');
    face.removeAttribute('aria-hidden');
    phone.setAttribute('aria-label', `${details.join(' · ')}. 다시 눌러 닫기`);
    frame.classList.add('lit');
  });
  phone.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    dismiss();
  });
  phone.addEventListener('pointerdown', (event) => {
    if (lit && event.pointerType === 'touch') touchStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  phone.addEventListener('pointercancel', () => { touchStart = null; });
  phone.addEventListener('pointerup', (event) => {
    if (!touchStart || event.pointerId !== touchStart.id) return;
    const dy = event.clientY - touchStart.y;
    const dx = Math.abs(event.clientX - touchStart.x);
    touchStart = null;
    if (dy >= SWIPE_Y && dy > dx) dismiss();
  });

  frame.append(phone);
  ctx.stage.classList.add('clock-active');
  ctx.stage.append(frame);
  ctx.scroll();
  // 시작 위치를 계산한 뒤 올려야 새로 삽입된 요소의 transform도 전환됩니다.
  frame.getBoundingClientRect();
  frame.classList.add('raised');
  ctx.playOnce?.();
  phone.focus({ preventScroll: true });
  return 1;
}
