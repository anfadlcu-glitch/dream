import { el } from '../../reader/dom.js';

// Keep swipes for scrolling unless the author explicitly wants to try a drag.
export function previewDragControl(screen) {
  const touch = window.matchMedia('(any-pointer: coarse)');
  const button = el('button', { class: 'btn small ghost w-preview-gesture', type: 'button',
    hidden: true, 'aria-pressed': 'false', text: '드래그 체험' });
  if (!touch.matches) return button;
  screen.classList.add('w-touch-preview');
  button.addEventListener('click', () => {
    const active = screen.classList.toggle('w-preview-drag');
    button.setAttribute('aria-pressed', String(active));
    button.textContent = active ? '스크롤로 돌아가기' : '드래그 체험';
  });

  // Many effects are click-only. Offer the switch only when a rendered
  // surface actually reserves touch movement, including later story beats.
  const observer = new MutationObserver(() => {
    if (!screen.isConnected || !screen.firstElementChild) return;
    screen.classList.add('w-preview-drag');
    const needsDrag = [...screen.querySelectorAll('.reader *')].some((node) =>
      /^(none|pan-(left|right|x))$/.test(getComputedStyle(node).touchAction) && node.getClientRects().length);
    screen.classList.toggle('w-preview-drag', needsDrag && button.getAttribute('aria-pressed') === 'true');
    button.hidden = !needsDrag;
    if (!needsDrag) {
      button.setAttribute('aria-pressed', 'false');
      button.textContent = '드래그 체험';
    }
  });
  observer.observe(screen, { childList: true, subtree: true });
  return button;
}
