// @ts-check
/** 지문 속 대사("…"로만 된 문단)를 한꺼번에 꾸미는 작품 설정 (meta.speech). 문장에 직접 넣은 꾸미기가 먼저예요. */
export const SPEECH_STYLES = Object.freeze({
  gold: { label: '금색', format: { tone: 'gold' } },
  accent: { label: '테마색', format: { tone: 'accent' } },
  bold: { label: '굵게', format: { bold: true } },
  quote: { label: '옆줄', format: { layout: 'quote' } },
});

export function isSpoken(text) {
  const s = String(text ?? '').trim();
  return s.length > 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith('“') && s.endsWith('”')));
}

export function styleSpeech(block, style) {
  const look = typeof style === 'string' && Object.hasOwn(SPEECH_STYLES, style) ? SPEECH_STYLES[style] : null;
  if (!look || !isSpoken(block?.text)) return block;
  return { ...block, format: { ...look.format, ...(block.format ?? {}) } };
}
