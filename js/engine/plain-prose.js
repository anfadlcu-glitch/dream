import { fillText, NAME_MAX_LENGTH } from './names.js';

// A regular post is explicitly opted in. The old "general" catalog label can
// also describe interactive works, so it must never switch their reader.
export function plainEpisodes(story) {
  if (story?.meta?.plainProse !== true || Object.keys(story.reader?.fields ?? {}).length
    || Object.keys(story.endings ?? {}).length) return null;
  const scenes = story.scenes ?? {};
  if (!Object.hasOwn(scenes, story.start)) return null;
  const ids = [story.start, ...Object.keys(scenes).filter(id => id !== story.start)];
  const serial = story.meta.installmentMode === 'ongoing' || story.meta.installmentMode === 'complete';
  if (!serial && ids.length !== 1) return null;
  const episodes = ids.map((id, index) => {
    const scene = scenes[id];
    const block = scene?.blocks?.[0];
    if (!block || scene.blocks.length !== 1 || scene.next || block.type !== 'narration'
      || typeof block.text !== 'string' || Object.keys(block).some(key => key !== 'type' && key !== 'text')) return null;
    return { id, no: index + 1, title: typeof scene.title === 'string' ? scene.title : '', text: block.text };
  });
  return episodes.every(Boolean) ? episodes : null;
}

export function plainBody(story) {
  const episodes = plainEpisodes(story);
  return episodes?.length === 1 ? episodes[0].text : null;
}

export function draftFromPlain(story) {
  const episodes = plainEpisodes(story);
  if (!episodes) return null;
  const { id, title, text } = episodes[0];
  return { text, plain: true, meta: { ...story.meta }, reader: null, assets: {},
    plainFirst: { id, title }, plainMore: episodes.slice(1).map(({ id, title, text }) => ({ id, title, text })) };
}

export const proseEpisodeKey = (id, episode) => `${id}:${episode}`;

export function resumeProseEpisode(storage, id, episodes) {
  const remembered = storage.get('plain-last:' + id);
  const current = episodes.find(ep => ep.id === remembered);
  return current ?? (savedProsePosition(storage, id, episodes[0].text) > 0 ? episodes[0] : null);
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

// Only explicitly opted-in dream posts replace the name token. Keep all other
// DREAM syntax literal, and do not manufacture a default nickname.
const plainNameEnabled = story => story?.meta?.plainProse === true && story.meta.plainNameTemplate === true && story.meta.category === 'dream';
const cleanPlainName = input => typeof input === 'string' ? input.replace(/[{}]/g, '').trim().slice(0, NAME_MAX_LENGTH) : '';

export function plainNameBody(story, body, input) {
  if (!plainNameEnabled(story)) return body;
  const name = cleanPlainName(input);
  return name ? fillText(body, { names: { 이름: name } }) : body;
}

// A shared later-episode link may be this browser's first name-dependent page.
export function plainNameNeeded(story, body, input) {
  return plainNameEnabled(story) && /\{이름(?::[^{}\s]+)?\}/.test(body) && !cleanPlainName(input);
}
