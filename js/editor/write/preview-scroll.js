import { el } from '../../reader/dom.js';

const SWIPE = 8;

export function scrollPreviewBy(areas, distance) {
  let left = distance;
  for (const area of areas) {
    if (Math.abs(left) < 1) break;
    const before = area.scrollTop;
    const limit = Math.max(0, area.scrollHeight - area.clientHeight);
    area.scrollTop = Math.min(limit, Math.max(0, before + left));
    left -= area.scrollTop - before;
  }
  return distance - left;
}

function scrollChain(start) {
  const areas = [];
  for (let node = start; node && node !== document.body; node = node.parentElement) {
    if (node.scrollHeight <= node.clientHeight + 1) continue;
    if (/^(auto|scroll|overlay)$/.test(getComputedStyle(node).overflowY)) areas.push(node);
  }
  if (!document.body.classList.contains('no-scroll') && document.scrollingElement) areas.push(document.scrollingElement);
  return areas;
}

function allowNativeField(node) {
  return node.closest('textarea, select, input[type="range"], [contenteditable="true"]');
}

/** In author previews only, a vertical finger swipe moves scrollable ancestors, not the prop. */
export function enablePreviewScroll(screen) {
  if (screen.classList.contains('author-preview-scroll')) return;
  screen.classList.add('author-preview-scroll');
  let touch = null;
  let justScrolled = false;
  screen.addEventListener('touchstart', event => {
    justScrolled = false;
    touch = null;
    if (screen.classList.contains('w-preview-drag') || event.touches.length !== 1 ||
        !(event.target instanceof Element) || event.target.closest('.author-preview-scroll') !== screen || allowNativeField(event.target)) return;
    const t = event.touches[0];
    const areas = scrollChain(event.target);
    if (areas.length) touch = { id:t.identifier, x:t.clientX, y:t.clientY, last:t.clientY, areas, axis:null };
  }, { capture:true, passive:true });
  screen.addEventListener('touchmove', event => {
    if (!touch || event.touches.length !== 1 || !event.cancelable) { touch = null; return; }
    const t = event.touches[0];
    if (t.identifier !== touch.id) return;
    if (!touch.axis) {
      const x = Math.abs(t.clientX - touch.x), y = Math.abs(t.clientY - touch.y);
      if (Math.max(x,y) < SWIPE) return;
      touch.axis = y >= x ? 'vertical' : 'horizontal';
    }
    if (touch.axis !== 'vertical') return;
    const dy = touch.last - t.clientY;
    touch.last = t.clientY;
    justScrolled = true;
    event.preventDefault();
    event.stopPropagation();
    scrollPreviewBy(touch.areas, dy);
  }, { capture:true, passive:false });
  screen.addEventListener('pointermove', event => {
    if (touch?.axis === 'vertical' && event.pointerType === 'touch') event.stopPropagation();
  }, { capture:true, passive:true });
  for (const type of ['touchend','touchcancel']) screen.addEventListener(type, () => { touch = null; }, { capture:true, passive:true });
  // No compatibility click after a swipe, but leave keyboard and subsequent taps alone.
  screen.addEventListener('click', event => {
    if (!justScrolled || event.detail === 0) return;
    justScrolled = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);
}

// Make explicit drag testing available without sacrificing the default swipe.
export function previewDragControl(screen, { library = false } = {}) {
  if (library) {
    enablePreviewScroll(screen);
    screen.classList.add('author-preview-content');
  }
  const button = el('button', { class: 'btn small ghost w-preview-gesture', type: 'button',
    hidden: true, 'aria-pressed': 'false', text: '드래그 체험' });
  if (!window.matchMedia('(any-pointer: coarse)').matches && !('ontouchstart' in window) && !navigator.maxTouchPoints) return button;
  if (!library) screen.classList.add('w-touch-preview');
  button.addEventListener('click', () => {
    const active = screen.classList.toggle('w-preview-drag');
    button.setAttribute('aria-pressed', String(active));
    button.textContent = active ? '스크롤로 돌아가기' : '드래그 체험';
  });
  let frame = 0;
  const observer = new MutationObserver(() => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!screen.isConnected) return;
      screen.classList.add('w-preview-drag');
      const needsDrag = [...screen.querySelectorAll('.reader *')].some(node => {
        if (!node.getClientRects().length) return false;
        const action = getComputedStyle(node).touchAction;
        return /^(none|pan-(left|right|x))$/.test(action);
      });
      screen.classList.toggle('w-preview-drag', needsDrag && button.getAttribute('aria-pressed') === 'true');
      button.hidden = !needsDrag;
      if (!needsDrag) {
        button.setAttribute('aria-pressed', 'false');
        button.textContent = '드래그 체험';
      }
    });
  });
  observer.observe(screen, { childList:true, subtree:true });
  return button;
}
