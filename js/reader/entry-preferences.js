/** 첫 읽기에서 고른 값은 로그인 정보와 별개로 이 브라우저에만 남겨요. */
import { NAME_MAX_LENGTH, resolveNames } from '../engine/names.js';

const cleanName = (value) => value.replace(/[{}]/g, '').trim().slice(0, NAME_MAX_LENGTH);
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

// Some older authored works did not declare a warning for built-in cues.
const BUILT_IN_SOUND = new Set(['album', 'desktop', 'deposit', 'journal', 'note', 'teary', 'crumple']);
export function hasReaderSound(story) {
  if (story.meta?.hasSound || story.meta?.backgroundSound === 'rain') return true;
  return Object.values(story.scenes ?? {}).some((scene) => scene.blocks?.some((block) =>
    BUILT_IN_SOUND.has(block.type) || block.type === 'discord_voice' || (block.type === 'phone' && block.model === 'flip') ||
    (block.type === 'music' && block.youtubeUrl) || block.format?.anim === 'typewriterSound'));
}

// 기존 메뉴에서 직접 켜거나 끈 값도 이미 내린 결정으로 봐요. 고르기 전에는 무음이에요.
export function soundPreference(settings) {
  if (settings?.sfxMuted === true) return 'muted';
  if (settings?.sfxMuted === false) return 'on';
  return null;
}

export function readerNameSetup(story, stored, checkpoint = null) {
  const fields = Object.keys(story.reader?.fields ?? {});
  const names = isRecord(stored) ? stored : {};
  const lastNames = Object.fromEntries(fields
    .filter((key) => Object.hasOwn(names, key) && typeof names[key] === 'string')
    .map((key) => [key, cleanName(names[key])]));
  // 이어 읽기에는 읽던 기록의 이름을 우선하되, 아직 설정하지 않은 칸은 기본값으로 채워요.
  const active = isRecord(checkpoint) ? { ...lastNames, ...checkpoint } : lastNames;
  return {
    lastNames,
    askFor: fields.filter((key) => !Object.hasOwn(lastNames, key)),
    resolved: resolveNames(story, active),
  };
}

export function rememberReaderNames(storage, story, input) {
  const before = storage.get('names', {});
  const { lastNames } = readerNameSetup(story, input);
  // 빈칸도 선택으로 남겨요. 이후 작품마다 그 작품의 기본 이름을 사용해요.
  const merged = { ...(isRecord(before) ? before : {}), ...lastNames };
  storage.set('names', merged);
  return readerNameSetup(story, merged).resolved;
}

// The first episode and a standalone opening require an explicit name.
// Resuming a checkpoint never goes through this gate.
export function requiresOpeningName({ serial, scene, firstScene, publishedSequel }) {
  return !publishedSequel && (!serial || !scene || scene === firstScene);
}

export function openingNameStory(story) {
  if (Object.keys(story.reader?.fields ?? {}).length) return story;
  return { ...story, reader: { ...story.reader, fields: { 이름: { label: '이름', default: '' } } } };
}
