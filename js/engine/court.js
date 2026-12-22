// Artist-supplied sequence, not an automated volleyball rules engine.
import { readFxColor, fxColor } from './effect-options.js?v=fxs2';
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

/** 점수판 숫자 색: '색: 주황, 남색' → ['#f28c38', '#1f2a6b']. 한쪽만 쓰거나 '기본'이면 그쪽은 null. 못 읽으면 null */
export const COURT_COLOR_PART = /^색깔?\s*[:：]/;
export function readCourtColors(raw) {
  const parts = String(raw ?? '').replace(COURT_COLOR_PART, '').split(/[,，/]/).map((part) => part.trim());
  if (!parts.length || parts.length > 2 || !parts[0]) return null;
  const colors = parts.map((part) => (/^(?:기본|-|–)?$/.test(part) ? null : readFxColor(part)));
  if (parts.some((part, i) => colors[i] === null && !/^(?:기본|-|–)?$/.test(part))) return null;
  return [colors[0] ?? null, colors[1] ?? null];
}
/** 저장된 색 검사: ['#rrggbb'|null, '#rrggbb'|null], 둘 다 없으면 null */
export function courtColors(value) {
  if (!Array.isArray(value)) return null;
  const colors = [fxColor(value[0]), fxColor(value[1])];
  return colors.some(Boolean) ? colors : null;
}

export function readCourtGoal(raw) {
  const parts = /^\s*(\d{1,2})\s*[:：]\s*(\d{1,2})\s*(?:→|->)\s*(\d{1,2})\s*$/.exec(raw ?? '');
  if (!parts) return null;
  const [home, away, targetHome] = parts.slice(1).map(Number);
  return targetHome > home ? { home, away, targetHome } : null;
}
