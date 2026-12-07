export const BLACKOUT_MAX_SECONDS = 10;
export const BLACKOUT_DEFAULT_HOLD_MS = 420;

export function blackoutHold(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 &&
    value <= BLACKOUT_MAX_SECONDS * 1000 ? Math.round(value) : null;
}

/** Parse a hold length, not the combined transition length. Zero is valid. */
export function parseBlackoutHold(text) {
  const match = String(text ?? '').trim().match(/^(\d+(?:\.\d{1,3})?)\s*(?:초)?$/);
  return match ? blackoutHold(Number(match[1]) * 1000) : null;
}

export function blackoutTag(holdMs) {
  const hold = blackoutHold(holdMs);
  return hold === null ? '[암전]' : `[암전: ${hold / 1000}초]`;
}

export function blackoutTiming(value) {
  const hold = blackoutHold(value);
  return hold === null
    ? { hold: null, total: 1400, reveal: 700 }
    : { hold, total: 980 + hold, reveal: 490 };
}
