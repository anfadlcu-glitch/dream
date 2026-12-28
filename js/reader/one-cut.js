// A one-cut view rearranges existing render nodes; it never reruns story events.
import { el } from './dom.js';

export function createCutLog(log) {
  const past = el('div', { class: 'log onecut-past' });
  const summary = el('summary', { text: '이전 내용' });
  const disclosure = el('details', { class: 'onecut-history', hidden: true }, summary, past);
  const units = new WeakMap();
  let enabled = false;
  let visibleUnit;
  let sequence = 0;
  let firstReview = true;
  let archivedContent = 0;

  disclosure.addEventListener('toggle', () => {
    if (disclosure.open && firstReview) {
      past.scrollTop = past.scrollHeight;
      firstReview = false;
    }
  });

  function archive() {
    const older = [...log.children].filter((node) => units.get(node) !== visibleUnit);
    const activeElement = document.activeElement;
    const hadFocus = older.some((node) => node.contains(activeElement));
    for (const node of older) {
      past.append(node);
      if (!node.classList.contains('scene-title')) archivedContent += 1;
    }
    disclosure.hidden = archivedContent === 0;
    if (hadFocus) log.focus({ preventScroll: true });
  }

  return {
    disclosure,
    newUnit: () => ++sequence,
    /** 지금 보이는 컷인지 (아니면 새 컷이 시작돼요) */
    isShown: (unit) => unit === visibleUnit,
    reviewing: () => enabled && disclosure.open,
    append(node, unit) {
      units.set(node, unit);
      if (enabled && visibleUnit !== undefined && unit < visibleUnit) {
        // A delayed overlay's record belongs to its original cut, not the active one.
        const after = [...past.children].find((older) => units.get(older) > unit);
        past.insertBefore(node, after ?? null);
        if (!node.classList.contains('scene-title')) archivedContent += 1;
        disclosure.hidden = archivedContent === 0;
        return;
      }
      const startsNew = unit !== visibleUnit && disclosure.open;
      visibleUnit = Math.max(unit, visibleUnit ?? unit);
      log.append(node);
      if (enabled) {
        if (startsNew) {
          const hadFocus = disclosure.contains(document.activeElement);
          disclosure.open = false;
          firstReview = true;
          if (hadFocus) summary.focus({ preventScroll: true });
        }
        archive();
      }
    },
    /** 이미 놓은 마지막 글을 새 컷으로 떼어 냄 */
    split(node) {
      visibleUnit = ++sequence;
      units.set(node, visibleUnit);
      if (enabled) archive();
      return visibleUnit;
    },
    setMode(next) {
      const value = Boolean(next);
      if (value === enabled) return;
      enabled = value;
      if (value) {
        archive();
      } else {
        const hadFocus = disclosure.contains(document.activeElement);
        disclosure.open = false;
        disclosure.hidden = true;
        firstReview = true;
        if (past.childElementCount) log.prepend(...past.children);
        archivedContent = 0;
        if (hadFocus) log.focus({ preventScroll: true });
      }
    },
  };
}
