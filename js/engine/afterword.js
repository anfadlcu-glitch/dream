// @ts-check
/** 다 읽은 뒤 엔딩 카드 대신 보여 줄 「작가의 말」 (비하인드·후기). 꺼 두어도 써 둔 글은 원고에 남아요. */
export const AFTERWORD_MAX = 5000;

/** @param {any} value */
export function cleanAfterword(value) {
  if (!value || typeof value !== 'object') return null;
  const text = Array.from(typeof value.text === 'string' ? value.text.replace(/\r\n?/g, '\n') : '').slice(0, AFTERWORD_MAX).join('');
  const on = value.on === true;
  return on || text.trim() ? { on, text } : null;
}

/** 독자에게 보여 줄 글 (꺼져 있거나 비었으면 빈 글) @param {any} story */
export function afterwordText(story) {
  const note = cleanAfterword(story?.meta?.afterword);
  return note?.on ? note.text.trim() : '';
}
