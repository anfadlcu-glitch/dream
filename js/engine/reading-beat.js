// A cue may play or wait, but doesn't by itself ask the reader for another tap.
export const soundOnlyNarration = (block) =>
  block?.type === 'narration' && !String(block.text ?? '').trim() &&
  typeof block.sfx === 'string' && !block.spoiler && !block.fx && !block.screenFx;

const cues = new Set(['ambient', 'tapscore', 'sound', 'mood', 'stage', 'pause', 'callend', 'memory', 'rename']);
export function needsReadingBeat(block) {
  if (cues.has(block.type) || soundOnlyNarration(block)) return false;
  if (block.type === 'effect') return block.effect === 'bigtext' || (block.effect === 'sfxword' && block.word?.solo === true);
  if (block.type === 'cut') return block.style === 'date';
  return true;
}
