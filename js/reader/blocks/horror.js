import { drawWalkie } from './walkie.js?v=fxs2';
import { drawCabinet } from './cabinet.js';
/**
 * 호러·방탈출 기믹 (16버전) — 외부 라이브러리 없이 Canvas·CSS·포인터 이벤트만
 *
 *   검열 긁기 (redact)     검은 매직 줄(Canvas)을 손가락으로 문질러 60% 넘게 지우면 비밀 글
 *   주파수 (tune)          아날로그 다이얼. 가까울수록 잡음이 걷히고, ±오차 안에서 1초 버티면 성공
 *                          성공 대사는 꼬질한 손글씨로 차례로 나타남 (필요하면 한 번에 보기)
 *   손전등 (flashlight)    어둠 속을 손가락 불빛으로 비춰 단서 찾기. 금기를 0.8초 비추면 경고 + 강제 이동
 *   조각 퍼즐 (jigsaw)     돌아간 종이 4조각을 탭해서 바로 세우면 한 장으로 합쳐짐
 *   과호흡 (breath)        가장자리가 어두워지고 본문이 아주 조금 숨 쉬듯 커졌다 작아짐 (점점 빠르게)
 *                          [길게 눌러 숨 고르기] 1.5초 → 진정 → 계속. 문단을 좌우로 흔들지 않음
 *
 * 모두 엔진에서는 멈춤 블록(0번 = 해냄)이라 저장·이어 읽기·이야기 검사가 그대로 돼요.
 * 손가락으로 다루는 곳은 touch-action: none (만지는 동안 화면이 스크롤되지 않게).
 * '연출 줄이기'(기기 설정 또는 읽기 설정)면 번쩍임·떨림·확대 축소를 빼요.
 * 작가 글은 전부 textContent로만 넣어요.
 */
import { el } from '../dom.js';
import { fxColor, fxSize, fxRgba } from '../../engine/effect-options.js?v=fxs2';
import { BREATH_HOLD_BASE, tuneVars, writeSeconds } from '../../engine/device-options.js?v=ppr1';
import { paper3dOk, paintDom, frameOf, clipOf, play3d, jigsawPieces, jigsawShapes, bakeShade, plainPaper, afterFonts, hold3d, release3d } from '../gl/paper3d.js?v=fxs2';
import { redactSheet } from '../gl/paper3d-b.js?v=fxs2';
import { flashWall } from '../gl/props3d.js?v=fxs2';
import { panicTunnel } from '../gl/props3d-b.js?v=ppr1';
import { playGl } from '../gl/runtime.js?v=fxs2';

/** 검은 줄을 이만큼(0~1) 지우면 비밀 글이 드러남 */
export const REDACT_CLEAR = 0.6;
/** 주파수: 맞춘 채로 이만큼(ms) 버티면 성공 */
export const TUNE_HOLD_MS = 1000;
/** 손전등: 금기를 이만큼(ms) 비추면 경고 / 단서를 이만큼 비추면 찾음 */
export const TABOO_MS = 800;
export const CLUE_MS = 600;
/** 과호흡: 이만큼(ms) 꾹 누르면 진정 */
export const BREATH_HOLD_MS = BREATH_HOLD_BASE;
/** 과호흡: 숨 주기(초)가 이렇게 빨라짐 */
export const BREATH_PERIODS = [2.5, 1.2, 0.6];

const NOISE = '█▓▒░';

/** 계속 읽기 단추 */
function nextButton(ctx, getExtra = () => ({}), hidden = true) {
  const button = el('button', { class: 'btn primary hr-next', type: 'button', text: '계속 읽기', hidden });
  button.addEventListener('click', (event) => {
    event.stopPropagation(); // This button removes itself; the same tap must not advance again.
    button.disabled = true;
    const extra = getExtra();
    // 지나간 블록에는 단추·도움 단추를 남기지 않음
    const box = button.closest('section');
    for (const n of box?.querySelectorAll('.hr-next, .hr-actions') ?? []) n.remove();
    ctx.onChoose(0, extra);
  });
  return button;
}

/** 손으로 하기 어려운 독자를 위한 대신 버튼 (조금 기다리면 나타남) */
function laterButton(label, ms, onclick) {
  const button = el('button', { class: 'btn ghost small hr-fallback', type: 'button', text: label, hidden: true, onclick });
  setTimeout(() => { if (button.isConnected && !button.dataset.done) button.hidden = false; }, ms);
  return button;
}

/** 글자 하나하나를 span으로 (손글씨 삐뚤빼뚤용) */
export function jitter(random = Math.random) {
  return { r: (random() * 4 - 2).toFixed(2), y: (random() * 2 - 1).toFixed(2) };
}

/** 문자열 → 0~1 사이 고정 숫자 (같은 글이면 같은 자리) */
function seed(text) {
  let h = 2166136261;
  for (const ch of String(text)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

// ───────────────────────── 검열 긁기 ─────────────────────────
export function drawRedact(block, ctx) {
  const parts = Array.isArray(block.parts) ? block.parts : [];
  const line = el('p', { class: 'rd-text' });
  const bars = [];
  for (const part of parts) {
    if (part.secret === undefined) {
      line.append(ctx.text(part.text ?? ''));
      continue;
    }
    const words = el('span', { class: 'rd-words', text: ctx.text(part.secret) });
    const bar = el('span', { class: 'rd-secret' }, words);
    line.append(bar);
    bars.push({ bar, words, canvas: null, done: false });
  }
  const zone = el('div', { class: 'rd-zone' }, el('p', { class: 'rd-head', text: '기밀 · 열람 제한' }), line);
  const box = el('section', { class: 'b-redact' }, zone);

  if (ctx.chosen !== undefined) {
    for (const b of bars) {
      if (ctx.revealed) b.bar.classList.add('open');
      else b.words.setAttribute('aria-hidden', 'true');
    }
    if (!ctx.revealed) box.classList.add('sealed');
    ctx.append(box);
    return 1;
  }

  let revealed = false;
  const glRedact = { dirty: false, active: false, compose: null };
  const status = el('p', { class: 'hr-hint', 'aria-live': 'polite', text: '검은 줄을 손가락으로 문질러 지워 보세요.' });
  const next = nextButton(ctx, () => ({ revealed }), false);
  const all = laterButton('잘 안 되면 한 번에 지우기', 7000, () => {
    all.dataset.done = '1';
    all.hidden = true;
    for (const b of bars) open(b);
  });
  box.append(status, el('div', { class: 'hr-actions' }, all), next);

  const finish = () => {
    if (revealed || !bars.every((b) => b.done)) return;
    revealed = true;
    all.dataset.done = '1';
    all.hidden = true;
    status.textContent = '지워진 글자가 드러났다.';
    ctx.vibrate?.([20, 40, 20]);
  };
  function open(b) {
    if (b.done) return;
    b.done = true;
    b.fadeAt = performance.now();
    glRedact.dirty = true;
    b.words.removeAttribute('aria-hidden');
    b.bar.classList.add('open');
    if (b.canvas) {
      b.canvas.classList.add('gone');
      setTimeout(() => b.canvas?.remove(), ctx.reduceMotion ? 0 : 500);
    }
    finish();
  }

  /** 매직으로 굵게 여러 번 칠한 검은 줄 */
  const paintBar = (b) => {
    const r = b.bar.getBoundingClientRect();
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const canvas = el('canvas', { class: 'rd-ink', 'aria-hidden': 'true' });
    canvas.width = Math.max(1, Math.round(r.width * dpr));
    canvas.height = Math.max(1, Math.round(r.height * dpr));
    const g = canvas.getContext('2d');
    if (!g) return open(b);
    const ink = getComputedStyle(box).getPropertyValue('--color-redact-bar').trim() || 'black';
    g.scale(dpr, dpr);
    g.fillStyle = ink;
    g.fillRect(0, 0, r.width, r.height);
    g.strokeStyle = ink;
    g.lineCap = 'round';
    g.lineWidth = r.height * 0.7;
    for (let i = 0; i < 3; i++) { // 매직 자국: 위아래로 살짝 넘침
      g.beginPath();
      g.moveTo(-4, r.height * (0.3 + i * 0.2));
      g.lineTo(r.width + 4, r.height * (0.25 + i * 0.22) + (seed(i + b.words.textContent) - 0.5) * 3);
      g.stroke();
    }
    b.canvas = canvas;
    b.ctx2d = g;
    b.w = r.width;
    b.h = r.height;
    b.bar.append(canvas);
    b.words.setAttribute('aria-hidden', 'true'); // 지우기 전에는 화면 읽기 프로그램에도 숨김
  };

  /** 지운 비율 (픽셀을 듬성듬성 세기) */
  const cleared = (b) => {
    try {
      const { data, width, height } = b.ctx2d.getImageData(0, 0, b.canvas.width, b.canvas.height);
      let empty = 0;
      let total = 0;
      for (let y = 1; y < height; y += 4) {
        for (let x = 1; x < width; x += 4) {
          total++;
          if (data[(y * width + x) * 4 + 3] < 40) empty++;
        }
      }
      return total ? empty / total : 1;
    } catch {
      return 1; // 캔버스를 못 읽는 기기: 그냥 열어 줌
    }
  };

  let down = false;
  let last = null;
  let checkAt = 0;
  const scratch = (e) => {
    for (const b of bars) {
      if (b.done || !b.canvas) continue;
      const r = b.canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      if (x < -20 || y < -20 || x > r.width + 20 || y > r.height + 20) continue;
      const g = b.ctx2d;
      g.globalCompositeOperation = 'destination-out';
      g.lineCap = 'round';
      g.lineWidth = 26;
      g.beginPath();
      const from = last && last.b === b ? last : { x, y };
      g.moveTo(from.x, from.y);
      g.lineTo(x, y);
      g.stroke();
      last = { b, x, y };
      glRedact.dirty = true;
      const now = performance.now();
      if (now - checkAt > 120) {
        checkAt = now;
        if (cleared(b) >= REDACT_CLEAR) open(b);
      }
      ctx.sound?.()?.rustle?.(50);
    }
  };
  zone.addEventListener('pointerdown', (e) => {
    down = true;
    last = null;
    zone.setPointerCapture?.(e.pointerId);
    scratch(e);
  });
  zone.addEventListener('pointermove', (e) => { if (down) scratch(e); });
  const lift = () => {
    down = false;
    last = null;
    for (const b of bars) if (!b.done && b.canvas && cleared(b) >= REDACT_CLEAR) open(b);
  };
  zone.addEventListener('pointerup', lift);
  zone.addEventListener('pointercancel', lift);

  ctx.append(box);
  requestAnimationFrame(() => {
    for (const b of bars) paintBar(b);
    if (!bars.length) {
      revealed = true;
      status.textContent = '';
    }
  });
  // 진짜처럼: 매직 잉크는 두툼하게 번들거리고, 긁어낸 자리엔 잿빛 찌꺼기와 일어난 종이 결이 남아요
  if (bars.length && paper3dOk(ctx) && hold3d(box)) afterFonts(() => {
    if (!box.isConnected || !paper3dOk(ctx) || !bars.every((b) => b.canvas)) return release3d(box);
    const S = 1.5;
    const paper = paintDom(zone, { scale: S });
    const ink = document.createElement('canvas');
    ink.width = paper.width; ink.height = paper.height;
    const g = ink.getContext('2d');
    /** DOM 검은 줄(긁힌 캔버스)들을 한 장에 모아요. 다 지운 줄은 잠깐 옅어지며 사라져요 */
    const compose = () => {
      const z = zone.getBoundingClientRect();
      g.clearRect(0, 0, ink.width, ink.height);
      let fading = false;
      for (const b of bars) {
        if (!b.canvas) continue;
        const age = b.fadeAt ? (performance.now() - b.fadeAt) / 450 : 0;
        if (age >= 1) continue;
        if (b.fadeAt) fading = true;
        const r = b.canvas.getBoundingClientRect();
        g.globalAlpha = 1 - age;
        g.drawImage(b.canvas, (r.left - z.left) * S, (r.top - z.top) * S, r.width * S, r.height * S);
      }
      g.globalAlpha = 1;
      glRedact.active = fading;
    };
    glRedact.compose = compose;
    compose();
    let gl = null;
    gl = play3d(redactSheet({ el: zone, paper, ink, state: glRedact }), frameOf(zone, { l: 4, r: 4, t: 4, b: 4 }, clipOf(ctx)),
      () => { gl = null; box.classList.remove('p3', 'p3-done'); });
    if (!gl) return box.classList.remove('p3');
    const end = () => { box.classList.add('p3-done'); setTimeout(() => gl?.remove(), 240); };
    next.addEventListener('click', end, { once: true });
  }, box);
  return 1;
}

// ───────────────────────── 주파수 ─────────────────────────
/** 주파수에서 얼마나 가까운지 0(멀다) ~ 1(맞음) */
export function tuneCloseness(block, value) {
  const d = Math.abs(value - block.target);
  if (d <= block.tolerance) return 1;
  const span = Math.max(2, (block.max - block.min) / 8);
  return Math.max(0, 1 - (d - block.tolerance) / span);
}

/** 가까운 정도만큼 글자가 보이고 나머지는 █▓▒░ */
export function noisy(text, closeness, random = Math.random) {
  return Array.from(text).map((ch) => (ch === ' ' || random() < closeness * closeness ? ch : NOISE[Math.floor(random() * NOISE.length)])).join('');
}

const fmt = (v) => v.toFixed(1);

/** 같은 손글씨를 유지하면서 긴 수신은 최대 4.2초 안에 읽을 수 있게. */
function handwrite(target, text, { instant = false, done = () => {} } = {}) {
  const chars = Array.from(text, (ch) => {
    const { r, y } = jitter();
    return el('span', { class: 'hw-ch', text: ch, vars: { '--r': `${r}deg`, '--y': `${y}px` } });
  });
  const duration = Math.min(4200, chars.length * 105);
  const started = performance.now();
  let shown = 0;
  let frame = 0;
  let finished = false;
  const cancel = () => { finished = true; cancelAnimationFrame(frame); };
  const reveal = (count) => {
    target.append(...chars.slice(shown, count));
    shown = count;
  };
  const finish = () => {
    if (finished) return;
    cancel();
    reveal(chars.length);
    done();
  };
  const advance = (now) => {
    if (finished || !target.isConnected) return;
    const count = Math.min(chars.length, 1 + Math.floor(((now - started) / duration) * chars.length));
    if (count >= chars.length) return finish();
    if (count > shown) reveal(count);
    frame = requestAnimationFrame(advance);
  };
  if (instant || !duration) finish();
  else { reveal(1); frame = requestAnimationFrame(advance); }
  return { finish, cancel };
}

export function drawTune(block, ctx) {
  if (block.variant === 'walkie') return drawWalkie(block, ctx);
  const { min, max, target } = block;
  const text = ctx.text(block.line || '……');
  const digits = el('strong', { class: 'tn-digits', text: fmt(min) });
  const needle = el('span', { class: 'tn-needle', 'aria-hidden': 'true' });
  const scale = el('div', { class: 'tn-scale', 'aria-hidden': 'true' },
    el('span', { class: 'tn-ticks' }),
    el('small', { class: 'tn-mark left', text: fmt(min) }),
    el('small', { class: 'tn-mark mid', text: fmt((min + max) / 2) }),
    el('small', { class: 'tn-mark right', text: fmt(max) }),
    needle);
  const range = el('input', { class: 'tn-range', type: 'range', min: String(min), max: String(max), step: '0.1', value: String(min), 'aria-label': '라디오 주파수' });
  const voice = el('p', { class: 'tn-voice', 'aria-hidden': 'true' });
  const zone = el('div', { class: 'tn-zone' }, scale, range);
  const minus = el('button', { class: 'btn ghost small tn-step', type: 'button', text: '− 0.1', 'aria-label': '주파수 0.1 내리기' });
  const plus = el('button', { class: 'btn ghost small tn-step', type: 'button', text: '+ 0.1', 'aria-label': '주파수 0.1 올리기' });
  const panel = el('div', { class: 'tn-panel' },
    el('div', { class: 'tn-head' }, el('span', { class: 'tn-label', text: 'FM' }), digits, el('span', { class: 'tn-unit', text: 'MHz' })),
    zone,
    el('div', { class: 'tn-steps' }, minus, plus),
    voice);
  const look = tuneVars(block);
  const holdMs = block.holdMs ?? TUNE_HOLD_MS;
  const box = el('section', { class: `b-tune${Object.keys(look).length ? ' tn-painted' : ''}`, vars: look }, panel);
  const memo = el('div', { class: 'hw-memo' }, el('p', { class: 'hw-text', 'aria-label': text }));

  const setValue = (v) => {
    const value = Math.min(max, Math.max(min, Math.round(v * 10) / 10));
    range.value = String(value);
    digits.textContent = fmt(value);
    needle.style.setProperty('--at', String((value - min) / (max - min)));
    return value;
  };

  if (ctx.chosen !== undefined) {
    setValue(target);
    range.disabled = true;
    minus.disabled = true;
    plus.disabled = true;
    box.classList.add('tuned');
    box.append(memo);
    handwrite(memo.firstElementChild, text, { instant: true });
    ctx.append(box);
    return 1;
  }

  let value = setValue(min);
  let holdFrom = 0;
  let done = false;
  let noise = null;
  const status = el('p', { class: 'hr-hint', 'aria-live': 'polite', text: '다이얼을 천천히 움직여 목소리가 들리는 곳을 찾아보세요.' });
  const next = nextButton(ctx);
  let writing;
  const all = el('button', { class: 'btn ghost small tn-reveal', type: 'button', text: '한 번에 보기', hidden: true,
    onclick: (event) => { event.stopPropagation(); writing?.finish(); } });
  box.append(status, memo, el('div', { class: 'hr-actions' }, all), next);
  memo.hidden = true;

  const startNoise = () => {
    if (noise?.active || done) return;
    noise = ctx.startRadio?.() ?? null;
  };
  const update = () => {
    const c = tuneCloseness(block, value);
    voice.textContent = noisy(text, c);
    voice.style.setProperty('--c', c.toFixed(2));
    box.classList.toggle('near', c > 0.6);
    box.classList.toggle('locked', c >= 1);
    noise?.set((1 - c) * (block.noise ?? 1));
    return c;
  };

  const success = () => {
    done = true;
    clearInterval(tick);
    noise?.stop();
    range.disabled = true;
    minus.disabled = true;
    plus.disabled = true;
    box.classList.add('tuned');
    status.textContent = `${fmt(target)} MHz. 목소리가 또렷하게 들린다.`;
    ctx.vibrate?.([30, 60, 30]);
    memo.hidden = false;
    ctx.scroll();
    const instant = ctx.reduceMotion || ctx.skipping?.() === true;
    all.hidden = instant;
    const focused = panel.contains(document.activeElement);
    if (focused && !instant) all.focus({ preventScroll: true });
    writing = handwrite(memo.firstElementChild, text, { instant, done: () => {
      if (!box.isConnected) return;
      const moveFocus = document.activeElement === all || (focused && instant);
      next.hidden = false;
      all.hidden = true;
      if (moveFocus) next.focus({ preventScroll: true });
      ctx.scroll();
    } });
  };

  const tick = setInterval(() => {
    if (!box.isConnected) {
      clearInterval(tick);
      noise?.stop();
      return;
    }
    if (done) return;
    const c = update();
    if (c >= 1) {
      holdFrom ||= performance.now();
      if (performance.now() - holdFrom >= holdMs) success();
    } else holdFrom = 0;
  }, ctx.reduceMotion ? 250 : 110);

  ctx.onDispose?.(() => { clearInterval(tick); noise?.stop(); writing?.cancel(); });

  range.addEventListener('input', () => {
    startNoise();
    value = setValue(Number(range.value));
  });
  for (const [button, d] of [[minus, -0.1], [plus, 0.1]]) {
    button.addEventListener('click', () => {
      startNoise();
      value = setValue(value + d);
    });
  }
  update();
  ctx.append(box);
  return 1;
}

// ───────────────────────── 손전등 ─────────────────────────
/** 단서·금기가 놓일 자리 (%) */
const SPOTS = [[24, 74], [72, 26], [26, 30], [72, 72], [50, 52]];

export function flashSpots(block) {
  const a = Math.floor(seed(block.clue) * SPOTS.length);
  const b = (a + 1 + Math.floor(seed(block.taboo ?? '') * (SPOTS.length - 1))) % SPOTS.length;
  return { clue: SPOTS[a], taboo: SPOTS[b] };
}

// The published locker scene predates numbered targets. Recognize only this exact
// authored clue shape; all ordinary flashlights keep their original rules.
export function lockerClues(block) {
  if (block.taboo) return null;
  const clue = /^((?:0001~0006은 모두 비어 있다)[^\n]*?\.)(?:\s+)(0007에만 [^\n]+?\.)(?:\s+)(그리고 내 꼬리표와 같은 0008 사물함은 [^\n]+\.)$/.exec(block.clue ?? '');
  return clue && { empty: clue[1], doors: { '0007': clue[2], '0008': clue[3] } };
}

function drawLockerFlashlight(block, ctx, clues) {
  const ids = ['0007', '0008'];
  const found = new Set();
  const nodes = new Map();
  const bank = el('div', { class: 'fl-locker-bank', 'aria-hidden': 'true' });
  for (let i = 1; i <= 8; i++) {
    const id = String(i).padStart(4, '0');
    const glint = ids.includes(id) ? el('span', { class: 'fl-locker-glint' }) : null;
    const door = el('div', { class: 'fl-locker-door', 'data-door': id },
      el('span', { class: 'fl-locker-number', text: id }),
      el('span', { class: 'fl-locker-vents' }),
      el('span', { class: 'fl-locker-handle' }, glint));
    nodes.set(id, door);
    bank.append(door);
  }
  const room = el('div', { class: `fl-room fl-locker-room${ctx.reduceMotion ? ' still' : ''}`, tabindex: '0', role: 'application',
    'aria-label': '사물함 여덟 칸. 손전등으로 비춰 두 단서를 찾으세요. 키보드는 방향키로 칸을 옮기고 스페이스를 길게 누르세요.' },
    bank, el('div', { class: 'fl-dark', 'aria-hidden': 'true' }));
  const results = el('div', { class: 'fl-locker-results', 'aria-label': '발견한 단서' });
  const status = el('p', { class: 'hr-hint fl-locker-status', role: 'status', text: '사물함을 훑다가 빛이 반사되는 칸을 잠깐 비춰 보세요. (0/2)' });
  const next = nextButton(ctx);
  const box = el('section', { class: 'b-flash' },
    block.text ? el('p', { class: 'fl-caption', text: ctx.text(block.text) }) : null);
  const help = laterButton('손전등으로 다음 단서 찾기', ctx.reduceMotion ? 0 : 5000, () => {
    const id = ids.find((id) => !found.has(id));
    if (id) discover(id);
  });

  function renderClue(id) {
    const card = el('div', { class: 'fl-result', 'data-clue': id },
      el('p', { class: 'fl-result-title', text: `발견한 단서 · ${id}` }),
      el('p', { class: 'fl-result-text', text: ctx.text(clues.doors[id]) }));
    results.append(card);
  }

  const addEmptyContext = () => results.append(el('p', { class: 'fl-locker-context', text: ctx.text(clues.empty) }));
  if (ctx.chosen !== undefined) {
    ids.forEach(renderClue);
    addEmptyContext();
    box.append(results);
    ctx.append(box);
    return 1;
  }

  box.append(room, status, results, el('div', { class: 'hr-actions' }, help), next);
  let pointer = null;
  let held = false;
  let keyboardDoor = 0;
  let aim = null;
  let hovering = null;
  let charged = 0;
  let last = 0;
  let raf = 0;

  function light(x, y) {
    const r = room.getBoundingClientRect();
    room.style.setProperty('--lx', `${x - r.left}px`);
    room.style.setProperty('--ly', `${y - r.top}px`);
    room.classList.add('lit');
    const id = ids.find((id) => {
      if (found.has(id)) return false;
      const d = nodes.get(id).getBoundingClientRect();
      return x >= d.left && x <= d.right && y >= d.top && y <= d.bottom;
    }) ?? null;
    if (id !== hovering) {
      if (hovering) nodes.get(hovering).classList.remove('reflecting');
      if (id) nodes.get(id).classList.add('reflecting');
      hovering = id;
      charged = 0;
      last = 0;
    }
  }

  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
    charged = 0;
    last = 0;
    held = false;
    const prev = pointer;
    pointer = null;
    if (prev !== null && room.hasPointerCapture?.(prev)) room.releasePointerCapture(prev);
    aim = null;
    if (hovering) nodes.get(hovering).classList.remove('reflecting');
    hovering = null;
    room.classList.remove('lit');
  }

  function discover(id) {
    if (found.has(id)) return;
    found.add(id);
    nodes.get(id).classList.remove('reflecting');
    renderClue(id);
    status.textContent = found.size === ids.length
      ? '두 단서를 모두 찾았어요. 아래에서 읽고 계속할 수 있어요. (2/2)'
      : `${id}번에서 단서를 찾았어요. 남은 사물함을 비춰 보세요. (1/2)`;
    ctx.vibrate?.(25);
    if (found.size === ids.length) {
      const moveFocus = [room, help].includes(document.activeElement);
      stop();
      room.remove();
      help.dataset.done = '1';
      help.hidden = true;
      addEmptyContext();
      next.hidden = false;
      if (moveFocus) next.focus({ preventScroll: true });
    }
  }

  function tick(now) {
    if (!room.isConnected || (!held && pointer === null) || !aim) return;
    light(...aim);
    if (hovering) {
      charged += last ? Math.min(120, now - last) : 0;
      last = now;
      if (charged >= CLUE_MS) discover(hovering);
    }
    if (room.isConnected) raf = requestAnimationFrame(tick);
  }

  room.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || pointer !== null) return;
    stop();
    pointer = e.pointerId;
    try { room.setPointerCapture(e.pointerId); } catch { /* pointer ended */ }
    aim = [e.clientX, e.clientY];
    light(...aim);
    raf = requestAnimationFrame(tick);
  });
  room.addEventListener('pointermove', (e) => {
    if (pointer !== e.pointerId && !(pointer === null && !held && e.pointerType === 'mouse')) return;
    aim = [e.clientX, e.clientY];
    light(...aim);
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    room.addEventListener(event, (e) => { if (e.pointerId === pointer) stop(); });
  }
  room.addEventListener('pointerleave', () => { if (pointer === null && !held) stop(); });

  function keyboardAim() {
    const id = String(keyboardDoor + 1).padStart(4, '0');
    const d = nodes.get(id).getBoundingClientRect();
    aim = [d.left + d.width / 2, d.top + d.height / 2];
    light(...aim);
  }

  room.addEventListener('keydown', (e) => {
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[e.key];
    if (delta === undefined && e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    e.stopPropagation();
    if (pointer !== null) return;
    if (delta !== undefined) {
      keyboardDoor = Math.max(0, Math.min(7, keyboardDoor + delta));
      keyboardAim();
    } else if (!held && !e.repeat) {
      held = true;
      charged = last = 0;
      keyboardAim();
      raf = requestAnimationFrame(tick);
    }
  });
  room.addEventListener('keyup', (e) => {
    if (!held || (e.key !== ' ' && e.key !== 'Enter')) return;
    e.preventDefault();
    e.stopPropagation();
    stop();
    keyboardAim();
  });
  room.addEventListener('blur', stop);
  ctx.onDispose?.(stop);
  ctx.append(box);
  return 1;
}

export function drawFlashlight(block, ctx) {
  if (block.cabinet) return drawCabinet(block, ctx);
  const lockers = lockerClues(block);
  if (lockers) return drawLockerFlashlight(block, ctx, lockers);
  const spots = flashSpots(block);
  const marker = (className, text, coordinates) => el('span', { class: `fl-item ${className}`, text, 'aria-hidden': 'true',
    vars: { '--x': `${coordinates[0]}%`, '--y': `${coordinates[1]}%` } });
  const clue = marker('fl-clue', '단서', spots.clue);
  const taboo = block.taboo ? marker('fl-taboo', '주의', spots.taboo) : null;
  const dark = el('div', { class: 'fl-dark', 'aria-hidden': 'true' });
  // 작가가 정한 불빛 크기·빛 색·어둠 색
  const radius = fxSize(block.lightSize) ?? 44;
  const glow = fxRgba(block.lightColor, 0.38);
  const night = fxColor(block.darkColor);
  const room = el('div', { class: 'fl-room', tabindex: '0', role: 'application', 'aria-label': '어두운 방. 손가락으로 불빛을 대고 잠깐 기다려 보세요. 키보드는 방향키로 움직이고 스페이스를 길게 누르세요.',
    vars: { '--fl-r': `${radius}px`, ...(glow ? { '--fl-glow': glow } : {}),
      ...(night ? { '--color-dark-room': night, '--color-dark-room-edge': fxRgba(night, 0.78) } : {}) } }, clue, taboo, dark);
  const slack = Math.max(8, 16 + (radius - 44) * 0.6);
  const clueNeed = block.clueMs ?? CLUE_MS, tabooNeed = block.tabooMs ?? TABOO_MS;
  const box = el('section', { class: 'b-flash' },
    block.text ? el('p', { class: 'fl-caption', text: ctx.text(block.text) }) : null,
    room);

  function outcome(failed, announce = false) {
    const content = ctx.text(failed ? block.taboo ?? '' : block.clue ?? '');
    return el('div', { class: 'fl-result', role: announce ? 'status' : undefined, tabindex: announce ? '-1' : undefined },
      el('p', { class: 'fl-result-title', text: failed ? '보면 안 되는 것을 비췄다.' : '발견한 단서' }),
      content ? el('p', { class: 'fl-result-text', text: content }) : null);
  }

  if (ctx.chosen !== undefined) {
    room.replaceWith(outcome(ctx.chosen === 1));
    ctx.append(box);
    return 1;
  }

  let found = false;
  let over = false;
  let clueMs = 0;
  let tabooMs = 0;
  let lastAt = 0;
  let pos = [50, 50];
  const status = el('p', { class: 'hr-hint', 'aria-live': 'polite', text: '불빛에 글자가 보이면 잠깐 그 자리를 눌러 주세요.' });
  const next = nextButton(ctx);
  const help = laterButton('잘 안 보이면 단서만 비추기', ctx.reduceMotion ? 0 : 5000, () => {
    help.dataset.done = '1';
    help.hidden = true;
    find();
  });
  box.append(status, el('div', { class: 'hr-actions' }, help), next);
  function find() {
    if (found || over) return;
    const focused = document.activeElement === room || document.activeElement === help;
    found = true;
    off();
    const result = outcome(false, true);
    room.replaceWith(result);
    status.remove();
    help.dataset.done = '1';
    help.hidden = true;
    next.hidden = false;
    if (focused) result.focus({ preventScroll: true });
    ctx.vibrate?.(30);
  }

  const trip = () => {
    if (over) return;
    over = true;
    next.hidden = true;
    help.hidden = true;
    box.classList.add('tripped');
    if (!ctx.reduceMotion) box.classList.add('flash'); // 한 번만 번쩍 (반복 없음)
    status.replaceWith(outcome(true, true));
    ctx.vibrate?.([120, 60, 120]);
    setTimeout(() => { if (box.isConnected) ctx.onChoose(1); }, ctx.reduceMotion ? 900 : 1400);
  };

  /** 불빛 가운데가 글 위에 있는지 (조금 넉넉하게) */
  const hits = (node, x, y) => {
    if (!node) return false;
    const r = node.getBoundingClientRect();
    return x > r.left - slack && x < r.right + slack && y > r.top - slack && y < r.bottom + slack;
  };
  let pointer = null;
  let frame = 0;
  let keyboard = false;
  function shine(now = performance.now(), inspect = true) {
    if (over || !room.isConnected) return;
    const r = room.getBoundingClientRect();
    const clientX = r.left + (pos[0] / 100) * r.width;
    const clientY = r.top + (pos[1] / 100) * r.height;
    room.style.setProperty('--lx', `${clientX - r.left}px`);
    room.style.setProperty('--ly', `${clientY - r.top}px`);
    room.classList.add('lit');
    const onTaboo = hits(taboo, clientX, clientY);
    room.classList.toggle('danger', onTaboo);
    if (!inspect) return;
    const dt = lastAt ? Math.min(now - lastAt, 120) : 0;
    lastAt = now;
    tabooMs = onTaboo ? tabooMs + dt : 0; // 0.8초 '계속' 비출 때만
    if (tabooMs >= tabooNeed) return trip();
    if (!found && hits(clue, clientX, clientY)) {
      clueMs += dt;
      if (clueMs >= clueNeed) find();
    }
  };
  function tick(now) {
    if (!room.isConnected || over || (pointer === null && !keyboard)) return;
    shine(now);
    if (!over && !found) frame = requestAnimationFrame(tick);
  }
  const off = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    pointer = null;
    keyboard = false;
    lastAt = 0;
    tabooMs = 0;
    room.classList.remove('lit', 'danger');
  };
  const aimPointer = (e) => {
    const r = room.getBoundingClientRect();
    if (!r.width || !r.height) return;
    pos = [((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100];
    shine(performance.now(), false);
  };
  room.addEventListener('pointerdown', (e) => {
    if (over || !e.isPrimary || e.button !== 0) return;
    off();
    pointer = e.pointerId;
    try { room.setPointerCapture?.(e.pointerId); } catch { /* 포인터가 이미 끝난 경우 */ }
    aimPointer(e);
    frame = requestAnimationFrame(tick);
  });
  room.addEventListener('pointermove', (e) => {
    if (pointer === e.pointerId || (!keyboard && pointer === null && e.pointerType === 'mouse')) aimPointer(e);
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    room.addEventListener(event, (e) => { if (e.pointerId === pointer) off(); });
  }
  room.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && pointer === null && !keyboard) off(); });
  room.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key];
    if (!d && ![' ', 'Enter'].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    if (over || pointer !== null) return;
    if (d) {
      pos = [Math.min(100, Math.max(0, pos[0] + d[0])), Math.min(100, Math.max(0, pos[1] + d[1]))];
      shine(performance.now(), false);
    } else if (!keyboard) {
      keyboard = true;
      frame = requestAnimationFrame(tick);
    }
  });
  room.addEventListener('keyup', (e) => {
    if (keyboard && [' ', 'Enter'].includes(e.key)) {
      e.preventDefault();
      cancelAnimationFrame(frame);
      frame = 0;
      keyboard = false;
      lastAt = 0;
      tabooMs = 0;
    }
  });
  room.addEventListener('blur', off);
  next.addEventListener('click', () => {
    over = true;
    off();
    room.removeAttribute('tabindex');
  }, { capture: true, once: true });
  ctx.onDispose?.(off);

  ctx.append(box);
  // 3D: 회벽 결이 있는 벽을 불빛이 비추고, 빛줄기 속에 먼지가 떠다녀요 (불빛 자리·판정은 원래 DOM 그대로)
  if (paper3dOk(ctx) && hold3d(box)) afterFonts(() => {
    if (!room.isConnected || !paper3dOk(ctx)) return release3d(box);
    dark.setAttribute('data-p3-skip', '');
    box.classList.remove('p3'); // 벽 글씨를 그리는 동안만 (그 사이 화면은 안 그려져요)
    const wall = paintDom(room, { paper: getComputedStyle(document.body).getPropertyValue('--color-flash-wall').trim() });
    box.classList.add('p3');
    const gl = play3d(flashWall({ room, box, wall }), frameOf(room, { l: 0, r: 0, t: 0, b: 0 }, clipOf(ctx)), () => release3d(box));
    if (!gl) release3d(box);
  }, room);
  return 1;
}

// ───────────────────────── 조각 퍼즐 ─────────────────────────
/** 처음 각도: 4조각 중 적어도 3개는 돌아가 있게 */
export function scrambleTurns(random = Math.random) {
  const turns = [0, 1, 2, 3].map(() => 1 + Math.floor(random() * 3)); // 90·180·270도
  if (random() < 0.5) turns[Math.floor(random() * 4)] = 0;
  return turns;
}
export const isSolved = (turns) => turns.every((t) => t % 4 === 0);

export function drawJigsaw(block, ctx) {
  const doc = () => el('div', { class: 'jg-doc' },
    block.title ? el('p', { class: 'jg-title', text: ctx.text(block.title) }) : null,
    el('p', { class: 'jg-text', text: ctx.text(block.text ?? '') }));
  const board = el('div', { class: 'jg-board' });
  const full = el('div', { class: 'jg-full', 'aria-hidden': 'true' }, doc());
  const box = el('section', { class: 'b-jigsaw' }, el('div', { class: 'jg-zone' }, board, full));

  if (ctx.chosen !== undefined) {
    box.classList.add('solved');
    full.removeAttribute('aria-hidden');
    ctx.append(box);
    return 1;
  }

  const turns = scrambleTurns();
  const status = el('p', { class: 'hr-hint', 'aria-live': 'polite', text: '조각을 눌러 돌려서 찢어진 종이를 맞춰 보세요.' });
  const next = nextButton(ctx);
  box.append(status, next);

  const pieces = [0, 1, 2, 3].map((i) => {
    const piece = el('button', { class: `jg-piece q${i}`, type: 'button' }, el('span', { class: 'jg-face' }, doc()));
    const show = () => {
      piece.style.setProperty('--rot', `${turns[i] * 90}deg`);
      piece.setAttribute('aria-label', `${i + 1}번 조각, ${turns[i] % 4 ? `${(turns[i] % 4) * 90}도 돌아가 있음` : '바로 놓임'}. 누르면 90도 돌아가요`);
      piece.classList.toggle('upright', turns[i] % 4 === 0);
    };
    piece.addEventListener('click', () => {
      if (box.classList.contains('solved')) return;
      turns[i] += 1; // 늘 같은 방향(시계 방향)으로 돌게 각도를 계속 더함
      show();
      ctx.sound?.()?.rustle?.(90);
      if (isSolved(turns)) solve();
    });
    show();
    board.append(piece);
    return piece;
  });

  let gl = null;
  const glPieces = { turns, gapPx: 12, solvedAt: 0 };
  const solve = () => {
    box.classList.add('solved');
    if (gl) { // 3D 조각이 딱 맞물린 뒤, 찢어진 틈 그늘을 구워 원래 종이에 얹고 넘겨요
      glPieces.solvedAt = performance.now();
      setTimeout(() => {
        const rect = full.getBoundingClientRect();
        if (bakeShade(full, jigsawPieces({ el: full, doc: plainPaper(rect.width, rect.height), state: { turns: [0, 0, 0, 0], gapPx: 0 }, bake: true, shapes }))) box.classList.add('p3-shade');
        box.classList.add('p3-done');
        setTimeout(() => gl?.remove(), 240);
      }, 700);
    }
    for (const p of pieces) p.disabled = true;
    full.removeAttribute('aria-hidden');
    status.textContent = `맞춰졌다. ${ctx.text(block.text ?? '')}`;
    ctx.vibrate?.([20, 40, 20]);
    next.hidden = false;
    ctx.scroll();
  };

  ctx.append(box);
  // 진짜 종이처럼: 찢어진 가장자리와 두께가 있는 three.js 조각 (안 되면 원래 CSS 조각)
  const shapes = jigsawShapes();
  if (paper3dOk(ctx) && hold3d(box)) afterFonts(() => {
    if (box.classList.contains('solved') || !box.isConnected || !paper3dOk(ctx)) return release3d(box);
    const page = full.firstElementChild;
    const edge = getComputedStyle(page).getPropertyValue('--color-jigsaw-tear');
    const doc = paintDom(page, { decorate: (g, w, h) => { // 줄 공책 무늬 (.jg-doc 배경과 같게)
      g.fillStyle = edge;
      g.fillRect(34, 0, 1, h);
      for (let y = 31; y < h; y += 32) g.fillRect(0, y, w, 1);
    } });
    box.classList.add('p3');
    gl = play3d(jigsawPieces({ el: full, doc, state: glPieces, shapes }), frameOf(full, { l: 40, r: 40, t: 40, b: 50 }, clipOf(ctx)),
      () => { gl = null; box.classList.remove('p3', 'p3-done'); });
    if (!gl) box.classList.remove('p3');
  }, box);
  return 1;
}

// ───────────────────────── 과호흡 ─────────────────────────
/** *별표* 낱말은 떨리는 낱말로 */
function breathText(text) {
  return text.split(/(\*[^*]+\*)/).filter(Boolean)
    .map((s) => (s.startsWith('*') && s.endsWith('*') && s.length > 2 ? el('span', { class: 'br-word', text: s.slice(1, -1) }) : s));
}

export function drawBreath(block, ctx) {
  const strong = block.strength === 'strong';
  const power = block.power ?? 1, holdMs = block.holdMs ?? BREATH_HOLD_BASE;
  const periods = BREATH_PERIODS.map((s) => s / (block.speed ?? 1));
  const tone = fxColor(block.darkColor);
  const para = el('p', { class: 'br-text' }, ...breathText(ctx.text(block.text ?? '')));
  const box = el('section', { class: `b-breath${strong ? ' strong' : ''}` }, para);

  if (ctx.chosen !== undefined) {
    box.classList.add('calm');
    ctx.append(box);
    return 1;
  }

  const stage = ctx.stage ?? document.body;
  const vignette = el('div', { class: `br-vignette${strong ? ' strong' : ''}`, 'aria-hidden': 'true' });
  if (tone || power !== 1) {
    vignette.classList.add('br-tuned');
    vignette.style.setProperty('--br-alpha', `${Math.min(96, Math.round((strong ? 68 : 50) * power))}%`);
    vignette.style.setProperty('--br-clear', `${Math.round((strong ? 32 : 40) - (power - 1) * 18)}%`);
    if (tone) vignette.style.setProperty('--br-tone', tone);
    stage.style?.setProperty?.('--br-power', String(power));
  }
  (ctx.fxHost ?? document.body).append(vignette);
  // 3D: 좁아지는 시야 + 박동마다 번지는 핏줄 (못 쓰면 원래 CSS 가장자리 어둠)
  const glState = { period: periods[0], pressing: false, calmAt: 0, strong, power, tone };
  const gl = paper3dOk(ctx) ? playGl(panicTunnel(glState), Infinity, clipOf(ctx)) : null;
  if (gl) vignette.classList.add('br-gl');
  const setPeriod = (s) => {
    glState.period = s;
    vignette.style.setProperty('--br-period', `${s}s`);
    stage.style?.setProperty?.('--br-period', `${s}s`);
  };
  setPeriod(periods[0]);
  stage.classList?.add('breathing');
  if (strong) stage.classList?.add('breathing-strong');

  // 숨이 점점 가빠짐: 2.5초 → 1.2초 → 0.6초 (강함이면 더 빨리)
  let level = 0;
  let calming = false;
  const speedUp = setInterval(() => {
    if (calming || level >= periods.length - 1) return;
    level += 1;
    setPeriod(periods[level]);
  }, strong ? 3500 : 5000);

  const fill = el('span', { class: 'br-fill', 'aria-hidden': 'true' });
  const hold = el('button', { class: 'btn br-hold', type: 'button' }, fill, el('span', { class: 'br-label', text: '길게 눌러 숨 고르기' }));
  const status = el('p', { class: 'hr-hint', 'aria-live': 'polite', text: `단추를 ${writeSeconds(holdMs)} 동안 꾹 누르고 있어 보세요.` });
  box.append(hold, status);

  let held = 0;
  let pressing = false;
  let lastAt = 0;
  let frame = 0;
  const cleanup = () => {
    clearInterval(speedUp);
    cancelAnimationFrame(frame);
    gl?.remove();
    vignette.remove();
    stage.classList?.remove('breathing', 'breathing-strong', 'calming');
    stage.style?.removeProperty?.('--br-period');
    stage.style?.removeProperty?.('--br-power');
  };
  const loop = (now) => {
    if (!box.isConnected) return cleanup();
    const dt = lastAt ? Math.min(now - lastAt, 60) : 0;
    lastAt = now;
    held = pressing ? held + dt : Math.max(0, held - dt * 1.5); // 손을 떼면 천천히 줄어듦
    fill.style.setProperty('--p', String(Math.min(1, held / holdMs)));
    if (pressing) setPeriod(Math.max(periods[level], 2.5 + (held / holdMs) * 1.5)); // 누르는 동안 숨이 느려짐
    else if (!calming) setPeriod(periods[level]);
    if (held >= holdMs) return calm();
    frame = requestAnimationFrame(loop);
  };
  frame = requestAnimationFrame(loop);

  const calm = () => {
    calming = true;
    pressing = false;
    glState.pressing = false;
    glState.calmAt = performance.now();
    hold.disabled = true;
    setPeriod(4);
    stage.classList?.add('calming');
    vignette.classList.add('fade');
    box.classList.add('calm');
    status.textContent = '숨이 조금씩 가라앉는다.';
    setTimeout(() => {
      cleanup();
      if (box.isConnected) ctx.onChoose(0);
    }, ctx.reduceMotion ? 300 : 1500);
  };

  const press = (e) => {
    if (calming) return;
    e?.preventDefault?.();
    pressing = true;
    glState.pressing = true;
    hold.classList.add('pressing');
  };
  const release = () => {
    pressing = false;
    glState.pressing = false;
    hold.classList.remove('pressing');
  };
  hold.addEventListener('pointerdown', (e) => {
    hold.setPointerCapture?.(e.pointerId);
    press(e);
  });
  hold.addEventListener('pointerup', release);
  hold.addEventListener('pointercancel', release);
  hold.addEventListener('contextmenu', (e) => e.preventDefault()); // 길게 누를 때 휴대폰 메뉴가 뜨지 않게
  hold.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') press(e); });
  hold.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') release(); });
  hold.addEventListener('click', (e) => e.preventDefault());

  ctx.append(box);
  return 1;
}
