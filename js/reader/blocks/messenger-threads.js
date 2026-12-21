import { el, setMarkedText } from '../dom.js?v=chatprofile1';

const messageId = (id) => typeof id === 'string' || typeof id === 'number' ? String(id) : '';

export function indexMessengerThreads(threads) {
  const roots = new Map();
  const replies = new Map();
  const items = Array.isArray(threads) ? threads : [];
  for (const item of items) {
    const root = messageId(item?.messageId);
    if (root && !roots.has(root)) roots.set(root, []);
  }
  for (const item of items) {
    const root = messageId(item?.messageId);
    if (!roots.has(root) || !Array.isArray(item.replies)) continue;
    for (const reply of item.replies) {
      const id = messageId(reply?.messageId);
      if (!id || roots.has(id) || replies.has(id)) continue;
      roots.get(root).push(id);
      replies.set(id, { root, showInChat: reply.showInChat === true });
    }
  }
  return { roots, replies };
}

export function makeMessengerThreads(room, threads, ctx) {
  const { roots, replies } = indexMessengerThreads(threads);
  const revealed = new Map();
  const buttons = new Map();
  let openRoot = null;
  let dialog, history, previous;
  const revealedReplies = (root) => [...revealed.keys()].filter((id) => replies.get(id)?.root === root);

  function render(root) {
    if (!history) return;
    history.replaceChildren();
    for (const id of [root, ...revealedReplies(root)]) {
      const msg = revealed.get(id);
      if (!msg) continue;
      const body = el('p', { class: 'm-thread-body' });
      setMarkedText(body, ctx.text(msg.text));
      const name = msg.from === 'me' ? '나' : ctx.character(msg.from)?.messengerName ?? String(msg.from ?? '');
      history.append(el('article', { class: 'm-thread-message' },
        el('div', { class: 'm-thread-author' }, name,
          msg.time ? el('span', { class: 'm-thread-time', text: msg.time }) : null), body));
    }
  }

  function close() {
    if (!dialog?.open) return;
    dialog.close();
  }

  function show(root, trigger) {
    if (!dialog) {
      history = el('div', { class: 'm-thread-history', tabindex: '0', 'aria-label': '원문과 답장 목록' });
      const dismiss = el('button', { type: 'button', class: 'm-thread-close', 'aria-label': '답장 닫기', text: '닫기', onclick: close });
      dialog = el('dialog', { class: 'm-thread-dialog', 'aria-label': '답장 모아보기' },
        el('header', { class: 'm-thread-header' }, el('strong', { text: '답장 모아보기' }), dismiss), history);
      dialog.addEventListener('click', (event) => event.stopPropagation());
      dialog.addEventListener('close', () => {
        openRoot = null;
        previous?.focus({ preventScroll: true });
      });
      room.append(dialog);
    }
    if (dialog.open) return;
    previous = trigger;
    openRoot = root;
    render(root);
    dialog.showModal();
    history.scrollTop = 0;
  }

  function update(root) {
    const button = buttons.get(root);
    const count = revealedReplies(root).length;
    if (button) {
      button.hidden = count === 0;
      button.firstChild.textContent = `답장 ${count}개`;
    }
    if (openRoot === root) {
      const top = history.scrollTop;
      render(root);
      history.scrollTop = top;
    }
  }

  return {
    hidden(msg) { return replies.get(messageId(msg?.id))?.showInChat === false; },
    button(msg) {
      const root = messageId(msg?.id);
      if (!roots.get(root)?.length || buttons.has(root)) return null;
      const button = el('button', { type: 'button', class: 'm-thread-button', hidden: true, 'aria-haspopup': 'dialog' },
        el('span'), el('span', { 'aria-hidden': 'true', text: '›' }));
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        show(root, button);
      });
      buttons.set(root, button);
      return button;
    },
    publish(msg) {
      const id = messageId(msg?.id);
      if (!id || revealed.has(id) || (!roots.has(id) && !replies.has(id))) return;
      revealed.set(id, msg);
      update(replies.get(id)?.root ?? id);
    },
  };
}
