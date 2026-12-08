/**
 * 화면 연출
 *   한 번:   shake(흔들림) flash / flash-red(번쩍) blackout(암전) whiteout(화이트아웃)
 *            glitch(화면 깨짐) zoom(쿵 다가옴) heartbeat(심장 박동) dizzy(어지러움) vibrate(진동)
 *   입자:    rain(비) snow(눈) petals(꽃잎) hearts(하트) sparkle(반짝이) — 몇 초 동안 화면 위로 떨어짐
 *   글:      bigtext(큰 글씨 한 줄)
 * 독자가 '연출 효과 끄기'를 켜면: 큰 글씨만 조용히 보여 주고 나머지는 전부 건너뜀
 * 불러오기로 다시 그릴 때도 큰 글씨만 보여 줌
 */
import { el } from '../dom.js';
import { blackoutTiming } from '../../engine/blackout.js';
import { cinematicEffect } from '../../engine/screen-effects.js';
import { drawCinematic } from '../cinematic.js';
import { fxColor } from '../../engine/effect-options.js';

const PARTICLES = {
  rain: { count: 70, glyph: '', ms: 3600 },
  snow: { count: 45, glyph: '❄', ms: 4200 },
  petals: { count: 32, glyph: '🌸', ms: 4200 },
  hearts: { count: 26, glyph: '♥', ms: 3600 },
  sparkle: { count: 30, glyph: '✦', ms: 3000 },
  leaves: { count: 28, glyph: '🍂', ms: 4600 },
  fireflies: { count: 24, glyph: '', ms: 4200 },
  confetti: { count: 60, glyph: '', ms: 3400 },
  drip: { count: 18, glyph: '', ms: 3600 },
  stars: { count: 34, glyph: '★', ms: 3400 },
  bubbles: { count: 26, glyph: '', ms: 4200 },
  ash: { count: 40, glyph: '', ms: 4600 },
};
// 화면 전체(독자 화면)에 잠깐 붙였다 떼는 효과: [클래스, 시간]
const STAGE = { shake: ['fx-shake', 500], glitch: ['fx-glitch', 700], zoom: ['fx-zoom', 600], dizzy: ['fx-dizzy', 1600], quake: ['fx-quake', 1200], ripple: ['fx-ripple', 1800], rewind: ['fx-rewind', 1400] };
// 화면 위에 잠깐 덮는 막: [클래스, 시간]
const LAYERS = {
  flash: ['fx-flash', 450],
  'flash-red': ['fx-flash red', 450],
  blackout: ['fx-blackout', 1400],
  whiteout: ['fx-whiteout', 1600],
  heartbeat: ['fx-heartbeat', 1700],
  static: ['fx-static', 1200],
  siren: ['fx-siren', 2400],
  spotlight: ['fx-spotlight', 2600],
  crack: ['fx-crack', 2200],
  blush: ['fx-blush', 2200],
  bloom: ['fx-bloom', 2000],
  flicker: ['fx-flicker', 1600],
  ink: ['fx-ink', 2400],
};

const rand = (min, max) => min + Math.random() * (max - min);

function particles(kind) {
  const { count, glyph, ms } = PARTICLES[kind];
  const layer = el('div', { class: `fx-particles p-${kind}`, 'aria-hidden': 'true' });
  for (let i = 0; i < count; i++) {
    layer.append(el('span', {
      text: glyph,
      vars: {
        '--x': `${rand(0, 100).toFixed(1)}vw`,
        '--drift': `${rand(-12, 12).toFixed(1)}vw`,
        '--delay': `${rand(0, ms * 0.45).toFixed(0)}ms`,
        '--dur': `${rand(ms * 0.45, ms * 0.6).toFixed(0)}ms`,
        '--size': `${rand(0.7, 1.4).toFixed(2)}`,
        '--spin': `${rand(-200, 200).toFixed(0)}deg`,
      },
    }));
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), ms + 200);
}

export async function drawEffect(block, ctx) {
  const quiet = ctx.instant || ctx.reduceMotion;

  if (block.effect === 'bigtext') {
    ctx.append(el('p', { class: `b-bigtext${quiet ? '' : ' enter'}`, text: ctx.text(block.text ?? '') }));
    return;
  }
  if (quiet) return;
  const cinematic = cinematicEffect(block.effect);
  if (cinematic) return drawCinematic(cinematic, ctx, { color: block.screenColor, ms: block.screenMs });
  ctx.playOnce?.(); // 문장이 없는 화면 연출과 [소리]를 겹쳐 써도 함께 시작

  if (block.effect === 'vibrate') {
    ctx.vibrate?.([120, 60, 120]);
    return;
  }
  if (PARTICLES[block.effect]) {
    particles(block.effect);
    await ctx.wait(900); // 입자는 계속 떨어지고, 글은 조금 뒤에 이어서 읽을 수 있게
    return;
  }
  if (block.effect === 'glitch' && (block.strength || block.ms)) {
    // [글리치] 강도·시간: 약함 = 글자만 살짝 / 보통 = 화면이 어긋남 / 강함 = 줄무늬 잡음 + 색 번짐
    // 빠른 번쩍임은 없음 (반복은 0.4초보다 빠르지 않게, 5초까지)
    const strength = block.strength ?? 'normal';
    const ms = Math.min(5000, block.ms ?? 1000);
    const cls = `fx-glitch2 g-${strength}`;
    ctx.stage.classList.remove('fx-glitch2', 'g-weak', 'g-normal', 'g-strong');
    void ctx.stage.offsetWidth;
    ctx.stage.classList.add(...cls.split(' '));
    const layer = strength === 'strong' ? el('div', { class: 'fx-layer fx-scan', 'aria-hidden': 'true' }) : null;
    if (layer) document.body.append(layer);
    if (strength !== 'weak') ctx.vibrate?.([30, 60, 30]);
    await ctx.wait(ms);
    ctx.stage.classList.remove('fx-glitch2', 'g-weak', 'g-normal', 'g-strong');
    layer?.remove();
    return;
  }
  if (STAGE[block.effect]) {
    const [cls, ms] = STAGE[block.effect];
    ctx.stage.classList.remove(cls);
    void ctx.stage.offsetWidth; // 연달아 써도 다시 움직이게
    ctx.stage.classList.add(cls);
    await ctx.wait(ms);
    ctx.stage.classList.remove(cls);
    return;
  }
  const [cls, legacyMs] = LAYERS[block.effect] ?? [];
  const timing = block.effect === 'blackout' ? blackoutTiming(block.blackoutHoldMs) : null;
  const custom = timing?.hold != null;
  const ms = timing?.total ?? legacyMs;
  if (!cls) return;
  if (block.effect === 'heartbeat') {
    ctx.vibrate?.([80, 120, 80, 500, 80, 120, 80]);
  }
  const tint = block.effect === 'blackout' ? fxColor(block.blackoutColor) : null; // 작가가 고른 암전 색
  const vars = { ...(custom ? { '--blackout-hold': `${timing.hold}ms` } : {}), ...(tint ? { '--fx-tint': tint } : {}) };
  const layer = el('div', { class: `fx-layer ${cls}${custom ? ' fx-blackout-custom' : ''}`, 'aria-hidden': 'true',
    ...(Object.keys(vars).length ? { vars } : {}) });
  document.body.append(layer);
  const unregister = ctx.onDispose?.(() => layer.remove());
  try { await ctx.wait(ms); }
  finally { unregister?.(); layer.remove(); }
}
