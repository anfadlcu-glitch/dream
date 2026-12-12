export const WALKIE_CHANNELS = 16;
export const WALKIE_DEFAULT = 4;
export const WALKIE_HOLD = 850;

export function walkieChannel(value) {
  const raw = String(value ?? '').trim();
  const n = /^\d{1,2}$/.test(raw) ? Number(raw) : 0;
  return n >= 1 && n <= WALKIE_CHANNELS ? n : null;
}

export function walkieFragment(text) {
  const clean = String(text ?? '').trim();
  const words = clean.match(/[\p{L}\p{N}]+/gu) ?? [];
  // Never give away the whole clue before the signal locks.
  if (words.length > 2) return words[1].slice(0, 8);
  if (words.length === 2) return words[0].slice(0, 8);
  return '';
}
