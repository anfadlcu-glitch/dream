import { boardUnits } from './block-board.js?v=stg13';

/** The reader reports visible block indices, not the cursor that may point one block ahead. */
export function writerPreviewDestination(parsed, source, position, structured = false) {
  if (!position) return null;
  const { sceneId, index } = position;
  const scene = parsed?.story.scenes[sceneId];
  if (!scene || !Number.isInteger(index) || index < 0) return null;
  if (structured) return { sceneId, index: scene.blocks.length ? Math.min(index, scene.blocks.length - 1) : null };
  if (!scene.blocks[index]) return null;
  const matches = boardUnits(parsed, source).filter(u => u.sceneId === sceneId && u.anchor?.index === index);
  if (matches.length) return { sceneId, index, start: matches[0].start, line: matches[0].line };
  const anchor = [...(parsed.sourceAnchors ?? []), ...(parsed.authoredAnchors ?? [])]
    .find(a => a.sceneId === sceneId && a.index === index);
  if (!anchor) return null;
  const lines = source.split(/(\r\n|\r|\n)/);
  const start = lines.slice(0, (anchor.line - 1) * 2).join('').length;
  return { sceneId, index, start, line: anchor.line };
}
