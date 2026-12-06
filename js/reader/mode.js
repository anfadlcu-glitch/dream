// 밝은 화면 / 어두운 화면 바꾸기 (설정은 settings.dark, 이 브라우저의 모든 페이지에 적용)
export const THEME_COLORS = { light: '#FFFFFF', dark: '#09090B' };

/** 작품 추천 / 독자의 작품별 선택은 정해진 두 값만 허용해요. */
export function normalizeReadingMode(value) {
  return value === 'dark' || value === 'light' ? value : null;
}

export function initialReadingRecommendation(saved, meta, publication) {
  // 'none'도 선택이에요. 발행한 작품은 다른 기기에서 열어도 서버의 설정을 보존해요.
  return normalizeReadingMode(saved?.readingMode ??
    (publication ? publication.reading_mode : meta?.readingMode)) ?? 'none';
}

export function applyMode(dark) {
  const mode = dark ? 'dark' : 'light';
  document.documentElement.dataset.mode = mode;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[mode]);
}

/** 저장하고 바로 적용 */
export function setDark(storage, dark) {
  storage.set('settings', { ...storage.get('settings', {}), dark: Boolean(dark) });
  applyMode(dark);
}
