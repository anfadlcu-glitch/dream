export const TEXT_SIZES = [
  ['xs', '아주 작게', 13], ['s', '작게', 15], ['m', '보통', 16],
  ['l', '크게', 19], ['xl', '아주 크게', 22],
];
export const TEXT_INKS = [
  ['default', '기본'], ['contrast', '선명'], ['sepia', '갈색'], ['navy', '남색'],
];

const selected = (choices, value, fallback) => choices.some(([key]) => key === value) ? value : fallback;
export const normalizeTextSize = (value) => selected(TEXT_SIZES, value, 'm');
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
