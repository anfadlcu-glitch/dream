// Story phone puzzle only. No credentials or external device access.
export const PHONE_MAX_ATTEMPTS = 10;
export const PHONE_HINT_MAX = 160;

export function phoneAttemptLimit(raw) {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= PHONE_MAX_ATTEMPTS ? n : null;
}

export function cleanPhoneHints(input) {
  if (!Array.isArray(input)) return [];
  const hints = input.slice(0, PHONE_MAX_ATTEMPTS)
    .map((hint) => typeof hint === 'string' ? hint.trim().slice(0, PHONE_HINT_MAX) : '');
  while (hints.length && !hints.at(-1)) hints.pop();
  return hints;
}

/** An empty step keeps the latest earlier hint; old stories keep their single fallback hint. */
export function phoneHintForAttempt(lock, wrongCount) {
  if (wrongCount < 1) return '';
  const hints = cleanPhoneHints(lock?.hints);
  for (let i = Math.min(wrongCount, hints.length) - 1; i >= 0; i--) {
    if (hints[i]) return hints[i];
  }
  return typeof lock?.hint === 'string' ? lock.hint : '';
}
