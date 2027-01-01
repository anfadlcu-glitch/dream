/**
 * [효과글자: 쾅!!] 화면에 크게 나왔다가 다음 문장에서 사라지는 글자.
 *   한 화면 모드: 글상자 뒤 빈자리에 떠요. 글상자는 덜컹하고, 본문 글은 건드리지 않아요.
 *   스크롤: 본문 사이에 크게 박혔다가, 다음 문장에서 본문 크기로 줄어들어 글 속에 남아요. (문장 튕김을 켜면 주변 글자가 밀려났다 돌아와요)
 *   연출 효과 끄기·한 번에 다 보기·불러오기: 움직임 없이 글자만.
 */
import { el } from './dom.js';
import { paintInk } from './ink-word.js?v=sw1';

const FONTS = { serif: "900 1em 'Noto Serif KR'", ink: "400 1em 'Nanum Brush Script'", gothic: "400 1em 'Dream Quest Comic'", hand: "400 1em 'Nanum Pen Script'" };
const WIDTH = { small: 0.42, normal: 0.66, full: 0.96 };
const SHAKE = { none: 0, weak: 7, normal: 14, strong: 26 };
const SNAP = 'cubic-bezier(.1,.9,.2,1)', OUT = 'cubic-bezier(.05,.8,.2,1)', BACK = 'cubic-bezier(.65,0,.2,1)';
const active = new WeakMap();
const play = (node, frames, options) => (node.animate ? node.animate(frames, { fill: 'both', ...options }).finished.catch(() => {}) : Promise.resolve());
const family = (font) => FONTS[font].split('1em ')[1];
const fontAt = (font, size) => FONTS[font].replace('1em', size);

/** 이 장면에서 쓸 글자 조각을 미리 받아 둬요 (쾅 하는 순간에 글꼴이 늦지 않게) */
export function prefetchSfxWords(scene) {
  for (const block of scene?.blocks ?? []) {
    if (block.type === 'effect' && block.effect === 'sfxword' && block.text) loadFont(block.word?.font ?? 'serif', block.text);
  }
}
const loadFont = (font, text) => globalThis.document?.fonts?.load(fontAt(font, '40px'), text).catch(() => {}) ?? Promise.resolve();

/** 떠 있는 글자를 치움. now: 사라지는 모습 없이 바로 */
export function clearSfxWord(stage, now = false) {
  const leave = active.get(stage);
  if (!leave) return;
  active.delete(stage);
  leave(now);
}

/** 묵직한 충격: 한 번 크게 밀렸다가 용수철처럼 가라앉아요 */
function thud(stage, power) {
  if (!power || !stage.animate) return;
  const frames = [];
  for (let i = 0; i <= 34; i++) {
    const t = i / 34, d = Math.exp(-5.2 * t);
    frames.push({ transform: `translate(${(power * 0.38 * d * Math.sin(t * 31 + 0.6)).toFixed(2)}px, ${(power * d * Math.cos(t * 25) * (1 - t)).toFixed(2)}px)` });
  }
  stage.animate(frames, { duration: 620 });
}

/** 배경 사진이 밝으면 검은 글자, 어두우면 흰 글자 */
function inkOn(stage) {
  const photo = stage.querySelector('img.stage-bg:not(.leaving)');
  if (!photo?.complete || !photo.naturalWidth) return null;
  try {
    const small = document.createElement('canvas');
    small.width = small.height = 8;
    const g = small.getContext('2d');
    g.drawImage(photo, 0, 0, 8, 8);
    const d = g.getImageData(0, 0, 8, 8).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
    const light = (sum / 64) * (Number(getComputedStyle(photo).getPropertyValue('--stage-light')) || 1);
    return light > 150 ? 'rgb(20, 20, 22)' : 'rgb(246, 244, 238)';
  } catch { return null; }
}
const rgbOf = (node) => (getComputedStyle(node).color.match(/[\d.]+/g) ?? [0, 0, 0]).slice(0, 3).map(Number);

/** 한 화면 모드에서 글자가 들어갈 빈자리: 위쪽 바와 글상자를 뺀 더 넓은 쪽 */
function freeRoom(stage) {
  const frame = stage.getBoundingClientRect();
  const top = Math.max(0, (stage.querySelector('.reader-head')?.getBoundingClientRect().bottom ?? frame.top) - frame.top);
  const box = stage.querySelector('.log[data-kind="text"]')?.getBoundingClientRect();
  const end = frame.height - 70;
  const rooms = box?.height ? [[top, box.top - frame.top], [box.bottom - frame.top, end]] : [[top, end]];
  const [from, to] = rooms.sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0];
  return to - from > 130 ? [from + 22, to - 16] : [top, end];
}

/** 글자 크기를 칸에 맞춤 */
function fit(node, width, height) {
  node.style.fontSize = '100px';
  const size = Math.max(18, 100 * Math.min(width / node.offsetWidth, height / node.offsetHeight));
  node.style.fontSize = `${size.toFixed(1)}px`;
  return size;
}

function dissolve(canvas, draw, done) {
  const started = performance.now();
  const frame = () => {
    const t = (performance.now() - started) / 700;
    if (t >= 1 || !canvas.isConnected) return done();
    draw(t);
    requestAnimationFrame(frame);
  };
  frame();
}

/** 본문 글자들이 충격에서 밀려남: 원래 글은 그 자리에 두고 사본만 움직여서 줄바꿈이 흐트러지지 않아요 */
function bendAround(holder, center, log) {
  const before = [...log.querySelectorAll('.b-narration, .b-dialogue .d-text')].filter((node) => !holder.contains(node)
    && node.compareDocumentPosition(holder) & Node.DOCUMENT_POSITION_FOLLOWING && !node.closest('.b-spoiler:not(.revealed)')).slice(-3);
  const origin = holder.getBoundingClientRect();
  const sheet = el('div', { class: 'sw-bent', 'aria-hidden': 'true' });
  const moves = [];
  for (const node of before) {
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (walker.nextNode() && moves.length < 260) {
      const text = walker.currentNode;
      const look = getComputedStyle(text.parentElement);
      for (let i = 0; i < text.data.length && moves.length < 260; i++) {
        if (!text.data[i].trim()) continue;
        const range = document.createRange();
        range.setStart(text, i);
        range.setEnd(text, i + 1);
        const r = range.getBoundingClientRect();
        if (!r.width) continue;
        const copy = el('i', { text: text.data[i] });
        Object.assign(copy.style, { left: `${r.left - origin.left}px`, top: `${r.top - origin.top}px`, font: look.font, lineHeight: `${r.height}px`, color: look.color });
        const dx = r.left + r.width / 2 - origin.left - center.x, dy = r.top + r.height / 2 - origin.top - center.y;
        const far = Math.hypot(dx / center.w, dy / center.h) || 0.01, force = Math.exp(-1.1 * Math.max(0, far - 0.9)), length = Math.hypot(dx, dy) || 1, q = Math.random() - 0.5;
        const to = (power) => `translate(${((dx / length) * force * power * 0.35).toFixed(1)}px, ${((dy / length) * force * power).toFixed(1)}px) rotate(${(((dx / center.w) * 7 + q * 26) * force * (power / 40)).toFixed(1)}deg)`;
        moves.push([copy, to(62), to(17)]);
        sheet.append(copy);
      }
    }
  }
  if (!moves.length) return () => {};
  for (const node of before) node.classList.add('sw-away');
  holder.append(sheet);
  for (const [copy, hit, rest] of moves) play(copy, [{ transform: 'none' }, { transform: hit, offset: 0.3, easing: 'cubic-bezier(.5,0,.2,1)' }, { transform: rest }], { duration: 820, easing: OUT });
  const restore = () => { for (const node of before) node.classList.remove('sw-away'); sheet.remove(); };
  return (now) => {
    if (now) return restore();
    Promise.all(moves.map(([copy, , rest]) => play(copy, [{ transform: rest }, { transform: 'none' }], { duration: 480, easing: BACK }))).then(restore);
  };
}

export async function drawSfxWord(block, ctx) {
  const text = ctx.text(block.text ?? '').trim();
  const { font = 'serif', size = 'normal', spot = 'middle', tilt, shake = 'normal', bend, color, solo } = block.word ?? {};
  if (!text) return;
  const staged = Boolean(ctx.splitCuts);
  const still = ctx.reduceMotion || ctx.skipping?.() || Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const stage = ctx.stage;
  const settled = () => el('p', { class: `b-sfxword sw-${font} sw-settled`, text, vars: color ? { '--sw-color': color } : undefined });
  if (ctx.instant || ctx.readAll || (!staged && still)) {
    if (!staged) ctx.append(settled());
    return;
  }
  clearSfxWord(stage, true);
  await Promise.race([loadFont(font, text), new Promise((resolve) => setTimeout(resolve, 500))]);
  if (!stage.isConnected) return;
  const ink = font === 'ink';
  const turn = tilt === 'on' ? -8 : 0;
  const power = still ? 0 : SHAKE[shake];

  if (staged) {
    const layer = el('div', { class: `sw-layer sw-${font}`, role: 'img', 'aria-label': text, vars: { '--sw-color': color ?? inkOn(stage) ?? 'var(--color-text)' } });
    const photo = stage.querySelector('.stage-bg');
    if (photo) photo.after(layer); else stage.prepend(layer);
    const [from, to] = freeRoom(stage);
    const width = layer.clientWidth * WIDTH[size], height = (to - from) * (size === 'small' ? 0.5 : size === 'normal' ? 0.78 : 1);
    const place = (h) => (spot === 'top' ? from + h / 2 : spot === 'bottom' ? to - h / 2 : (from + to) / 2);
    let node, draw = null;
    if (ink) {
      node = el('canvas', { class: 'sw-ink' });
      layer.append(node);
      draw = paintInk(node, { text, font: family(font), rgb: rgbOf(layer), width: Math.min(width * 1.2, layer.clientWidth * 0.96), height, cy: place(height), angle: turn ? -0.17 : -0.06 });
      draw?.(0);
    }
    if (!draw) {
      node?.remove();
      node = el('b', { class: 'sw-word', text });
      layer.append(node);
      fit(node, width, height);
      node.style.top = `${place(node.offsetHeight)}px`;
    }
    const rest = draw ? 'none' : `translate(-50%, -50%) rotate(${turn}deg)`;
    if (!draw) node.style.transform = rest;
    else node.style.transformOrigin = `50% ${place(height)}px`;
    if (!still) {
      play(node, [{ transform: draw ? 'scale(1.09)' : `${rest} scale(1.14)` }, { transform: rest }], { duration: 120, easing: SNAP });
      thud(stage, power);
      if (power) stage.querySelector('.log[data-kind]')?.animate?.([{ transform: 'translateY(12px)' }, { transform: 'translateY(-4px)', offset: 0.4 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
    }
    active.set(stage, (now) => {
      if (now || still) return layer.remove();
      if (draw) return dissolve(node, draw, () => layer.remove());
      play(node, [{ opacity: 1, transform: rest }, { opacity: 0, transform: `${rest} scale(1.05)` }], { duration: 300, easing: 'ease-in' }).then(() => layer.remove());
    });
  } else {
    const word = el('b', { class: 'sw-word', text });
    const node = el('p', { class: `b-sfxword sw-${font}`, vars: color ? { '--sw-color': color } : undefined }, word);
    ctx.append(node);
    const room = node.clientWidth || stage.clientWidth;
    const px = fit(word, room * Math.min(0.96, WIDTH[size] * 1.15), size === 'small' ? 120 : size === 'normal' ? 210 : 300);
    const bw = word.offsetWidth, bh = word.offsetHeight, height = bh + 36, x = (room - bw) / 2;
    node.style.height = `${height}px`;
    const home = `translate(${x}px, 18px) rotate(${turn}deg)`;
    word.style.transform = home;
    let canvas = null, draw = null;
    if (ink) {
      canvas = el('canvas', { class: 'sw-ink', 'aria-hidden': 'true' });
      node.append(canvas);
      draw = paintInk(canvas, { text, font: family(font), rgb: rgbOf(word), width: room * Math.min(0.96, WIDTH[size] * 1.3), height: height - 10, cy: 50 + height / 2, angle: turn ? -0.17 : -0.06 });
      if (draw) { draw(0); word.style.opacity = '0'; } else canvas.remove();
    }
    ctx.scroll?.();
    if (draw) play(canvas, [{ transform: 'scale(1.09)' }, { transform: 'none' }], { duration: 120, easing: SNAP });
    else play(word, [{ transform: `${home} scale(1.14)` }, { transform: home }], { duration: 120, easing: SNAP });
    thud(stage, power);
    const unbend = bend === 'on' ? bendAround(node, { x: room / 2, y: height / 2, w: bw / 2 + 10, h: height / 2 }, node.parentElement) : null;
    active.set(stage, (now) => {
      unbend?.(now || !node.isConnected);
      const plain = settled();
      if (now || !node.isConnected) { node.replaceWith(plain); return; }
      // 본문 크기로 줄어들어 글 속에 남아요
      const em = (parseFloat(getComputedStyle(node).fontSize) || 17) * (font === 'ink' ? 1.7 : font === 'hand' ? 1.45 : 1);
      if (draw) canvas.style.height = `${canvas.clientHeight}px`; // 자리가 줄어도 먹 글씨는 눌리지 않게
      if (draw) { word.style.opacity = ''; play(word, [{ opacity: 0, transform: `scale(${em / px})` }, { opacity: 1, transform: `scale(${em / px})` }], { duration: 420, delay: 180 }); dissolve(canvas, draw, () => canvas.remove()); }
      else play(word, [{ transform: home }, { transform: `scale(${em / px})` }], { duration: 480, easing: BACK });
      play(node, [{ height: `${height}px` }, { height: `${em * (font === 'ink' ? 1.2 : font === 'hand' ? 1.25 : 1.5)}px` }], { duration: 480, easing: BACK }).then(() => setTimeout(() => node.replaceWith(plain), draw ? 260 : 0));
    });
  }
  ctx.onDispose?.(() => clearSfxWord(stage, true));
  ctx.vibrate?.([Math.round(power * 3)]);
  await ctx.wait(solo ? 420 : 480); // 글자가 먼저 박히고, 붙어 있는 문장은 조금 뒤에
}
