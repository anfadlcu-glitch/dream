export const PHONE_ARRIVAL_LIMITS = Object.freeze({ count:10, from:32, text:220, room:48, min:300, max:12000 });
export const PHONE_ARRIVAL_DEFAULT = 850;

export function phoneArrival(raw, index=0) {
  if (!raw || typeof raw !== 'object') return null;
  const limit=PHONE_ARRIVAL_LIMITS;
  const from = typeof raw.from === 'string' ? raw.from.trim().slice(0,limit.from) : '';
  const text = typeof raw.text === 'string' ? raw.text.trim().slice(0,limit.text) : '';
  if (!from || !text) return null;
  const n = Number(raw.delayMs);
  const delayMs = raw.delayMs !== undefined && Number.isFinite(n) ?
    Math.min(limit.max,Math.max(index===0?0:limit.min,Math.round(n))) : PHONE_ARRIVAL_DEFAULT;
  return { from, text, delayMs };
}

export function cleanPhoneArrivals(input) {
  if (!Array.isArray(input)) return [];
  const out=[];
  for (const item of input.slice(0, PHONE_ARRIVAL_LIMITS.count)) {
    const normalized=phoneArrival(item,out.length);
    if (normalized) out.push(normalized);
  }
  return out;
}

export function phoneArrivalSetting(value, index=0) {
  const m = /^\s*(\d+(?:\.\d+)?)\s*(?:초)?\s*\|\s*([^|:：]+?)\s*\|\s*(.+?)\s*$/.exec(String(value??''));
  if(!m)return null;
  const [, seconds, from, text]=m;
  const ms=Math.round(Number(seconds)*1000);
  if(ms<(index===0?0:PHONE_ARRIVAL_LIMITS.min)||ms>PHONE_ARRIVAL_LIMITS.max ||
    from.trim().length>PHONE_ARRIVAL_LIMITS.from||text.trim().length>PHONE_ARRIVAL_LIMITS.text)return null;
  return phoneArrival({ from, text, delayMs:ms },index);
}

const roomKey = value => String(value ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');

/** Link only an adjacent story chat with the same room title. */
export function linkedPopupRoom(phone, next) {
  if (phone?.type !== 'phone' || phone.model === 'flip' || next?.type !== 'messenger') return false;
  const first = phone.arrivals?.[0];
  const title = roomKey(phone.chatRoom || first?.from);
  return Boolean(first && title && title === roomKey(next.room));
}

export function phonePopupMessages(phone, arrived, characters = {}) {
  const arrivals = cleanPhoneArrivals(phone?.arrivals);
  if (!Number.isSafeInteger(arrived) || arrived < 1 || arrived > arrivals.length) return [];
  const known = Object.entries(characters);
  const speaker = name => {
    if (/^(나|me)$/i.test(name)) return 'me';
    return known.find(([id, c]) => name === id || name === c.name || name === c.messengerName)?.[0] ?? name;
  };
  const written = String(phone.apps?.find(app => app.app === 'messages')?.text ?? '').split(/\r?\n/)
    .map(row => row.trim()).filter(Boolean).map(row => {
      const m = /^([^:：]+)[:：]\s*(.*)$/.exec(row);
      return { from:speaker(m?.[1].trim() || phone.chatRoom || arrivals[0].from), text:m?.[2] ?? row, preloaded:true };
    });
  return [...written, ...arrivals.map((msg, index) => ({ from:speaker(msg.from), text:msg.text,
    preloaded:index < arrived, phoneArrival:true, delay:msg.delayMs }))];
}
