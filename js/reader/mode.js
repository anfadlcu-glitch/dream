// 밝은 화면 / 어두운 화면 바꾸기 (설정은 settings.dark, 이 브라우저의 모든 페이지에 적용)
export const THEME_COLORS = { light: '#FFFFFF', dark: '#09090B' };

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
