// Notes describe only the discoveries recorded by this playthrough. Old saves
// store kind + name, so conflicting source descriptions must not reveal a route.
export function notebookEntries(story, game, labels, text) {
  const found = Array.isArray(game?.items) ? game.items : [];
  if (!found.length) return [];
  const descriptions = new Map();
  const memoryFromOtherBlock = new Set();
  for (const scene of Object.values(story.scenes ?? {})) {
    for (const block of scene.blocks) {
      if (block.type === 'item') {
        const key = JSON.stringify([block.kind ?? 'item', String(block.name ?? '').trim()]);
        const copy = String(block.text ?? '');
        const earlier = descriptions.get(key);
        descriptions.set(key, earlier === undefined || earlier === copy ? copy : null);
      } else if (block.type === 'ink' && block.memory) {
        memoryFromOtherBlock.add(String(block.memory).trim());
      } else if (block.type === 'phone' || block.type === 'desktop') {
        for (const app of (block.type === 'desktop' ? block.files : block.apps) ?? []) if (app.memory) memoryFromOtherBlock.add(String(app.memory).trim());
      }
    }
  }

  return found.filter((entry) => entry && Object.hasOwn(labels, entry.kind)).slice().reverse().map((entry) => {
    const kind = entry.kind;
    const name = String(entry.name ?? '').trim();
    const description = kind === 'memory' && memoryFromOtherBlock.has(name) ? ''
      : descriptions.get(JSON.stringify([kind, name])) ?? '';
    return { kind, name: text(name), text: text(description) };
  });
}
