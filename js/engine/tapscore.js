import { evaluate } from './conditions.js';

export const TAP_SCORE_MAX = 99;

export function readTapScore(value) {
  if (!value || typeof value !== 'object') return null;
  const { home, away, target } = value;
  if (![home, away, target].every((n) => Number.isInteger(n) && n >= 0 && n <= TAP_SCORE_MAX) || target <= home) return null;
  const label = typeof value.label === 'string' ? value.label.trim().slice(0, 24) : '';
  return { home, away, target, label: label || '경기 점수' };
}

export function parseTapScore(value) {
  const [scores = '', label = '', ...rest] = String(value ?? '').split('|').map((part) => part.trim());
  const match = scores.match(/^(\d{1,2})\s*:\s*(\d{1,2})\s*(?:->|→)\s*(\d{1,2})$/);
  if (!match || rest.length || label.length > 24) return null;
  return readTapScore({ home: +match[1], away: +match[2], target: +match[3], label });
}

// The last value stays visible briefly in the view, but isn't saved as an active cue.
export function advanceTapScore(value) {
  const score = readTapScore(value);
  return score ? { ...score, home: score.home + 1 } : null;
}

export function tapScoreBefore(blocks, index, vars) {
  let cue = null;
  for (const block of (blocks ?? []).slice(0, index)) {
    if (block.type === 'tapscore' && evaluate(block.if, vars)) cue = block.action === 'start' ? readTapScore(block) : null;
  }
  return cue;
}
