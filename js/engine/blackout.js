import { fxColor, fxColorName } from './effect-options.js?v=fxs2';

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

/** [암전] · [암전: 2초] · [암전: 2초 | 짙은빨강] · [암전: 남색] */
export function blackoutTag(holdMs, color = null) {
  const hold = blackoutHold(holdMs);
  const parts = [...(hold === null ? [] : [`${hold / 1000}초`]), ...(fxColor(color) ? [fxColorName(color)] : [])];
  return parts.length ? `[암전: ${parts.join(' | ')}]` : '[암전]';
}

export function blackoutTiming(value) {
  const hold = blackoutHold(value);
  return hold === null
    ? { hold: null, total: 1400, reveal: 700 }
    : { hold, total: 980 + hold, reveal: 490 };
}
