import { IMAGE_ID } from '../../engine/image-assets.js';
import { imageIsUsed, newImageId, putImageAsset } from './image-assets.js?v=album1';

export function loadAvatarRefs(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).filter(([name, id]) => name && name !== '나' && typeof id === 'string' && IMAGE_ID.test(id)));
}

export function avatarForSpeaker(doc, name) {
  const refs = doc.avatarRefs ?? {};
  const id = Object.hasOwn(refs, name) ? refs[name] : null;
  return id && Object.hasOwn(doc.assets ?? {}, id) ? doc.assets[id] : null;
}

// Keep author text untouched. Keep old pictures still referenced in a panel or by another speaker.
export function replaceWriterAvatar(doc, name, photo) {
  if (!name || name === '나') return;
  const refs = loadAvatarRefs(doc.avatarRefs);
  const assets = { ...doc.assets };
  const old = Object.hasOwn(refs, name) ? refs[name] : null;
  delete refs[name];
  if (old && !Object.values(refs).includes(old) && !imageIsUsed(doc.text, old)) delete assets[old];
  if (photo) {
    const id = newImageId(assets);
    const added = putImageAsset(assets, id, photo);
    Object.defineProperty(refs, name, { value: id, enumerable: true, configurable: true, writable: true });
    doc.assets = added;
  } else doc.assets = assets;
  doc.avatarRefs = refs;
}

export function speakerAtCursor(text, cursor, known, selected) {
  const start = text.lastIndexOf('\n', cursor - 1) + 1;
  const end = text.indexOf('\n', cursor);
  const speaker = text.slice(start, end < 0 ? undefined : end)
    .match(/^\s*(?:\[[^\]]*\]\s*)*@([^:：]+)[:：]/)?.[1]?.trim();
  return speaker && speaker !== '나' && known.includes(speaker) ? speaker : selected;
}

// Only speakers in this chat, in their first appearance order. Ignore
// dividers, read indicators, the reader, and characters in other rooms.
export function messengerAvatarNames(block, characters) {
  return [...new Set((block?.messages ?? []).filter(message => message.from && message.from !== 'me')
    .map(message => characters?.[message.from]?.name).filter(name => name && name !== '나'))];
}
