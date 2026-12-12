import { episodeList } from '../../engine/summary.js?v=proseserial1';
import { blockOptions } from '../../engine/player.js?v=meteor1';
import { normalizeInstallmentMode } from '../../engine/series.js?v=proseserial1';

export function serialPublishGuide(story, mode) {
  if (story?.meta?.plainProse === true || normalizeInstallmentMode(mode) === 'standalone') return null;
  const episodes = episodeList(story);
  const endings = new Set();
  let routes = false;
  episodes.forEach(({ id }, i) => {
    const scene = story.scenes[id];
    const next = episodes[i + 1]?.id;
    if (scene.next && scene.next !== next) routes = true;
    for (const [j, block] of (scene.blocks ?? []).entries()) {
      if (block.type === 'ending' && block.endingId) endings.add(block.endingId);
      if (block.type === 'goto' && block.scene &&
          (block.scene !== next || block.if || j !== scene.blocks.length - 1)) routes = true;
      if (blockOptions(block).some(option => option?.goto) || block.timer?.done) routes = true;
    }
  });
  return { episodes, warn: routes || endings.size > 1 };
}
