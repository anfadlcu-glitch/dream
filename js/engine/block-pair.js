// Pairs share a reading beat, not a branch. Only in-page blocks with compatible
// controls may share a beat; full-screen interfaces and story routing stay separate.
const inline = new Set(['narration', 'dialogue', 'sound', 'effect', 'cut', 'document', 'poster', 'quote', 'photo', 'break']);
const puzzles = new Set(['flashlight', 'jigsaw', 'tune', 'redact', 'breath']);
const compatible = (block) => inline.has(block?.type) || puzzles.has(block?.type);
const condition = (block) => JSON.stringify(block?.if ?? null);

export function canPair(previous, next) {
  if (!compatible(previous) || !compatible(next) || previous.withPrevious === true) return false;
  if (puzzles.has(previous.type)) {
    // The next block cannot depend on a choice that hasn't been made. Keep new
    // effects out of this position so a detour never leaves a global overlay.
    if (next.if || ['cut', 'effect', 'breath'].includes(next.type)) return false;
    if (next.screenFx || (next.type === 'narration' && next.fx)) return false;
  }
  return !previous.if || !next.if || condition(previous) === condition(next);
}

export function pairedWithPrevious(blocks, index) {
  return blocks?.[index]?.withPrevious === true && canPair(blocks[index - 1], blocks[index]);
}
