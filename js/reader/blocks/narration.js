// 지문: 그냥 문단 하나 (글 꾸미기: 굵게·기울임·크기·정렬·색·글자 움직임)
// spoiler: true → 흐린 가림막으로 덮여 있고, 독자가 눌러야 보임 ([스포] 문법)
// fx: 'type' | 'blood' | 'window' → [타자]·[피]·[창문] 글자 연출
// 여러 줄 문단은 '한 줄씩' 읽기에서 탭할 때마다 한 줄씩 나타나요 (ctx.later)
import { playGl } from '../gl/runtime.js?v=fxs2';
import { bloodDrips } from '../gl/fx.js?v=fxs2';
import { paintNarrationBox } from '../narration-box.js?v=1';
import { el, formatClass, writeText, setMarkedText, styledTextParts, splitStyledLines, setStyledText, monologueAppender } from '../dom.js?v=authorstyle1';
import { drawEffect } from './effect.js?v=fxs2';
import { blackoutTiming } from '../../engine/blackout.js?v=fxs2';
import { officialDoc } from './desktop.js?v=stg11';

/** 글자 연출마다 한 글자 사이 시간(ms) */
const FX_SPEED = { type: 45, blood: 80, window: 95 };

// 짧은 동일 의성어 3박만 박자 연출을 붙입니다. 일반 문장과 마침표는 그대로 둡니다.
export function knockBeats(text) {
  const match = String(text ?? '').trim().match(/^([\p{L}]{1,6})\.[ 	]*(\1)\.[ 	]*(\1)\.$/u);
  return match ? match.slice(1).map((word) => word + '.') : null;
}

async function drawKnocks(block, ctx, beats) {
  let dark;
  if (block.fx === 'blackout') {
    dark = drawEffect({ effect: 'blackout', blackoutHoldMs: block.blackoutHoldMs, blackoutColor: block.blackoutColor }, ctx);
    await ctx.wait(blackoutTiming(block.blackoutHoldMs).reveal);
  }
  const p = paintNarrationBox(el('p', {
    class: `b-narration knock-line ${formatClass(block.format)}${block.fx ? ` tx-${block.fx}` : ''}`.trim(),
    'aria-label': beats.join(' '),
  }), block.box);
  const line = el('span', { 'aria-hidden': 'true' });
  p.append(line);
  ctx.append(p);
  const log = p.parentElement;
  const boundaries = block.textSpans?.length ? [...block.text.matchAll(/[\p{L}]{1,6}\./gu)] : null;
  for (let i = 0; i < beats.length; i++) {
    const skip = ctx.skipping?.();
    if (i) line.append(' ');
    if (boundaries?.[i]) {
      const { index } = boundaries[i];
      const item = el('span');
      setStyledText(item, styledTextParts(block,ctx,index,index+beats[i].length));
      line.append(...item.childNodes);
    } else line.append(beats[i]);
    if (!skip) {
      if (i === 0) ctx.thrillerSound?.('knock', { spacing: 0.5, repeat: block.sfxRepeat });
      log?.classList.remove('knock-jolt');
      log?.getBoundingClientRect();
      log?.classList.add('knock-jolt');
    }
    if (i < beats.length - 1) await ctx.wait(500);
  }
  await dark;
}

export async function drawNarration(block, ctx) {
  const beats = block.sfx === 'knock' && !block.spoiler ? knockBeats(block.text) : null;
  if (beats && !ctx.instant && !ctx.reduceMotion && !ctx.skipping?.()) return drawKnocks(block, ctx, beats);
  if (block.fx && FX_SPEED[block.fx]) return drawFx(block, ctx);
  if (block.fx && SCENE_FX.includes(block.fx)) return drawSceneFx(block, ctx);
  // 공문서 문단: 가상 컴퓨터 공문서와 같은 종이 (기관명 · 수신/제목 · 표 · 그림 · 발행 직인 · 하단)
  if (block.format?.layout === 'official' && !block.spoiler) {
    const rows = String(ctx.text(block.text)).split('\n').map((s) => s.trim()).filter(Boolean);
    const doc = officialDoc([ctx.text(block.docTitle || '공    문'), ...rows], ctx);
    doc.classList.add('b-official-doc');
    ctx.append(el('div', { class: 'b-narration b-official' }, doc));
    return 1;
  }
  const p = paintNarrationBox(el('p', { class: `b-narration ${formatClass(block.format)}`.trim() }), block.box);
  const isDoc = ['notepad', 'official'].includes(block.format?.layout);
  if (isDoc && block.docTitle) p.dataset.docTitle = ctx.text(block.docTitle); // 창 제목 (CSS attr()로만 보여요)
  if (block.spoiler) return drawSpoiler(p, block, ctx);

  const text = (ctx.markedText ?? ctx.text)(block.text);
  const parts = block.textSpans?.length ? styledTextParts(block,ctx) : null;
  const lines = parts ? splitStyledLines(parts) : text.split('\n');
  // 한 줄씩: 첫 줄만 보여 주고, 나머지 줄은 독자가 탭할 때마다 하나씩
  if ((ctx.later || ctx.splitCuts) && (!ctx.instant || ctx.splitCuts) && !isDoc && lines.length > 1 && !block.format?.delivery && !['typewriter', 'typewriterSound'].includes(block.format?.anim)) {
    const line = (s, enter) => {
      const span = el('span', { class: `n-line${enter ? ' enter' : ''}` });
      if (parts) setStyledText(span,s);
      else setMarkedText(span, s);
      return span;
    };
    p.append(line(lines[0], false));
    ctx.append(p);
    let current = p;
    for (const s of lines.slice(1)) {
      const next = ctx.instant ? (/** @type {() => void} */ run) => run() : ctx.later;
      next(() => {
        if (ctx.oneCut?.() && ctx.appendCutLine) {
          current = paintNarrationBox(el('p', { class: p.className }, line(s, !ctx.reduceMotion)), block.box);
          ctx.appendCutLine(current);
        } else {
          current.append('\n', line(s, !ctx.reduceMotion));
          ctx.scroll();
        }
      });
    }
    return;
  }
  ctx.append(p);
  await writeText(p, text, block.format, ctx, parts);
}

function drawSpoiler(p, block, ctx) {
  if (block.textSpans?.length) setStyledText(p,styledTextParts(block,ctx));
  else setMarkedText(p, (ctx.markedText ?? ctx.text)(block.text));
  p.setAttribute('aria-hidden', 'true');
  const cover = el('button', { class: 'spoiler-cover', type: 'button', text: '스포일러 · 눌러서 보기' });
  const box = el('div', { class: 'b-spoiler' }, p, cover);
  cover.addEventListener('click', () => {
    box.classList.add('revealed');
    p.removeAttribute('aria-hidden');
    cover.remove();
  });
  ctx.append(box);
}

/**
 * [타자] 한 글자씩 탁탁 + 깜빡이는 커서
 * [피]   붉게 꾹 찍히고, 몇 글자 아래로 핏방울이 흘러내림
 * [창문] 김 서린 유리창 위에 손가락으로 쓴 글씨가 문질러지듯 떠오름
 * 탭(빨리감기)·연출 끄기·불러오기 중이면 남은 글자를 한 번에
 */
const SCENE_FX = ['blackout', 'shake', 'big', 'small', 'swap', 'glitch', 'address'];
/** [글자바뀜]: 처음 문장이 이만큼 보인 뒤 바뀜 (탭하면 바로) */
const SWAP_MS = 2000;

/**
 * [암전] 화면이 1초쯤 깜깜해졌다가 밝아지며 문장 등장
 * [흔들림] 문장이 나오는 순간 화면이 짧게 흔들림 (+진동)
 * [크게] 1.35배 굵게 / [작게] 0.85배 작고 흐리게 (속삭임)
 * [글자바뀜] 처음 문장 → 2초 뒤(또는 탭) 글리치와 함께 바뀐 문장으로 고정
 */
async function drawSceneFx(block, ctx) {
  const fx = block.fx;
  // tx-: 화면 연출(effect.js)의 fx-blackout·fx-shake 클래스와 겹치지 않게
  const p = paintNarrationBox(el('p', { class: `b-narration tx-${fx} ${formatClass(block.format)}`.trim() }), block.box);
  const text = (ctx.markedText ?? ctx.text)(block.text);
  const quiet = ctx.instant || ctx.reduceMotion;
  const paint = () => {
    if (block.textSpans?.length) setStyledText(p,styledTextParts(block,ctx));
    else setMarkedText(p,text);
  };

  if (fx === 'swap') {
    const after = (ctx.markedText ?? ctx.text)(block.after ?? '');
    if (ctx.instant || !after) {
      if (after) setMarkedText(p,after);
      else paint();
      ctx.append(p);
      return;
    }
    paint();
    ctx.append(p);
    await ctx.wait(SWAP_MS);
    if (!quiet) {
      p.classList.add('swapping');
      await new Promise((r) => setTimeout(r, 260)); // 글리치 한가운데에서 글을 바꿈
    }
    setMarkedText(p, after);
    if (!quiet) setTimeout(() => p.classList.remove('swapping'), 260);
    ctx.scroll();
    return;
  }

  if (fx === 'glitch') {
    // [글리치] 문장: 글자가 어긋났다가 돌아옴. *별표* 낱말은 천천히 몇 번 깜빡임
    const strength = ['weak', 'normal', 'strong'].includes(block.strength) ? block.strength : 'normal';
    p.classList.add(`g-${strength}`);
    if (block.textSpans?.length) {
      const range = (from,to,flick) => {
        if (from === to) return;
        const span = el('span', {class:flick ? 'tx-flick' : ''});
        setStyledText(span,styledTextParts(block,ctx,from,to));
        p.append(span);
      };
      let at = 0;
      for (const match of block.text.matchAll(/\*([^*]+)\*/g)) {
        range(at,match.index,false);
        at = match.index + match[0].length;
        range(match.index+1,at-1,true);
      }
      range(at,block.text.length,false);
    } else {
    text.split(/\*([^*]+)\*/).forEach((part, i) => {
      if (!part) return;
      const span = el('span', { class: i % 2 ? 'tx-flick' : '' });
      setMarkedText(span, part);
      p.append(span);
    });
    }
    ctx.append(p);
    if (quiet) return;
    p.classList.add('glitching');
    if (strength !== 'weak') ctx.vibrate?.([20, 40, 20]);
    await ctx.wait(strength === 'strong' ? 1600 : strength === 'weak' ? 700 : 1100);
    p.classList.remove('glitching');
    return;
  }

  if (fx === 'address') {
    // [독자호명]: 이야기 밖에서 화면이 독자에게 직접 말을 거는 문장. 잠깐 다른 글이 어두워짐
    paint();
    if (quiet) {
      ctx.append(p);
      return;
    }
    ctx.stage.classList.add('addressing');
    await ctx.wait(500);
    ctx.append(p);
    await ctx.wait(Math.min(4000, 1400 + text.length * 40));
    ctx.stage.classList.remove('addressing');
    return;
  }

  if (fx === 'blackout' && !quiet) {
    const dark = drawEffect({ effect: 'blackout', blackoutHoldMs: block.blackoutHoldMs, blackoutColor: block.blackoutColor }, ctx);
    await ctx.wait(blackoutTiming(block.blackoutHoldMs).reveal); // 가장 어두울 때 글을 넣고, 밝아지며 보이게
    paint();
    ctx.append(p);
    await dark;
    return;
  }
  paint();
  ctx.append(p);
  if (fx === 'shake' && !quiet) {
    ctx.vibrate?.([60, 40, 60]);
    await drawEffect({ effect: 'shake' }, ctx);
  }
}

/** 0~1 사이의 고정된 값 (n이 같으면 늘 같아요) */
const fixedRandom = (n) => { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
/** [피] 글자 n번째의 핏물 모양. 핏물이 없는 글자는 null */
export function bloodDripLook(n) {
  if (fixedRandom(n) > 0.42 && n % 4 !== 2) return null;
  return {
    '--drip-x': `${(30 + fixedRandom(n + 0.31) * 40).toFixed(1)}%`,
    '--drip': `${(0.15 + Math.pow(fixedRandom(n + 0.57), 1.8) * 2).toFixed(2)}em`,
    '--drip-w': `${(1.1 + Math.pow(fixedRandom(n + 0.73), 1.5) * 2).toFixed(1)}px`,
    '--drip-dur': `${(2.2 + fixedRandom(n + 0.91) * 1.8).toFixed(2)}s`,
  };
}

/** [피] 글자 가장자리를 붓으로 쓴 것처럼 거칠게 만드는 SVG 필터 (한 번만 만들어요) */
function ensureBloodFilter() {
  if (document.getElementById('fx-blood-rough')) return;
  const ns = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs) => { const node = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v); return node; };
  const svg = make('svg', { class: 'fx-svg-defs', width: '0', height: '0', 'aria-hidden': 'true', focusable: 'false' });
  const filter = make('filter', { id: 'fx-blood-rough', x: '-5%', y: '-20%', width: '110%', height: '220%' });
  filter.append(
    make('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.32', numOctaves: '2', seed: '7', result: 'n' }),
    make('feDisplacementMap', { in: 'SourceGraphic', in2: 'n', scale: '1.3', xChannelSelector: 'R', yChannelSelector: 'G' }),
  );
  svg.append(filter);
  document.body.append(svg);
}

async function drawFx(block, ctx) {
  const fx = block.fx;
  const characters = block.textSpans?.length
    ? styledTextParts(block,ctx,0,block.text.length,false).flatMap(({text,format}) => Array.from(text,(ch) => ({ch,format})))
    : Array.from(ctx.text(block.text),(ch) => ({ch}));
  const chars = characters.map(({ch}) => ch);
  const line = el('span', { class: 'fx-text' });
  if (fx === 'blood') ensureBloodFilter();
  const p = paintNarrationBox(el('p', { class: `b-narration fx-${fx} ${formatClass(block.format)}`.trim(), 'aria-label': chars.join('') }, line), block.box);
  const caret = fx === 'type' ? el('span', { class: 'fx-caret', 'aria-hidden': 'true' }) : null;
  if (caret) p.append(caret);
  const node = fx === 'window' ? el('div', { class: 'fx-glass' }, el('span', { class: 'fx-fog', 'aria-hidden': 'true' }), p) : p;
  ctx.append(node);

  const still = ctx.instant || ctx.reduceMotion;
  const destination = monologueAppender(line, block.format?.delivery);
  let count = 0;
  const add = ({ch,format}, animate) => {
    const {delivery, ...rest} = format ?? {};
    const target = destination(delivery);
    const cls = formatClass(rest);
    if (ch === '\n' || ch === ' ') {
      target.append(cls && ch !== '\n' ? el('span', {class: `fmt-inline ${cls}`,text:ch}) : ch);
      return;
    }
    count += 1;
    // 핏물은 글자 몇 개에서만, 자리·굵기·길이는 글자마다 달라요 (늘 같은 값: 다시 읽어도 같은 모양)
    const look = fx === 'blood' ? bloodDripLook(count) : null;
    target.append(el('span', { class: `fx-ch${animate ? ' in' : ''}${look ? ' drip' : ''}${cls ? ' fmt-inline ' + cls : ''}`, 'aria-hidden': 'true', text: ch,
      ...(look ? { vars: look } : {}) }));
  };
  if (still) {
    for (const ch of characters) add(ch, false);
    p.classList.add('done');
    return;
  }
  p.classList.add('typing');
  // [피]: three.js가 되면 번들거리는 피가 흘러내려요. 그동안 CSS 핏방울은 숨겼다가, 사라질 때 그대로 남겨요
  if (fx === 'blood') {
    const ms = chars.length * FX_SPEED.blood + 3800;
    const gl = playGl(bloodDrips(p), ms, ctx.cinematicScroller ?? (ctx.insideScroller ? ctx.stage.parentElement : null));
    if (gl) {
      p.classList.add('gl-dripping');
      const unregister = ctx.onDispose?.(() => gl.remove());
      setTimeout(() => { p.classList.remove('gl-dripping'); unregister?.(); }, ms - 650);
    }
  }
  for (let i = 0; i < chars.length; i++) {
    if (ctx.skipping()) {
      for (const ch of characters.slice(i)) add(ch, false);
      break;
    }
    add(characters[i], true);
    if (fx === 'type' && block.format?.anim === 'typewriterSound' && chars[i].trim()) ctx.typingTick?.();
    if (i % 4 === 0) ctx.scroll();
    await ctx.wait(chars[i] === '\n' ? FX_SPEED[fx] * 4 : FX_SPEED[fx]);
  }
  p.classList.remove('typing');
  p.classList.add('done');
  ctx.scroll();
}
