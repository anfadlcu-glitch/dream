// Author cues live in the current scene only, never in reader preferences.
export const SCENE_MODE_EFFECTS = Object.freeze([
  { id: 'scene-dark', label: '장면 다크', desc: '여기부터 현재 장면을 어둡게 읽어요. 독자의 설정은 그대로예요.' },
  { id: 'scene-mode-reset', label: '원래 모드로', desc: '이 줄부터 독자가 원래 고른 화면으로 돌아가요.' },
]);
const compact = (name) => String(name ?? '').normalize('NFKC').replace(/\s+/g, '');
export const sceneModeEffect = (name) =>
  SCENE_MODE_EFFECTS.find(({ id, label }) => name === id || compact(name) === compact(label));

export function sceneDarkFromTrail(blocks = [], trail = []) {
  let dark = false;
  for (const { index } of trail) {
    const block = blocks[index];
    if (block?.type === 'effect') {
      if (block.effect === 'scene-dark') dark = true;
      if (block.effect === 'scene-mode-reset') dark = false;
    }
  }
  return dark;
}

export const showSceneDark = (dark, settings) => Boolean(dark && !settings.reduceMotion && !settings.readAll);
