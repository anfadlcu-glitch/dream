const time = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** HH:MM only. Author-supplied clock time, never the browser's current time. */
export function addChatMinutes(base, amount) {
  const match = typeof base === 'string' ? time.exec(base) : null;
  if (!match || !Number.isSafeInteger(amount) || amount < 0) return null;
  const value = (Number(match[1]) * 60 + Number(match[2]) + amount % 1440) % 1440;
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(Math.floor(value / 60))}:${pad(value % 60)}`;
}

export function chatMinuteStepper() {
  let anchor = null, last = null, count = 0;
  return {
    reset() { anchor = last = null; count = 0; },
    next(previous, current) {
      if (anchor !== previous || last !== current) count = 0;
      const value = addChatMinutes(previous, count + 1);
      if (value === null) return null;
      anchor = previous;
      last = value;
      count++;
      return value;
    },
  };
}
