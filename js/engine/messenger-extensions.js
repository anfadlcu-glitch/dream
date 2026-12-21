// The source parser and JSON import agree on room-local message links.
const safeId = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value);
export function normalizeMessengerExtensions(block) {
  if (!Array.isArray(block.notices) && !Array.isArray(block.threads)) {
    delete block.notices;
    delete block.threads;
    return;
  }
  const idAt = new Map();
  (Array.isArray(block.messages) ? block.messages : []).forEach((m, i) => {
    if (!m || typeof m.text !== 'string' || m.divider !== undefined || m.readAll === true || !safeId(m.id)) return;
    if (!idAt.has(m.id)) idAt.set(m.id, i);
    else delete m.id;
  });
  const notices = [];
  for (const raw of Array.isArray(block.notices) ? block.notices : []) {
    if (notices.length >= 10) break;
    const text = typeof raw?.text === 'string' ? raw.text.trim().slice(0, 2000) : '';
    if (idAt.has(raw?.messageId)) notices.push({ messageId: raw.messageId, ...(text ? { text } : {}) });
    // A scheduled notice with no matching message must not be revealed early.
    else if (!raw?.messageId && text) notices.push({ text });
  }
  const threads = new Map();
  const used = new Set();
  const source = Array.isArray(block.threads) ? block.threads : [];
  const roots = new Set(source.filter((t) => idAt.has(t?.messageId)).map((t) => t.messageId));
  for (const group of source) {
    if (!idAt.has(group?.messageId) || !Array.isArray(group.replies)) continue;
    const replies = threads.get(group.messageId) ?? [];
    for (const ref of group.replies) {
      const id = ref?.messageId;
      if (roots.has(id) || used.has(id) || !(idAt.get(id) > idAt.get(group.messageId))) continue;
      used.add(id);
      replies.push({ messageId: id, ...(ref.showInChat === true ? { showInChat: true } : {}) });
    }
    if (replies.length) threads.set(group.messageId, replies);
  }
  if (notices.length) block.notices = notices;
  else delete block.notices;
  if (threads.size) block.threads = [...threads].map(([messageId, replies]) => ({
    messageId, replies: replies.sort((a, b) => idAt.get(a.messageId) - idAt.get(b.messageId)),
  }));
  else delete block.threads;
}
