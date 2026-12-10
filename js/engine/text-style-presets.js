// Shared author labels. Readers accept only the finite sets in the story schema.
const option = (label, key, value, className = '') => ({ label, key, value, className });
const group = (label, options) => ({ label, options });
const make = (key, classes, values) => values.map(([label, value]) => option(label, key, value, classes ? `fmt-${key}-${value}` : ''));

export const SPEECH_STYLE_GROUP = group('말투', make('speech', false, [
  ['보통', 'say'], ['외침', 'shout'], ['속삭임', 'whisper'], ['전화 너머', 'phone'], ['메아리', 'echo'], ['노래', 'sing'],
]));
const MONOLOGUE = group('독백 연출', make('delivery', false, [
  ['몽글한 독백', 'thought'], ['차가운 혼잣말', 'aside'],
]));
const MARKS = group('모양', [
  option('굵게', 'bold', true, 'fmt-bold'), option('기울임', 'italic', true, 'fmt-italic'),
  option('밑줄', 'underline', true, 'fmt-underline'), option('취소선', 'strike', true, 'fmt-strike'),
]);
const SIZES = group('크기', make('size', true, [['작게', 'small'], ['크게', 'large'], ['아주 크게', 'xlarge']]));
const COLORS = group('글자색', make('tone', true, [
  ['빨강', 'red'], ['파랑', 'blue'], ['금색', 'gold'], ['회색', 'gray'], ['테마색', 'accent'],
]));
const FONTS = group('글꼴', make('face', true, [
  ['일기체', 'diary'], ['기록체', 'archive'], ['문예 명조', 'classic'], ['고운 바탕', 'linen'],
  ['단정 고딕', 'clean'], ['말랑 둥근', 'roundplay'], ['낙서 손글씨', 'scribble'],
]));
const HIGHLIGHT = group('형광펜', make('highlight', true, [
  ['노란 형광펜', 'yellow'], ['민트 형광펜', 'mint'], ['라벤더 형광펜', 'lavender'],
]));
const ALIGN = group('정렬', make('align', false, [['가운데', 'center'], ['오른쪽', 'right']]));
const LAYOUT = group('문단', make('layout', true, [['인용선', 'quote'], ['한 줄 표제', 'heading'], ['메모장 파일', 'notepad'], ['공문서', 'official']]));
const MOTION = group('등장', make('anim', false, [
  ['타자', 'typewriter'], ['타자 소리', 'typewriterSound'], ['떨림', 'tremble'], ['빛남', 'glow'],
  ['흐릿하게 나타남', 'blur'], ['물결', 'wave'], ['무지개', 'rainbow'], ['깜빡임', 'flicker'],
]));

export const TEXT_STYLE_GROUPS = [MARKS, SIZES, COLORS, FONTS, HIGHLIGHT, ALIGN, LAYOUT, MONOLOGUE, MOTION];
export const TEXT_STYLE_OPTIONS = TEXT_STYLE_GROUPS.flatMap(({ options }) => options);
export const INLINE_STYLE_GROUPS = [MARKS, SIZES, COLORS, FONTS, HIGHLIGHT, MONOLOGUE];
export const INLINE_STYLE_OPTIONS = INLINE_STYLE_GROUPS.flatMap(({ options }) => options);
export const ALL_STYLE_OPTIONS = [...SPEECH_STYLE_GROUP.options, ...TEXT_STYLE_OPTIONS];

export function authorStyleChoices(type, inline = false) {
  if (inline) return INLINE_STYLE_GROUPS;
  if (type === 'dialogue') return [SPEECH_STYLE_GROUP, ...TEXT_STYLE_GROUPS];
  return TEXT_STYLE_GROUPS;
}

/** @param {string} source */
export function decodeTextStyles(source) {
  const styles = {};
  const unknown = [];
  const labels = String(source).split(/[,，|]/).map((s) => s.trim()).filter(Boolean);
  for (const label of labels) {
    const item = ALL_STYLE_OPTIONS.find((entry) => entry.label === label.replace(/\s+/g, ' '));
    if (item) styles[item.key] = item.value;
    else unknown.push(label);
  }
  return { styles, unknown };
}
