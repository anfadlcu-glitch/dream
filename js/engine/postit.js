/** Allowlisted visual options for an author's sticky note. Never accepts CSS, URLs or HTML. */
export const POSTIT_COLORS = ['yellow', 'pink', 'sky', 'green', 'purple'];
export const POSTIT_TEXT_LIMIT = 200;
export const POSTIT_LABEL_LIMIT = 32;

export const POSTIT_STYLE_NAMES = Object.freeze({
  font: Object.freeze({ classic: '문예 명조', linen: '고운 바탕', clean: '단정 고딕', roundplay: '말랑 둥근', scribble: '낙서 손글씨' }),
  ink: Object.freeze({ black: '검정', red: '빨강', blue: '파랑', pencil: '연필' }),
  tilt: Object.freeze({ left: '왼쪽', right: '오른쪽', 'strong-right': '오른쪽 크게', none: '반듯하게' }),
  align: Object.freeze({ left: '왼쪽', center: '가운데', right: '오른쪽' }),
});

export const POSTIT_STYLE_KEYS = Object.freeze({ 글꼴: 'font', 잉크: 'ink', 기울기: 'tilt', 정렬: 'align', 표지: 'label' });

export function postitStyleValue(key, raw) {
  const options = POSTIT_STYLE_NAMES[key];
  if (!options || typeof raw !== 'string') return undefined;
  const value = raw.trim();
  return Object.hasOwn(options, value) ? value : Object.keys(options).find((id) => options[id] === value);
}

export function postitLabel(value) {
  return typeof value === 'string' ? value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, POSTIT_LABEL_LIMIT) : '';
}

export function normalizePostitNote(raw) {
  const note = {
    color: POSTIT_COLORS.includes(raw?.color) ? raw.color : 'yellow',
    text: String(raw?.text ?? '').slice(0, POSTIT_TEXT_LIMIT),
  };
  for (const [key, presets] of Object.entries(POSTIT_STYLE_NAMES)) {
    const value = raw?.[key];
    if (typeof value === 'string' && Object.hasOwn(presets, value)) note[key] = value;
  }
  const label = postitLabel(raw?.label);
  if (label) note.label = label;
  return note;
}
