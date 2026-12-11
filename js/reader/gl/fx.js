// 어떤 연출을 three.js로 그리는지 한곳에 모아 둬요. 여기 없는 연출은 원래 CSS로 그려요.
import { rainGlass, dustLight, burnCut, pageCut } from './effects.js?v=1';

/** [화면: …] 효과 (screen-effects.js의 id) */
export const GL_SCREEN = Object.freeze({ 'rain-glass': rainGlass, 'dust-light': dustLight });
/** [전환: …] (cut-presets.js의 id) */
export const GL_CUTS = Object.freeze({ burn: burnCut, page: pageCut });

export const isGlBlock = (block) => Boolean(
  (block.type === 'cut' && GL_CUTS[block.style]) ||
  GL_SCREEN[block.screenFx] || (block.type === 'effect' && GL_SCREEN[block.effect]));
