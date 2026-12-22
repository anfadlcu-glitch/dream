// 어떤 연출을 three.js로 그리는지 한곳에 모아 둬요. 여기 없는 연출은 원래 CSS로 그려요.
import { rainGlass, dustLight, burnCut, pageCut } from './effects.js?v=2';
import { bloodDrips } from './effects2.js?v=6';
import { eyelidsCut, doorCut, doorGap, cctvNoise, emergencySweep, lampAfterglow, filmLeak, passingShadow, glassCrack, spotlight } from './effects3.js?v=3';
import { particlesFx, GL_PARTICLE_KINDS } from './particles.js?v=fxs2';
import { GL_WARP, GL_CUT_SNAP, inkBloom, sirenSweep, tubeFlicker, lensBloom, snapPage } from './effects4.js?v=fxs2';

/** [화면: …] 효과 (screen-effects.js의 id) */
export const GL_SCREEN = Object.freeze({
  'rain-glass': rainGlass, 'dust-light': dustLight, 'door-gap': doorGap, 'cctv-skip': cctvNoise,
  'emergency-sweep': emergencySweep, 'lamp-afterglow': lampAfterglow, 'film-leak': filmLeak, 'passing-shadow': passingShadow,
});
/** three.js 그림 위에 CSS도 같이 두는 연출 (CCTV: 테두리·REC·시각 글자는 CSS) */
export const GL_WITH_CSS = Object.freeze(new Set(['cctv-skip']));
/** [효과: 유리깨짐] [효과: 스포트라이트] (screen-fx.js의 덮개) */
export const GL_LAYERS = Object.freeze({ crack: glassCrack, spotlight, ink: inkBloom, siren: sirenSweep, flicker: tubeFlicker, bloom: lensBloom });
/** [효과: 물결·노이즈·되감기] 지금 보이는 본문을 그림으로 떠서 휘어요 (못 뜨면 원래 CSS) */
export { GL_WARP, snapPage };
/** [전환: 시야] [전환: 잔상] 보이는 본문을 떠서 그려요 (못 뜨면 원래 CSS) */
export { GL_CUT_SNAP };
/** [피] 글씨에서 흘러내리는 피 */
export { bloodDrips };
/** [전환: …] (cut-presets.js의 id) */
export const GL_CUTS = Object.freeze({ burn: burnCut, page: pageCut, eyelids: eyelidsCut, door: doorCut });

/** three.js로 그릴 때는 3D 장면이 충분히 보이도록 조금 더 길게 (작가가 길이를 정하면 그 길이) */
export const GL_MS = Object.freeze({
  eyelids: 2000, door: 2000, adapt: 1300, dissolve: 1600,
  'door-gap': 2600, 'emergency-sweep': 2600, 'lamp-afterglow': 2600, 'film-leak': 2600, 'passing-shadow': 1700,
});

/** [효과: 비·눈·꽃잎…] 날리는 효과 (screen-fx.js의 id) */
export const GL_PARTICLES = Object.freeze(Object.fromEntries(GL_PARTICLE_KINDS.map((kind) => [kind, (look) => particlesFx(kind, look)])));

/** 종이 소품 (js/reader/gl/paper3d*.js): 쪽지·구겨진 종이·조각 퍼즐·종이 뒤집기·포스트잇·매니저 노트·일지·MVP 수첩·사진첩·편지·영수증·사진·달력·문서 … */
const PAPER_3D = new Set(['note', 'crumple', 'jigsaw', 'postit', 'managerNote', 'journal', 'mvpnote', 'album', 'tactile', 'ink', 'redact', 'poster', 'compare', 'letter', 'receipt', 'photo', 'calendar', 'document', 'dice', 'flashlight', 'countdown', 'teary', 'breath', 'voice', 'random', 'music']);
export const isGlBlock = (block) => Boolean(block.fx === 'blood' || block.type === 'deduce' || block.effect === 'meteor' || block.screenFx === 'meteor' ||
  PAPER_3D.has(block.type) || (block.type === 'deposit' && block.style === 'book') || (block.type === 'input' && block.style === 'lock' && Boolean(block.dial)) ||
  Object.hasOwn(GL_LAYERS, block.effect ?? '') || Object.hasOwn(GL_LAYERS, block.screenFx ?? '') ||
  Object.hasOwn(GL_WARP, block.effect ?? '') || Object.hasOwn(GL_WARP, block.screenFx ?? '') ||
  Object.hasOwn(GL_PARTICLES, block.effect ?? '') || Object.hasOwn(GL_PARTICLES, block.screenFx ?? '') ||
  (block.type === 'cut' && (GL_CUTS[block.style] || GL_CUT_SNAP[block.style])) ||
  GL_SCREEN[block.screenFx] || (block.type === 'effect' && GL_SCREEN[block.effect]));
