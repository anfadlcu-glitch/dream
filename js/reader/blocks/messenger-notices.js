import { el } from '../dom.js?v=chatprofile1';

/** Pinned notices use the same reveal boundary as their source messages. */
export function messengerNotices(raw, ctx) {
  const items = (Array.isArray(raw) ? raw : []).slice(0, 10).map((item) => ({
    id: typeof item?.messageId === 'string' || typeof item?.messageId === 'number' ? String(item.messageId) : '',
    text: typeof item?.text === 'string' ? item.text.trim() : '',
    node: null,
  }));
  const track = el('div', { class: 'm-notice-track' });
  const host = el('section', { class: 'm-notices', 'aria-label': '채팅방 공지', hidden: true }, track);
  track.addEventListener('click', event => event.stopPropagation());
  track.addEventListener('keydown', event => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    if (track.childElementCount < 2) return;
    event.preventDefault();
    event.stopPropagation();
    const target = event.target.closest('.m-notice-card');
    const step = event.key === 'ArrowRight' ? 1 : -1;
    const card = step === 1 ? target?.nextElementSibling : target?.previousElementSibling;
    if (!card) return;
    track.scrollLeft += card.getBoundingClientRect().left - track.getBoundingClientRect().left;
    card.querySelector('summary')?.focus({ preventScroll: true });
  });

  function publish(item, fallback = '', reveal = false) {
    if (item.node) return;
    const text = ctx.text(item.text || fallback);
    if (!text?.trim()) return;
    const icon = el('span', { class: 'm-notice-icon', 'aria-hidden': 'true' });
    const label = el('span', { class: 'm-notice-preview', text });
    const card = el('details', { class: 'm-notice-card' },
      el('summary', { 'aria-label': '공지: ' + text }, icon, label,
        el('span', { class: 'm-notice-chevron', 'aria-hidden': 'true' })),
      el('p', { class: 'm-notice-text', text }),
    );
    const next = items.slice(items.indexOf(item) + 1).find(other => other.node)?.node ?? null;
    item.node = card;
    track.insertBefore(card, next);
    host.hidden = false;
    if (reveal && track.childElementCount > 1) track.scrollLeft = card.offsetLeft;
  }

  for (const item of items) if (!item.id) publish(item);
  return {
    host,
    reveal(id, text) {
      if (id === null || id === undefined) return;
      for (const item of items) if (item.id && item.id === String(id)) publish(item, text, true);
    },
  };
}
