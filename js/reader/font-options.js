// Font names shown in the picker describe the reading style. The OFL origins
// and web-font derivative names are recorded in docs/reader-font-credits.md.
const FILES = Object.freeze({
  classic: 'notoserifkr',
  linen: 'gowunbatang',
  clean: 'ibmplexsanskr',
  roundplay: 'jua',
  scribble: 'gaegu',
});

export const FONTS = [
  ['sans', '기본 고딕'], ['round', '기본 둥근'], ['classic', '문예 명조'],
  ['linen', '고운 바탕'], ['clean', '단정 고딕'], ['roundplay', '말랑 둥근'],
  ['scribble', '낙서 손글씨'],
];

export function normalizeReaderFont(value) {
  if (value === 'serif') return 'round'; // Keep the previous preference migration.
  return FONTS.some(([id]) => id === value) ? value : 'sans';
}

export function ensureReaderFont(value, doc = document) {
  if (!Object.hasOwn(FILES, value)) return;
  const id = 'reader-font-' + value;
  if (doc.getElementById(id)) return;
  const link = doc.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = new URL(`../../css/fonts/${FILES[value]}/face.css?v=reader5`, import.meta.url).href;
  link.addEventListener('error', () => link.remove(), { once: true });
  doc.head.append(link);
}
