// Publication reading flow; independent of the catalog's 'general' label.
export const INSTALLMENT_MODES = {
  standalone: '단편 · 기존 읽기',
  ongoing: '연재 중 · 다음 화로 이어 읽기',
  complete: '완결 연재 · 마지막 화에서 마무리',
};

export function normalizeInstallmentMode(value) {
  return value === 'ongoing' || value === 'complete' ? value : 'standalone';
}

export function installmentMode(story) {
  return story?.meta?.plainProse === true ? 'standalone' : normalizeInstallmentMode(story?.meta?.installmentMode);
}

export function withInstallmentMode(story, value) {
  const meta = { ...story.meta };
  const mode = normalizeInstallmentMode(value);
  if (meta.plainProse !== true && mode !== 'standalone') meta.installmentMode = mode;
  else delete meta.installmentMode;
  return { ...story, meta };
}

export function draftReadingStory(story, storage) {
  const mode = storage?.get(`editor:publish:${story.meta.id}`, {})?.installmentMode;
  return mode === undefined ? story : withInstallmentMode(story, mode);
}

export function orderedEpisodeIds(story) {
  const ids = Object.keys(story?.scenes ?? {});
  const start = ids.indexOf(story?.start);
  if (start > 0) ids.unshift(...ids.splice(start, 1));
  return ids;
}
