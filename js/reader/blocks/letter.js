/**
 * 편지·일기·쪽지: 종이 느낌 카드
 * { type: 'letter', style: 'letter'|'diary'|'memo', title?, date?, text, sign?, folded? }
 * folded면 접힌 채로 나오고 '펼쳐 보기'를 눌러야 내용이 보여요.
 * 3D가 되면: 편지는 세 번 접힌 종이, 쪽지는 반 접힌 종이가 내려앉아 한 칸씩 펼쳐지고, 접힌 자국이 남아요. 일기는 접지 않고 내려앉아요.
 */
import { el } from '../dom.js';
import { LETTER_STYLES } from '../../engine/story.js?v=meteor1';
import { paper3dOk, paintDom, frameOf, clipOf, afterFonts, hold3d, release3d, ruleLines, bakeShade } from '../gl/paper3d.js?v=p3i';
import { playTimed, foldSheet, FOLD_LINES, creaseMarks, paperBack, greyLike } from '../gl/paper3d-c.js?v=p3i';

const LABELS = { letter: '편지', diary: '일기', memo: '쪽지' };
const FOLDS = { letter: 'thirds', memo: 'half', diary: 'none' };

/** 3D로 종이를 내려앉히고(land) 펼쳐요 */
function unfold3d(card, paper, style, ctx, land) {
  if (!paper3dOk(ctx) || !hold3d(card)) return;
  afterFonts(() => {
    if (!paper.isConnected || !paper3dOk(ctx)) return release3d(card);
    const fold = FOLDS[style];
    const lines = FOLD_LINES[fold];
    const cs = getComputedStyle(paper);
    const front = paintDom(paper, {
      flat: true,
      decorate: (g, w, h, rect) => {
        if (style === 'diary') ruleLines(g, rect, paper, { period: 1.9 * parseFloat(cs.fontSize), offset: 20, color: getComputedStyle(document.body).getPropertyValue('--color-paper-letter-bg-3').trim() });
        creaseMarks(g, w, h, lines);
      },
    });
    const back = paperBack(front, cs.backgroundColor);
    const state = { at: performance.now(), land };
    const ms = (land ? 340 : 0) + (lines.length === 2 ? 340 : 0) + 640;
    playTimed(card, foldSheet({ el: paper, front, back, fold, state }), frameOf(paper, { l: 50, r: 50, t: 70, b: 60 }, clipOf(ctx)), ms, {
      quiet: [[card, ['enter', 'opened']]],
      onDone: () => {
        if (!lines.length) return;
        // 펼친 뒤에도 접힌 자국(살짝 들린 칸의 빛·그늘)이 남아요
        const grey = greyLike(front);
        const g = grey.getContext('2d');
        const k = grey.width / Math.max(1, paper.offsetWidth);
        g.scale(k, k);
        creaseMarks(g, paper.offsetWidth, paper.offsetHeight, lines);
        if (bakeShade(paper, foldSheet({ el: paper, front: grey, back: grey, fold, state, bake: true }))) paper.classList.add('p3-shade');
      },
    });
  }, paper);
}

export function drawLetter(block, ctx) {
  const style = LETTER_STYLES.includes(block.style) ? block.style : 'letter';
  const paper = el('div', { class: 'l-paper' },
    block.date ? el('p', { class: 'l-date', text: ctx.text(block.date) }) : null,
    block.title ? el('h3', { class: 'l-title', text: ctx.text(block.title) }) : null,
    el('p', { class: 'l-text', text: ctx.text(block.text) }),
    block.sign ? el('p', { class: 'l-sign', text: ctx.text(block.sign) }) : null,
  );
  const card = el('section', { class: `b-letter l-${style}${ctx.instant ? '' : ' enter'}`, 'aria-label': LABELS[style] });

  if (block.folded && !ctx.instant) {
    const open = el('button', { class: 'l-open', type: 'button' },
      el('span', { class: 'l-open-icon', 'aria-hidden': 'true', text: style === 'letter' ? '✉' : style === 'diary' ? '📔' : '📝' }),
      el('span', { text: `${block.title ? ctx.text(block.title) : LABELS[style]} — 펼쳐 보기` }),
    );
    open.addEventListener('click', () => {
      open.replaceWith(paper);
      card.classList.add('opened');
      unfold3d(card, paper, style, ctx, false);
      ctx.scroll();
    });
    card.append(open);
  } else {
    card.append(paper);
  }
  ctx.append(card);
  if (!block.folded) unfold3d(card, paper, style, ctx, true);
}
