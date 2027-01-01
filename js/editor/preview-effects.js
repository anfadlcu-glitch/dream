import { pairedWithPrevious } from '../engine/block-pair.js?v=cinema1';
import { linkedPopupRoom } from '../engine/phone-arrivals.js?v=handoff1';

/** Keep immediately preceding cues from this beat, without running prior choices or unrelated conditions. */
export function previewBeat(blocks, index, replacement, force = false) {
  const selected = blocks[index];
  const condition = JSON.stringify(selected.if ?? null);
  let first = pairedWithPrevious(blocks, index) ? index - 1 : index;
  while (first > 0) {
    const prev = blocks[first - 1];
    const cue = ['sound', 'ambient'].includes(prev.type) ||
      (prev.type === 'cut' && prev.style !== 'date') ||
      (prev.type === 'effect' && prev.effect !== 'bigtext' && !(prev.effect === 'sfxword' && prev.word?.solo));
    if (!cue || (prev.if && JSON.stringify(prev.if) !== condition)) break;
    first--;
  }
  return {
    first,
    blocks: blocks.map((block, i) => i === index ? force ? { ...replacement, if: undefined } : replacement
      : force && i >= first && i < index && block.if ? { ...block, if: undefined } : block),
  };
}

// Keep the same immediate neighbor the reader uses, without overriding its condition.
export function previewStopIndex(blocks, index) {
  const next = blocks[index + 1];
  return index + (next?.withPrevious || linkedPopupRoom(blocks[index], next) ? 2 : 1);
}

export function previewSettings(saved, reduceMotion, mute = saved.sfxMuted === true) {
  return {
    reduceMotion: Boolean(saved.reduceMotion) || reduceMotion,
    sfxMuted: mute,
    vibrateOff: saved.vibrateOff === true,
    noTimer: saved.noTimer === true,
    // The author is verifying effects. Reader's saved "show all" skips the timing.
    readAll: false,
  };
}
