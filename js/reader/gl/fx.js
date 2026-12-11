// 어떤 연출을 three.js로 그리는지 한곳에 모아 둬요. 여기 없는 연출은 원래 CSS로 그려요.
import { rainGlass, dustLight, burnCut, pageCut } from './effects.js?v=2';
import { eyelidsCut, doorCut, doorGap, cctvNoise, emergencySweep, lampAfterglow, filmLeak, passingShadow, glassCrack, spotlight, bloodDrips } from './effects2.js?v=3';
import { particlesFx, GL_PARTICLE_KINDS } from './particles.js?v=2';

/** [화면: …] 효과 (screen-effects.js의 id) */
export const GL_SCREEN = Object.freeze({
  'rain-glass': rainGlass, 'dust-light': dustLight, 'door-gap': doorGap, 'cctv-skip': cctvNoise,
  'emergency-sweep': emergencySweep, 'lamp-afterglow': lampAfterglow, 'film-leak': filmLeak, 'passing-shadow': passingShadow,
});
/** three.js 그림 위에 CSS도 같이 두는 연출 (CCTV: 테두리·REC·시각 글자는 CSS) */
export const GL_WITH_CSS = Object.freeze(new Set(['cctv-skip']));
/** [효과: 유리깨짐] [효과: 스포트라이트] (screen-fx.js의 덮개) */
export const GL_LAYERS = Object.freeze({ crack: glassCrack, spotlight });
/** [피] 글씨에서 흘러내리는 피 */
export { bloodDrips };
/** [전환: …] (cut-presets.js의 id) */
export const GL_CUTS = Object.freeze({ burn: burnCut, page: pageCut, eyelids: eyelidsCut, door: doorCut });

/** [효과: 비·눈·꽃잎…] 날리는 효과 (screen-fx.js의 id) */
export const GL_PARTICLES = Object.freeze(Object.fromEntries(GL_PARTICLE_KINDS.map((kind) => [kind, (look) => particlesFx(kind, look)])));

export const isGlBlock = (block) => Boolean(block.fx === 'blood' ||
  Object.hasOwn(GL_LAYERS, block.effect ?? '') || Object.hasOwn(GL_LAYERS, block.screenFx ?? '') ||
  Object.hasOwn(GL_PARTICLES, block.effect ?? '') || Object.hasOwn(GL_PARTICLES, block.screenFx ?? '') ||
  (block.type === 'cut' && GL_CUTS[block.style]) ||
  GL_SCREEN[block.screenFx] || (block.type === 'effect' && GL_SCREEN[block.effect]));
