// Shared display labels and data values for the editor's additive text styles.
const MONOLOGUE = { label: '독백 연출', options: [
  { label: '몽글한 독백', key: 'delivery', value: 'thought', className: '' },
  { label: '차가운 혼잣말', key: 'delivery', value: 'aside', className: '' },
] };

export const TEXT_STYLE_GROUPS = [
  MONOLOGUE,
  { label: '표시', options: [
    { label: '밑줄', key: 'underline', value: true, className: 'fmt-underline' },
    { label: '취소선', key: 'strike', value: true, className: 'fmt-strike' },
  ] },
  { label: '형광펜', options: [
    { label: '노란 형광펜', key: 'highlight', value: 'yellow', className: 'fmt-highlight-yellow' },
    { label: '민트 형광펜', key: 'highlight', value: 'mint', className: 'fmt-highlight-mint' },
    { label: '라벤더 형광펜', key: 'highlight', value: 'lavender', className: 'fmt-highlight-lavender' },
  ] },
  { label: '글씨', options: [
    { label: '일기체', key: 'face', value: 'diary', className: 'fmt-face-diary' },
    { label: '기록체', key: 'face', value: 'archive', className: 'fmt-face-archive' },
  ] },
  { label: '문단', options: [
    { label: '인용선', key: 'layout', value: 'quote', className: 'fmt-layout-quote' },
    { label: '한 줄 표제', key: 'layout', value: 'heading', className: 'fmt-layout-heading' },
  ] },
  { label: '등장', options: [
    { label: '타자', key: 'anim', value: 'typewriter', className: '' },
    { label: '타자 소리', key: 'anim', value: 'typewriterSound', className: '' },
  ] },
];

export const TEXT_STYLE_OPTIONS = TEXT_STYLE_GROUPS.flatMap(({options}) => options);
export const INLINE_STYLE_GROUPS = [
  { label: '모양', options: [
    { label: '굵게', key: 'bold', value: true, className: 'fmt-bold' },
    { label: '기울임', key: 'italic', value: true, className: 'fmt-italic' },
    ...TEXT_STYLE_GROUPS[1].options,
  ] },
  MONOLOGUE,
  ...TEXT_STYLE_GROUPS.slice(2,4),
  { label: '글자색', options: [
    { label: '빨강', key: 'tone', value: 'red', className: 'fmt-tone-red' },
    { label: '파랑', key: 'tone', value: 'blue', className: 'fmt-tone-blue' },
    { label: '회색', key: 'tone', value: 'gray', className: 'fmt-tone-gray' },
    { label: '테마색', key: 'tone', value: 'accent', className: 'fmt-tone-accent' },
  ] },
];
export const INLINE_STYLE_OPTIONS = INLINE_STYLE_GROUPS.flatMap(({options}) => options);
export const ALL_STYLE_OPTIONS = [...TEXT_STYLE_OPTIONS, ...INLINE_STYLE_OPTIONS];

/** @param {string} source */
export function decodeTextStyles(source) {
  const styles = {};
  const unknown = [];
  const labels = String(source).split(/[,，|]/).map((s) => s.trim()).filter(Boolean);
  for (const label of labels) {
    const option = ALL_STYLE_OPTIONS.find((item) => item.label === label.replace(/\s+/g, ' '));
    if (option) styles[option.key] = option.value;
    else unknown.push(label);
  }
  return { styles, unknown };
}
