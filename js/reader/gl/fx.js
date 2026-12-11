// 어떤 연출을 three.js로 그리는지 한곳에 모아 둬요. 여기 없는 연출은 원래 CSS로 그려요.
import { rainGlass, dustLight, burnCut, pageCut } from './effects.js?v=1';
import { particlesFx, GL_PARTICLE_KINDS } from './particles.js?v=2';

/** [화면: …] 효과 (screen-effects.js의 id) */
export const GL_SCREEN = Object.freeze({ 'rain-glass': rainGlass, 'dust-light': dustLight });
/** [전환: …] (cut-presets.js의 id) */
export const GL_CUTS = Object.freeze({ burn: burnCut, page: pageCut });

/** [효과: 비·눈·꽃잎…] 날리는 효과 (screen-fx.js의 id) */
export const GL_PARTICLES = Object.freeze(Object.fromEntries(GL_PARTICLE_KINDS.map((kind) => [kind, (look) => particlesFx(kind, look)])));

export const isGlBlock = (block) => Boolean(
  Object.hasOwn(GL_PARTICLES, block.effect ?? '') || Object.hasOwn(GL_PARTICLES, block.screenFx ?? '') ||
  (block.type === 'cut' && GL_CUTS[block.style]) ||
  GL_SCREEN[block.screenFx] || (block.type === 'effect' && GL_SCREEN[block.effect]));
