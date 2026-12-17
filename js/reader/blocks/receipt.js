/**
 * 영수증·티켓
 * { type: 'receipt', style: 'receipt'|'ticket', title, rows: [{ label, value }], footer? }
 * 3D가 되면: 영수증은 출력구에서 한 줄씩 밀려 올라와 뜯긴 뒤 끝이 살짝 말린 채 남고,
 * 티켓은 두 색 종이가 내려앉고 오른쪽의 좁은 인쇄 여백만 떨어져요.
 */
import { ticketNode } from './ticket.js?v=2';
import { mountTicketStock } from '../gl/ticket-stock.js?v=1';
import { el } from '../dom.js';
import { drawTravelReveal } from './travel-reveal.js';
import { RECEIPT_STYLES } from '../../engine/story.js?v=tx2';
import { paper3dOk, paintDom, frameOf, clipOf, afterFonts, hold3d, release3d, bakeShade } from '../gl/paper3d.js?v=p3i';
import { playTimed, receiptPrint, receiptMs, scallopEdge, ticketDrop, paperBack, greyLike } from '../gl/paper3d-c.js?v=ticket2';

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
  if (!w || !h) return release3d(box);
  const left = box.querySelector('.ticket-main');
  const right = box.querySelector('.ticket-stub');
  const mainInk = getComputedStyle(left).color;
  const stubInk = getComputedStyle(right).color;
  const stubColor = getComputedStyle(right).backgroundColor;
  const seamX = left.offsetWidth;
  const decorate = (g) => {
    const stock = box.querySelector('.ticket-stock canvas');
    if (stock) g.drawImage(stock, 0, 0, w, h);
    g.save();
    g.lineWidth = 1;
    g.globalAlpha = .26;
    g.strokeStyle = mainInk;
    g.strokeRect(6.5, 6.5, Math.max(0, seamX - 13), Math.max(0, h - 13));
    g.strokeStyle = stubInk;
    g.strokeRect(seamX + 6.5, 6.5, Math.max(0, w - seamX - 13), Math.max(0, h - 13));
    const mark = box.querySelector('.ticket-mark').getBoundingClientRect();
    const rect = box.getBoundingClientRect();
    const x = mark.left - rect.left + mark.width / 2, y = mark.top - rect.top + mark.height / 2;
    g.globalAlpha = .58;
    g.beginPath();
    g.arc(x, y, 13, 0, Math.PI * 2);
    g.stroke();
    for (let i=-1; i<=1; i++) { g.beginPath(); g.moveTo(x-5,y+i*3+1); g.lineTo(x+5,y+i*3-1); g.stroke(); }
    g.restore();
  };
  // The regular DOM paints both paper colors and all the authored text.
  const front = paintDom(box, { grain: false, decorate });
  const cut = front.getContext('2d');
  if (cut) {
    const scale = front.width / w;
    cut.save(); cut.setTransform(1,0,0,1,0,0); cut.globalCompositeOperation = 'destination-out';
    for (const edge of [0,front.width]) {
      cut.beginPath(); cut.arc(edge, front.height*.5, 7*scale,0,Math.PI*2); cut.fill();
    }
    cut.restore();
  }
  const back = paperBack(front, getComputedStyle(left).backgroundColor, 0.05);
  const stubHeight = Math.max(9, Math.min(16, Math.round(w * .038)));
  const scale = front.width / w;
  const stub = document.createElement('canvas');
  stub.width = Math.ceil(stubHeight * scale); stub.height = front.height;
  const g = stub.getContext('2d');
  if (!g) return release3d(box);
  g.fillStyle = stubColor; g.fillRect(0, 0, stub.width, stub.height);
  g.globalCompositeOperation = 'destination-out';
  for (let y = 5 * scale; y < stub.height; y += 8 * scale) { g.beginPath(); g.arc(0, y, scale * 1.3, 0, Math.PI * 2); g.fill(); }
  const state = { at: performance.now() };
  playTimed(box, ticketDrop({ el: box, front, back, stub, stubHeight, stubSide: 'right', frontOnly: true, state }),
    frameOf(box, { l: 38, r: 56, t: 55, b: 58 }, clipOf(ctx)), 1650, { quiet: [[box, ['enter']]] });
}

export function drawReceipt(block, ctx) {
  if (block.style === 'travel') return drawTravelReveal(block, ctx);
  const style = RECEIPT_STYLES.includes(block.style) ? block.style : 'receipt';
  const rows = (Array.isArray(block.rows) ? block.rows : []).filter((r) => r?.label || r?.value);
  const box = style === 'ticket' ? ticketNode(block, ctx.text, !ctx.instant) : el('section', { class: `b-receipt rc-${style}${ctx.instant ? '' : ' enter'}`, 'aria-label': style === 'ticket' ? '티켓' : '영수증' },
    el('strong', { class: 'rc-title', text: ctx.text(block.title || (style === 'ticket' ? 'TICKET' : '영수증')) }),
    el('dl', { class: 'rc-rows' }, rows.flatMap((r) => [el('dt', { text: ctx.text(r.label ?? '') }), el('dd', { text: ctx.text(r.value ?? '') })])),
    block.footer ? el('p', { class: 'rc-footer', text: ctx.text(block.footer) }) : null,
  );
  ctx.append(box);
  if (style === 'ticket') { const stop = mountTicketStock(box); ctx.onDispose?.(stop); }
  if (paper3dOk(ctx) && hold3d(box)) afterFonts(() => {
    if (!box.isConnected || !paper3dOk(ctx)) return release3d(box);
    if (style === 'ticket') ticket3d(box, ctx); else receipt3d(box, ctx);
  }, box);
}
