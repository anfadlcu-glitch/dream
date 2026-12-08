import { el } from './dom.js';
import { FONTS } from './font-options.js';
import { TEXT_INKS, isGripPull, scrollReveal } from './typography-options.js?v=stepper1';
import { textSizeStepper } from './text-size-stepper.js?v=1';

const FIELDS = [
  ['font', '글꼴', FONTS],
  ['textInk', '글자색', TEXT_INKS],
  ['textSizePx', '글자 크기'],
];
const AUTO_HIDE_MS = 4400;
const IGNORE_GESTURE = 'button, input, select, textarea, a, label, summary, [role="slider"], [contenteditable], .paper-zone';

/** Nonmodal, never intercepts taps in the interactive reader. */
export function mountTypographyDock({ root, settings, onChange }) {
  const listeners = new AbortController();
  const signal = listeners.signal;
  let section = null;
  let timer = 0;
  let pointer = null;
  let last = Math.max(0, window.scrollY);
  let travel = 0;
  let inputAt = -Infinity;
  let lastScrollAt = -Infinity;
  let draggedAt = -Infinity;

  const grip = el('button', {
    class: 'type-dock-grip', type: 'button', 'aria-label': '글씨 설정 열기',
    'aria-controls': 'type-dock-panel', 'aria-expanded': 'false',
  });
  const detail = el('div', { class: 'type-dock-options', id: 'type-dock-options', hidden: true });
  const dismiss = el('button', { type: 'button', class: 'type-dock-close', text: '×', 'aria-label': '글씨 설정 닫기' });
  const fields = FIELDS.map(([key, label]) => el('button', {
    class: 'type-dock-field', type: 'button', text: label, 'aria-expanded': 'false', 'aria-controls': detail.id,
    onclick: () => showSection(section === key ? null : key),
  }));
  const panel = el('section', { class: 'type-dock-panel', id: 'type-dock-panel', 'aria-label': '글씨 설정', hidden: true },
    el('div', { class: 'type-dock-header' }, fields, dismiss), detail);
  const dock = el('div', { class: 'type-dock' }, grip, panel);
  document.body.append(dock);

  function blocked() {
    return !root.isConnected || root.classList.contains('clock-active') || document.body.classList.contains('no-scroll');
  }
  function arm() {
    clearTimeout(timer);
    if (section === null) timer = setTimeout(() => {
      if (!panel.matches(':focus-within')) hide();
    }, AUTO_HIDE_MS);
  }
  function show(focus = false) {
    if (blocked()) return;
    const closed = panel.hidden;
    panel.hidden = false;
    grip.hidden = true;
    grip.setAttribute('aria-expanded', 'true');
    if (focus && closed) fields[0].focus({ preventScroll: true });
    arm();
  }
  function hide(focus = false) {
    if (panel.hidden) return;
    clearTimeout(timer);
    const hadFocus = panel.contains(document.activeElement);
    panel.hidden = true;
    grip.hidden = false;
    grip.setAttribute('aria-expanded', 'false');
    showSection(null);
    if (focus || hadFocus) grip.focus({ preventScroll: true });
  }
  function showSection(key) {
    section = key;
    travel = 0;
    inputAt = -Infinity;
    for (const [i, item] of FIELDS.entries()) fields[i].setAttribute('aria-expanded', String(item[0] === key));
    detail.hidden = key === null;
    if (!key) { detail.replaceChildren(); if (!panel.hidden) arm(); return; }
    clearTimeout(timer);
    const [, title, values] = FIELDS.find(([name]) => name === key);
    detail.setAttribute('role', 'group');
    detail.setAttribute('aria-label', title);
    detail.dataset.field = key;
    if (key === 'textSizePx') {
      detail.replaceChildren(textSizeStepper({ value: settings.textSizePx, onChange: (next) => onChange({ textSizePx: next }) }));
      return;
    }
    const controls = values.map(([id, label]) => el('button', {
      class: 'type-dock-choice', type: 'button', 'aria-label': label,
      'aria-pressed': String(settings[key] === id),
      onclick: (event) => {
        if (settings[key] !== id) onChange({ [key]: id });
        for (const choice of controls) choice.setAttribute('aria-pressed', String(choice === event.currentTarget));
      },
    }, key === 'textInk' ? el('span', { class: 'type-ink-dot', 'data-ink': id, 'aria-hidden': 'true' }) : null,
    el('span', { text: label })));
    detail.replaceChildren(...controls);
  }
  dismiss.addEventListener('click', () => hide(true));
  panel.addEventListener('focusout', (event) => {
    if (!panel.contains(event.relatedTarget)) arm();
  });
  dock.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) {
      event.preventDefault();
      event.stopPropagation();
      hide(true);
    }
  });

  grip.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    grip.setPointerCapture?.(event.pointerId);
  });
  grip.addEventListener('pointercancel', () => { pointer = null; });
  grip.addEventListener('lostpointercapture', () => { pointer = null; });
  grip.addEventListener('pointerup', (event) => {
    if (pointer?.id === event.pointerId) {
      const end = { x: event.clientX, y: event.clientY };
      if (Math.hypot(pointer.x - end.x, pointer.y - end.y) >= 12) draggedAt = performance.now();
      if (isGripPull(pointer, end)) show(false);
    }
    pointer = null;
  });
  grip.addEventListener('click', (event) => {
    if (event.detail && performance.now() - draggedAt < 400) return;
    show(event.detail === 0);
  });
  document.addEventListener('pointerdown', (event) => {
    if (!dock.contains(event.target)) hide();
  }, { passive: true, signal });

  // A deliberate scroll back to earlier text is another way to reveal the bar.
  // Programmatic scrolls (auto-advance, restoring a save, switching font) never open it.
  function scrollIntent(event) {
    if (blocked() || !root.contains(event.target) || event.target.closest?.(IGNORE_GESTURE)) return;
    inputAt = performance.now();
  }
  root.addEventListener('touchmove', scrollIntent, { passive: true, signal });
  root.addEventListener('wheel', scrollIntent, { passive: true, signal });
  window.addEventListener('scroll', () => {
    const next = Math.max(0, window.scrollY);
    const now = performance.now();
    const fresh = now - inputAt < 650 && !blocked();
    if (now - lastScrollAt > 220) travel = 0;
    const result = scrollReveal({ last, next, travel, fresh });
    if (result.reveal && section === null) show(false);
    else if (fresh && next > last && !panel.hidden) hide();
    travel = result.travel;
    last = next;
    lastScrollAt = now;
  }, { passive: true, signal });

  return () => { clearTimeout(timer); listeners.abort(); dock.remove(); };
}
