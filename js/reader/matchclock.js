import { el } from './dom.js';
import { formatMatchClock } from '../engine/matchclock.js';

/** A display only. The active prompt owns its deadline and sends remaining time. */
export function createMatchClock(reduceMotion) {
  const label = el('span', { class: 'matchclock-period' });
  const digits = el('strong', { class: 'matchclock-digits' });
  const node = el('div', { class: 'matchclock', role: 'timer', 'aria-live': 'off', hidden: true },
    el('div', { class: 'matchclock-inner' }, label, digits));
  let previous = null;
  return {
    node,
    show(cue, { live = false, animate = false } = {}) {
      node.hidden = !cue;
      if (!cue) { previous = null; return; }
      const time = formatMatchClock(cue.ms);
      if (digits.textContent !== time) digits.textContent = time;
      if (label.textContent !== cue.label) label.textContent = cue.label;
      node.classList.toggle('critical', cue.ms <= 5000);
      node.classList.toggle('live', live);
      node.setAttribute('aria-label', `경기시계 ${cue.label}, ${time}`);
      if (animate && previous !== null && previous !== time && !reduceMotion()) {
        digits.getAnimations?.().forEach((a) => a.cancel());
        digits.animate?.([{ transform: 'translateY(3px)', opacity: 0.48 }, { transform: 'none', opacity: 1 }],
          { duration: 190, easing: 'ease-out' });
      } else if (live) digits.getAnimations?.().forEach((a) => a.cancel());
      previous = time;
    },
  };
}
