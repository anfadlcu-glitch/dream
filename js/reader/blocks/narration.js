// 지문: 그냥 문단 하나 (글 꾸미기: 굵게·기울임·크기·정렬·색·글자 움직임)
// spoiler: true → 흐린 가림막으로 덮여 있고, 독자가 눌러야 보임 ([스포] 문법)
// fx: 'type' | 'blood' | 'window' → [타자]·[피]·[창문] 글자 연출
// 여러 줄 문단은 '한 줄씩' 읽기에서 탭할 때마다 한 줄씩 나타나요 (ctx.later)
import { el, formatClass, writeText, setMarkedText } from '../dom.js';

/** 글자 연출마다 한 글자 사이 시간(ms) */
const FX_SPEED = { type: 45, blood: 80, window: 95 };

export async function drawNarration(block, ctx) {
  if (block.fx && FX_SPEED[block.fx]) return drawFx(block, ctx);
  const p = el('p', { class: `b-narration ${formatClass(block.format)}`.trim() });
  if (block.spoiler) return drawSpoiler(p, block, ctx);

  const text = (ctx.markedText ?? ctx.text)(block.text);
  const lines = text.split('\n');
  // 한 줄씩: 첫 줄만 보여 주고, 나머지 줄은 독자가 탭할 때마다 하나씩
  if (ctx.later && !ctx.instant && lines.length > 1 && block.format?.anim !== 'typewriter') {
    const line = (s, enter) => {
      const span = el('span', { class: `n-line${enter ? ' enter' : ''}` });
      setMarkedText(span, s);
      return span;
    };
    p.append(line(lines[0], false));
    ctx.append(p);
    for (const s of lines.slice(1)) {
      ctx.later(() => {
        p.append('\n', line(s, !ctx.reduceMotion));
        ctx.scroll();
      });
    }
    return;
  }
  ctx.append(p);
  await writeText(p, text, block.format, ctx);
}

function drawSpoiler(p, block, ctx) {
  setMarkedText(p, (ctx.markedText ?? ctx.text)(block.text));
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
async function drawFx(block, ctx) {
  const fx = block.fx;
  const chars = Array.from(ctx.text(block.text));
  const line = el('span', { class: 'fx-text' });
  const p = el('p', { class: `b-narration fx-${fx} ${formatClass(block.format)}`.trim(), 'aria-label': chars.join('') }, line);
  const caret = fx === 'type' ? el('span', { class: 'fx-caret', 'aria-hidden': 'true' }) : null;
  if (caret) p.append(caret);
  const node = fx === 'window' ? el('div', { class: 'fx-glass' }, el('span', { class: 'fx-fog', 'aria-hidden': 'true' }), p) : p;
  ctx.append(node);

  const still = ctx.instant || ctx.reduceMotion;
  let count = 0;
  const add = (ch, animate) => {
    if (ch === '\n' || ch === ' ') {
      line.append(ch);
      return;
    }
    count += 1;
    // 핏방울은 글자 몇 개에만 (늘 같은 자리: 다시 읽어도 같은 모양)
    const drip = fx === 'blood' && count % 3 === 2 ? ' drip' : '';
    line.append(el('span', { class: `fx-ch${animate ? ' in' : ''}${drip}`, 'aria-hidden': 'true', text: ch }));
  };
  if (still) {
    for (const ch of chars) add(ch, false);
    p.classList.add('done');
    return;
  }
  p.classList.add('typing');
  for (let i = 0; i < chars.length; i++) {
    if (ctx.skipping()) {
      for (const ch of chars.slice(i)) add(ch, false);
      break;
    }
    add(chars[i], true);
    if (fx === 'type' && chars[i].trim()) ctx.sound()?.tick();
    if (i % 4 === 0) ctx.scroll();
    await ctx.wait(chars[i] === '\n' ? FX_SPEED[fx] * 4 : FX_SPEED[fx]);
  }
  p.classList.remove('typing');
  p.classList.add('done');
  ctx.scroll();
}
