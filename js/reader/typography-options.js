const LEGACY_TEXT_SIZES = { xs: 13, s: 15, m: 16, l: 19, xl: 22 };
export const MIN_TEXT_SIZE = 13;
export const MAX_TEXT_SIZE = 22;

export function readerTextSizePx(pixels, legacyPreset) {
  if (Number.isFinite(pixels)) return Math.min(MAX_TEXT_SIZE, Math.max(MIN_TEXT_SIZE, Math.round(pixels)));
  return typeof legacyPreset === 'string' && Object.hasOwn(LEGACY_TEXT_SIZES, legacyPreset)
    ? LEGACY_TEXT_SIZES[legacyPreset] : LEGACY_TEXT_SIZES.m;
}

export const TEXT_INKS = [
  ['default', '기본'], ['contrast', '선명'], ['sepia', '갈색'], ['navy', '남색'],
];

const selected = (choices, value, fallback) => choices.some(([key]) => key === value) ? value : fallback;
export const normalizeTextInk = (value) => selected(TEXT_INKS, value, 'default');

export function isGripPull(start, end) {
  const rise = start.y - end.y;
  return rise >= 26 && rise > Math.abs(end.x - start.x) * 1.35;
}

export function scrollReveal({ last, travel, next, fresh }) {
  if (!fresh || next > last) return { travel: 0, reveal: false };
  const distance = travel + last - next;
  return distance >= 52 ? { travel: 0, reveal: true } : { travel: distance, reveal: false };
}
