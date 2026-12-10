// @ts-check
export const normalize = (value) => String(value ?? '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();

const clueWord = (value) => normalize(value).replace(/^(?:#|🗣️?)/u, '');

/** A typed alias or a chip must identify evidence in the player's notebook. */
export function hasPressEvidence(lie, word, clues, collected) {
  const key = clueWord(word);
  if (!key) return false;
  return Object.entries(lie?.evidence ?? {}).some(([id, aliases]) =>
    collected.has(id) && [clues[id]?.chip, ...aliases].some((label) => clueWord(label) === key));
}

export function reportState(C, st) {
  const seal = C.reportSeal;
  const sealed = Boolean(seal) && (st.clues.size < seal.clues || st.broken.size < seal.broken);
  const reached = (key) => {
    const [kind, id] = key.split(':');
    return kind === 'clue' ? st.clues.has(id) : kind === 'broken' ? st.broken.has(id) : false;
  };
  const open = C.report.map((q) => !sealed && (!q.unlock?.length || q.unlock.some(reached)));
  const ready = !sealed && open.every(Boolean) && st.submitsLeft > 0 && !st.over;
  const exhausted = st.left <= 0 && !st.over && st.submitsLeft > 0;
  return { seal, sealed, open, ready, recovery: !exhausted ? null : ready ? 'submit'
    : seal && st.broken.size < seal.broken ? 'restart' : 'investigate' };
}
