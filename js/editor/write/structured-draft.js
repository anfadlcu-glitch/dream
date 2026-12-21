import { draftFromPlain } from '../../engine/plain-prose.js?v=proseserial1';
import { parseStory } from '../parser.js?v=kakao-typing1';
import { checkStory } from '../../engine/check.js?v=da3';
import { textStats } from '../../engine/summary.js?v=sheet1';

export function structuredDraft(story) {
  return { text: '', plain: false, structured: story, meta: story.meta, reader: story.reader, assets: story.assets ?? {} };
}

export function writerDraft(raw, saved, prefersBlocks = false) {
  return saved && (!raw || prefersBlocks) ? (draftFromPlain(saved) ?? structuredDraft(saved)) : raw;
}

export function structuredReport(story) {
  let chars = 0;
  for (const scene of Object.values(story.scenes)) for (const block of scene.blocks) {
    if (typeof block.text === 'string') chars += block.text.length;
  }
  return { story, stats: textStats(chars), issues: checkStory(story).issues, sourceAnchors: [], authoredAnchors: [] };
}

const own = (obj, key) => Object.hasOwn(obj, key);
const record = (key, rows) => Object.fromEntries(rows.map(([id, value]) => [key.get(id), value]));
function reserve(ids, used, prefix) {
  const map = new Map();
  const taken = new Set(used);
  let n = 1;
  for (const id of ids) {
    let next;
    do { next = `${prefix}_${n++}`; } while (taken.has(next));
    taken.add(next);
    map.set(id, next);
  }
  return map;
}

/** Append a library template without borrowing the other draft's character, flag, ending or scene IDs. */
export function insertStructuredSource(story, sceneId, at, source) {
  const parsed = parseStory(String(source ?? ''));
  const problem = parsed.issues.find(x => x.severity === 'error');
  if (problem) return { error: problem.message };
  const from = parsed.story;
  const target = story.scenes[sceneId];
  if (!target) return { error: '연출을 넣을 장면을 먼저 골라 주세요.' };
  const sceneIds = Object.keys(from.scenes);
  const sourceRoot = from.scenes[from.start];
  const ending = sourceRoot.blocks.at(-1);
  const autoEnd = sceneIds.length === 1 && ending?.type === 'ending' && ending.endingId === 'end'
    && !parsed.authoredAnchors.some(a => a.sceneId === from.start && a.index === sourceRoot.blocks.length - 1);
  if (autoEnd) { sourceRoot.blocks.pop(); delete from.endings.end; }
  if (!sourceRoot.blocks.length) return { error: '넣을 연출이 없어요.' };

  const sceneMap = reserve(sceneIds.filter(id => id !== from.start), Object.keys(story.scenes), 'scene');
  sceneMap.set(from.start, sceneId);
  const varMap = reserve(Object.keys(from.variables), Object.keys(story.variables ?? {}), 'flag');
  const endMap = reserve(Object.keys(from.endings), Object.keys(story.endings ?? {}), 'ending');
  const charMap = reserve(Object.keys(from.characters), Object.keys(story.characters ?? {}), 'person');
  for (const [id, person] of Object.entries(from.characters)) {
    const same = Object.entries(story.characters ?? {}).find(([, c]) => c.name === person.name)?.[0];
    if (same) charMap.set(id, same);
  }
  const maps = { goto: sceneMap, scene: sceneMap, next: sceneMap, timeoutGoto: sceneMap, failGoto: sceneMap,
    endingId: endMap, flag: varMap, var: varMap, counter: varMap, set: varMap, add: varMap, character: charMap, from: charMap };
  function remap(value) {
    if (Array.isArray(value)) return value.map(remap);
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value).map(([k, v]) =>
      [k, typeof v === 'string' && maps[k]?.has(v) ? maps[k].get(v) : remap(v)]));
  }
  const insert = Math.max(0, Math.min(target.blocks.length, at));
  story.variables ??= {}; story.endings ??= {}; story.characters ??= {};
  Object.assign(story.variables, record(varMap, Object.entries(from.variables)));
  Object.assign(story.endings, record(endMap, Object.entries(from.endings)));
  Object.assign(story.characters, record(charMap, Object.entries(from.characters).filter(([id]) => !own(story.characters, charMap.get(id)))));
  for (const id of sceneIds) if (id !== from.start) story.scenes[sceneMap.get(id)] = remap(from.scenes[id]);
  target.blocks.splice(insert, 0, ...sourceRoot.blocks.map(remap));
  if (from.meta.hasSound) story.meta.hasSound = true;
  return { index: insert, count: sourceRoot.blocks.length };
}
