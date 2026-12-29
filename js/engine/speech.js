// @ts-check
/** 지문 속 대사("…"로만 된 문단)를 한꺼번에 꾸미는 작품 설정 (meta.speech). 문장에 직접 넣은 꾸미기가 먼저예요. */
export const SPEECH_STYLES = Object.freeze({
  gold: { label: '금색', format: { tone: 'gold' } },
  accent: { label: '테마색', format: { tone: 'accent' } },
  bold: { label: '굵게', format: { bold: true } },
  quote: { label: '옆줄', format: { layout: 'quote' } },
  dim: { label: '지문만 살짝 흐리게 (한 화면)', format: {} },
});

export function isSpoken(text) {
  const s = String(text ?? '').trim();
  return s.length > 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith('“') && s.endsWith('”')));
}

export const SPEAKER_MAX = 24;
/** 대사 이름표: 'me'(드림주 이름) 또는 이름 글자. 아니면 '' */
export function cleanSpeaker(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, SPEAKER_MAX) : '';
}
/** 한 화면 모드에서는 말풍선 대사도 같은 글상자에 이름표를 달아 보여 줘요 (속마음·외침 같은 종류는 원래 모양) */
export function stageSpeech(block, nameOf) {
  if (block?.type !== 'dialogue' || (block.kind && block.kind !== 'say')) return block;
  const { character, presentation, kind, ...rest } = block;
  return { ...rest, type: 'narration', who: character === 'me' ? 'me' : cleanSpeaker(nameOf(character)) };
}

export function styleSpeech(block, style) {
  const look = typeof style === 'string' && Object.hasOwn(SPEECH_STYLES, style) ? SPEECH_STYLES[style] : null;
  if (!look || !(isSpoken(block?.text) || block?.who)) return block;
  return { ...block, format: { ...look.format, ...(block.format ?? {}) } };
}
