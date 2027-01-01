/**
 * 화면 연출
 *   한 번:   shake(흔들림) flash / flash-red(번쩍) blackout(암전) whiteout(화이트아웃)
 *            glitch(화면 깨짐) zoom(쿵 다가옴) heartbeat(심장 박동) dizzy(어지러움) vibrate(진동)
 *   입자:    rain(비) snow(눈) petals(꽃잎) hearts(하트) sparkle(반짝이) — 몇 초 동안 화면 위로 떨어짐
 *   글:      bigtext(큰 글씨 한 줄) sfxword([효과글자] 크게 나왔다 다음 문장에서 사라짐 → sfx-word.js)
 * 독자가 '연출 효과 끄기'를 켜면: 큰 글씨만 조용히 보여 주고 나머지는 전부 건너뜀
 * 불러오기로 다시 그릴 때도 큰 글씨만 보여 줌
 */
import { el } from '../dom.js';
import { blackoutTiming } from '../../engine/blackout.js?v=fxs3';
import { cinematicEffect } from '../../engine/screen-effects.js?v=fxs3';
import { drawCinematic } from '../cinematic.js?v=fxs3';
import { playGl } from '../gl/runtime.js?v=fxs3';
import { GL_PARTICLES, GL_LAYERS, GL_WARP, snapPage } from '../gl/fx.js?v=fxs3';
import { fxColor, fxMs, fxGlyph, fxAmount, fxRgba, fxScale, fxStrength } from '../../engine/effect-options.js?v=fxs3';
import { drawSfxWord } from '../sfx-word.js?v=sw1';
import { meteorFall } from './meteor.js?v=fxs3';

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

// 작가가 고른 색을 덮개에 넣을 때의 투명도 (bloom은 바깥 고리도)
const TINT_ALPHA = { flash: 0.95, 'flash-red': 0.7, whiteout: 1, heartbeat: 0.55, blush: 0.5, bloom: 0.5, spotlight: 0.92, flicker: 1, ink: 0.95 };

/**
 * look: 작가가 정한 모양(이모지)·양·색·길이·크기·진하기.
 * host·box: 편집기처럼 화면 일부에만 그릴 때 그 칸, loop: 계속 날리기, onLayer: 만든 덮개를 돌려받기
 */
export function particles(kind, look = {}) {
  const base = PARTICLES[kind];
  const glyph = fxGlyph(look.glyph);
  const ms = fxMs(look.ms) ?? base.ms;
  const count = Math.round(base.count * (fxAmount(look.amount) ?? 1));
  const color = fxColor(look.color);
  // three.js로 그릴 수 있으면 입체 입자로 (안 되면 아래의 글자 입자)
  const strength = Math.min(1, fxStrength(look.strength) ?? 1);
  const gl = playGl(GL_PARTICLES[kind]({ glyph, amount: fxAmount(look.amount) ?? 1, color, ms, size: look.size, loop: Boolean(look.loop), full: true }),
    look.loop ? Infinity : ms + 300, look.box ?? null, strength);
  if (gl) { look.onLayer?.(gl); return ms; }
  // 그림 입자(비·반딧불 등)에 이모지를 주면 글자 입자로 바꿔 그려요
  const layer = el('div', { class: `fx-particles p-${glyph && !base.glyph ? 'emoji' : kind}${strength < 1 ? ' fx-faint' : ''}`, 'aria-hidden': 'true',
    vars: { ...(color ? { '--fx-p-color': color, '--fx-p-glow': fxRgba(color, 0.6) } : {}), ...(strength < 1 ? { '--fx-fade': String(strength) } : {}) } });
  for (let i = 0; i < count; i++) {
    layer.append(el('span', {
      text: glyph ?? base.glyph,
      vars: {
        '--x': `${rand(0, 100).toFixed(1)}vw`,
        '--drift': `${rand(-12, 12).toFixed(1)}vw`,
        '--delay': `${rand(0, ms * 0.45).toFixed(0)}ms`,
        '--dur': `${rand(ms * 0.45, ms * 0.6).toFixed(0)}ms`,
        '--size': `${(rand(0.7, 1.4) * (look.size ?? 1)).toFixed(2)}`,
        '--spin': `${rand(-200, 200).toFixed(0)}deg`,
      },
    }));
  }
  (look.host ?? document.body).append(layer);
  look.onLayer?.(layer);
  setTimeout(() => layer.remove(), ms + 200);
  return ms;
}

export async function drawEffect(block, ctx) {
  const quiet = ctx.instant || ctx.reduceMotion;

  if (block.effect === 'bigtext') {
    ctx.append(el('p', { class: `b-bigtext${quiet ? '' : ' enter'}`, text: ctx.text(block.text ?? '') }));
    return;
  }
  if (block.effect === 'sfxword') return drawSfxWord(block, ctx);
  if (quiet) return;
  const cinematic = cinematicEffect(block.effect);
  if (cinematic) return drawCinematic(cinematic, ctx, { color: block.screenColor, ms: block.screenMs, strength: block.screenStrength });
  ctx.playOnce?.(); // 문장이 없는 화면 연출과 [소리]를 겹쳐 써도 함께 시작

  if (block.effect === 'vibrate') {
    ctx.vibrate?.([120, 60, 120]);
    return;
  }
  if (block.effect === 'meteor') {
    await meteorFall(ctx, fxScale(block.screenScale) ?? 1);
    return;
  }
  if (PARTICLES[block.effect]) {
    particles(block.effect, { glyph: block.screenGlyph, amount: block.screenAmount, color: block.screenColor, ms: block.screenMs, size: fxScale(block.screenScale) ?? 1, strength: block.screenStrength,
      host: ctx.fxHost, box: ctx.fxHost, loop: ctx.fxLoop, onLayer: (layer) => ctx.onDispose?.(() => layer.remove()) });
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
  const strength = fxStrength(block.screenStrength) ?? 1;
  // 물결·노이즈·되감기: 보이는 본문을 그림으로 떠서 three.js가 휘어요 (안 되면 아래 CSS)
  if (GL_WARP[block.effect]) {
    const ms = fxMs(block.screenMs) ?? (STAGE[block.effect] ?? LAYERS[block.effect])[1];
    const glBox = ctx.cinematicScroller ?? (ctx.insideScroller ? ctx.stage.parentElement : null);
    const snap = snapPage(ctx.stage, glBox);
    const gl = snap ? playGl(GL_WARP[block.effect](snap, { strength }), ms, snap.box) : null;
    if (gl) {
      const unregisterGl = ctx.onDispose?.(() => gl.remove());
      try { await ctx.wait(ms); }
      finally { unregisterGl?.(); gl.remove(); }
      return;
    }
  }
  if (STAGE[block.effect]) {
    const [cls, baseMs] = STAGE[block.effect];
    const ms = fxMs(block.screenMs) ?? baseMs;
    // 지진은 길어져도 느려지지 않게 흔들림을 되풀이해요
    const times = block.effect === 'quake' ? Math.max(1, Math.round(ms / baseMs)) : 1;
    const own = { '--fx-s': strength === 1 ? '' : String(strength), '--fx-ms': ms === baseMs ? '' : `${Math.round(ms / times)}ms`, '--fx-times': times === 1 ? '' : String(times) };
    for (const [name, value] of Object.entries(own)) if (value) ctx.stage.style.setProperty(name, value);
    ctx.stage.classList.remove(cls);
    void ctx.stage.offsetWidth; // 연달아 써도 다시 움직이게
    ctx.stage.classList.add(cls);
    await ctx.wait(ms);
    ctx.stage.classList.remove(cls);
    for (const name of Object.keys(own)) ctx.stage.style.removeProperty(name);
    return;
  }
  const [cls, legacyMs] = LAYERS[block.effect] ?? [];
  const timing = block.effect === 'blackout' ? blackoutTiming(block.blackoutHoldMs) : null;
  const custom = timing?.hold != null;
  const ownMs = timing ? null : fxMs(block.screenMs); // [효과: 번쩍 | 2초]
  const ms = timing?.total ?? ownMs ?? legacyMs;
  if (!cls) return;
  // 유리깨짐·스포트라이트: three.js로 그릴 수 있으면 그쪽으로 (미리보기 칸에서는 그 칸 안에만)
  const glBox = ctx.cinematicScroller ?? (ctx.insideScroller ? ctx.stage.parentElement : null);
  const glLayer = GL_LAYERS[block.effect] ? playGl(GL_LAYERS[block.effect]({ color: fxColor(block.screenColor) }), ms, glBox, Math.min(1, strength)) : null;
  if (glLayer) {
    const unregisterGl = ctx.onDispose?.(() => glLayer.remove());
    try { await ctx.wait(ms); }
    finally { unregisterGl?.(); glLayer.remove(); }
    return;
  }
  if (block.effect === 'heartbeat') {
    ctx.vibrate?.([80, 120, 80, 500, 80, 120, 80]);
  }
  // 작가가 고른 색: 암전은 그대로, 다른 덮개는 효과마다 알맞은 투명도로
  const tint = block.effect === 'blackout' ? fxColor(block.blackoutColor)
    : TINT_ALPHA[block.effect] ? fxRgba(block.screenColor, TINT_ALPHA[block.effect]) : null;
  const vars = { ...(custom ? { '--blackout-hold': `${timing.hold}ms` } : {}), ...(tint ? { '--fx-tint': tint } : {}),
    ...(tint && block.effect === 'bloom' ? { '--fx-tint-2': fxRgba(block.screenColor, 0.18) } : {}),
    ...(ownMs ? { '--fx-ms': `${ownMs}ms` } : {}), ...(strength < 1 ? { '--fx-fade': String(strength) } : {}) };
  const layer = el('div', { class: `fx-layer ${cls}${custom ? ' fx-blackout-custom' : ''}${ownMs ? ' fx-timed' : ''}${strength < 1 ? ' fx-faint' : ''}`, 'aria-hidden': 'true',
    ...(Object.keys(vars).length ? { vars } : {}) });
  (ctx.fxHost ?? document.body).append(layer);
  const unregister = ctx.onDispose?.(() => layer.remove());
  try { await ctx.wait(ms); }
  finally { unregister?.(); layer.remove(); }
}
