// A regular post is explicitly opted in. The old "general" catalog label can
// also describe interactive works, so it must never switch their reader.
export function plainBody(story) {
  if (story?.meta?.plainProse !== true) return null;
  const scene = Object.hasOwn(story.scenes ?? {}, story.start) ? story.scenes[story.start] : null;
  const block = scene?.blocks?.[0];
  if (!block || Object.keys(story.scenes).length !== 1 || scene.blocks.length !== 1
    || scene.next || Object.keys(story.reader?.fields ?? {}).length || Object.keys(story.endings ?? {}).length
    || block.type !== 'narration' || typeof block.text !== 'string'
    || Object.keys(block).some((key) => key !== 'type' && key !== 'text')) return null;
  return block.text;
}

export function draftFromPlain(story) {
  const text = plainBody(story);
  return text === null ? null : { text, plain: true, meta: { ...story.meta }, reader: null, assets: {} };
}

// Reading positions belong to a specific version of the body, not interactive saves.
export function proseVersion(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return text.length + ':' + (hash >>> 0);
}

export function prosePositionKey(id) { return 'plain-position:' + id; }
export function savedProsePosition(storage, id, body) {
  const saved = storage.get(prosePositionKey(id));
  return saved?.version === proseVersion(body) && Number.isFinite(saved.ratio)
    && saved.ratio > 0 && saved.ratio <= 1 ? saved.ratio : 0;
}
