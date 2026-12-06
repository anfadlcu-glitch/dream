// Artist-supplied sequence, not an automated volleyball rules engine.
export const COURT_PAGE_LIMIT = 8;
export const COURT_NOTE_LIMIT = 420;

export function courtScoreFrame(raw) {
  return typeof raw === 'string' && /^\d{1,2}\s*[:：-]\s*\d{1,2}$/.test(raw.trim())
    ? raw.trim().split(/\s*[:：-]\s*/).map(Number).join(':')
    : null;
}

export const TAPING_TARGETS = {
  wrist: '손목',
  index: '검지',
  middle: '중지',
  ring: '약지',
  pinky: '새끼손가락',
};

export const REFEREE_CALLS = {
  timeout: { label: '타임아웃', sound: 'court-timeout', code: 'TIME OUT' },
  end: { label: '시합 종료', sound: 'court-match-end', code: 'FINAL WHISTLE' },
};

export function readCourtGoal(raw) {
  const parts = /^\s*(\d{1,2})\s*[:：]\s*(\d{1,2})\s*(?:→|->)\s*(\d{1,2})\s*$/.exec(raw ?? '');
  if (!parts) return null;
  const [home, away, targetHome] = parts.slice(1).map(Number);
  return targetHome > home ? { home, away, targetHome } : null;
}
