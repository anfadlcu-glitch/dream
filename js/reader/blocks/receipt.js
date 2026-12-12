/**
 * 영수증·티켓
 * { type: 'receipt', style: 'receipt'|'ticket', title, rows: [{ label, value }], footer? }
 * 3D가 되면: 영수증은 출력구에서 한 줄씩 밀려 올라와 뜯긴 뒤 끝이 살짝 말린 채 남고,
 * 티켓은 빳빳한 코팅 종이가 떨어져 반짝인 뒤 아래 꼬리표가 절취선을 따라 뜯겨 나가요.
 */
import { el } from '../dom.js';
import { RECEIPT_STYLES } from '../../engine/story.js';
import { paper3dOk, paintDom, frameOf, clipOf, afterFonts, hold3d, release3d, bakeShade } from '../gl/paper3d.js?v=p3d';
import { playTimed, receiptPrint, receiptMs, scallopEdge, ticketDrop, ticketPaint, ticketStub, notchEdges, paperBack, greyLike } from '../gl/paper3d-c.js?v=p3d';

function receipt3d(box, ctx) {
  const w = box.offsetWidth, h = box.offsetHeight;
  const front = scallopEdge(paintDom(box), w);
  const back = paperBack(front, getComputedStyle(box).backgroundColor, 0.12);
  const state = { at: performance.now() };
  playTimed(box, receiptPrint({ el: box, front, back, state }), frameOf(box, { l: 50, r: 50, t: 60, b: 50 }, clipOf(ctx)), receiptMs(h), {
    quiet: [[box, ['enter']]],
    onDone: () => {
      const grey = scallopEdge(greyLike(front), w);
      if (bakeShade(box, receiptPrint({ el: box, front: grey, back: grey, state, bake: true }))) box.classList.add('p3-shade');
    },
  });
}

function ticket3d(box, ctx) {
  const w = box.offsetWidth, h = box.offsetHeight;
  // 그러데이션 바탕은 무늬(pattern)로 칠해요 (둥근 모서리 안에만)
  const bg = document.createElement('canvas');
  bg.width = Math.max(1, Math.ceil(w)); bg.height = Math.max(1, Math.ceil(h));
  ticketPaint(bg.getContext('2d'), w, h);
  const paper = bg.getContext('2d').createPattern(bg, 'no-repeat') ?? undefined;
  const front = notchEdges(paintDom(box, { paper, grain: false }), w, h);
  const back = paperBack(front, getComputedStyle(document.body).getPropertyValue('--color-paper-back').trim(), 0.05);
  const stubHeight = Math.min(56, Math.round(h * 0.5));
  const stub = ticketStub(w, stubHeight, front.width / Math.max(1, w));
  const state = { at: performance.now() };
  playTimed(box, ticketDrop({ el: box, front, back, stub, stubHeight, state }), frameOf(box, { l: 60, r: 60, t: 80, b: stubHeight + h * 0.5 + 40 }, clipOf(ctx)), 1650, {
    quiet: [[box, ['enter']]],
  });
}

export function drawReceipt(block, ctx) {
  const style = RECEIPT_STYLES.includes(block.style) ? block.style : 'receipt';
  const rows = (Array.isArray(block.rows) ? block.rows : []).filter((r) => r?.label || r?.value);
  const box = el('section', { class: `b-receipt rc-${style}${ctx.instant ? '' : ' enter'}`, 'aria-label': style === 'ticket' ? '티켓' : '영수증' },
    el('strong', { class: 'rc-title', text: ctx.text(block.title || (style === 'ticket' ? 'TICKET' : '영수증')) }),
    el('dl', { class: 'rc-rows' }, rows.flatMap((r) => [el('dt', { text: ctx.text(r.label ?? '') }), el('dd', { text: ctx.text(r.value ?? '') })])),
    block.footer ? el('p', { class: 'rc-footer', text: ctx.text(block.footer) }) : null,
  );
  ctx.append(box);
  if (paper3dOk(ctx) && hold3d(box)) afterFonts(() => {
    if (!box.isConnected || !paper3dOk(ctx)) return release3d(box);
    if (style === 'ticket') ticket3d(box, ctx); else receipt3d(box, ctx);
  }, box);
}
