import { evaluate } from './conditions.js';

// 경기시계 is a scripted display, not a timer. Only explicitly linked challenges tick.
export const MATCH_CLOCK_ACTIONS = ['start', 'set', 'end'];
export const MATCH_FINAL_SECONDS = [3, 10];
export const MATCH_FINAL_TAPS = [3, 30];
export const MATCH_MAX_MS = 99 * 60000 + 59900;

export function matchClockMs(time) {
  const parts = typeof time === 'string' && time.trim().match(/^(\d{1,2}):([0-5]\d)(?:\.(\d))?$/);
  return parts ? Number(parts[1]) * 60000 + Number(parts[2]) * 1000 + Number(parts[3] || 0) * 100 : null;
}

export function formatMatchClock(ms) {
  const tenths = Math.ceil(Math.min(MATCH_MAX_MS, Math.max(0, ms)) / 100);
  return `${String(Math.floor(tenths / 600)).padStart(2, '0')}:${String(Math.floor(tenths / 10) % 60).padStart(2, '0')}.${tenths % 10}`;
}

export function readMatchClock(value) {
  if (!value || typeof value.label !== 'string' || !value.label.trim() || !Number.isFinite(value.ms) || value.ms < 0 || value.ms > MATCH_MAX_MS) return null;
  return { label: value.label.trim().slice(0, 24), ms: Math.round(value.ms) };
}

export function applyMatchClock(current, cue) {
  if (cue.action === 'end') return null;
  const ms = matchClockMs(cue.time);
  if (ms === null) return current;
  if (cue.action === 'start') return readMatchClock({ label: cue.label || '경기', ms });
  if (cue.action === 'set' && current) return { ...current, ms };
  return current;
}

export function linkMatchClock(block) {
  return block?.matchClock === true && (block.type === 'qte' || (block.type === 'choice' && Boolean(block.timer)));
}

/** Partial previews can seed display cues in the same scene without replaying choices. */
export function matchClockBefore(blocks, index, vars) {
  let current = null;
  for (const cue of (blocks ?? []).slice(0, index)) {
    if (cue.type === 'matchclock' && evaluate(cue.if, vars)) current = applyMatchClock(current, cue);
  }
  return current;
}
