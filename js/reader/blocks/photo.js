/**
 * 사진: 그림 파일 없이 이모지·짧은 장면 설명으로 만드는 폴라로이드/필름 사진
 * { type: 'photo', style: 'polaroid'|'film', scene: '🌊🏖', caption?, date? }
 * 3D가 되면: 던져진 사진이 미끄러져 멈추며 광택이 번들거리고, 폴라로이드는 탁한 잿빛에서 서서히 상이 떠올라요.
 * 필름은 길이 방향으로 말려 있다가 펴져요.
 */
import { el } from '../dom.js';
import { PHOTO_STYLES } from '../../engine/story.js?v=meteor1';
import { paper3dOk, paintDom, frameOf, clipOf, afterFonts, hold3d, release3d, cssVar } from '../gl/paper3d.js?v=p3i';
import { playTimed, photoDrop, gradientLine, paperBack } from '../gl/paper3d-c.js?v=p3i';

/** 사진 칸 그러데이션과 필름 구멍 (CSS 배경 무늬는 캔버스로 따로 그려요) */
function decorate(frame, film, out) {
  return (g, w, h, rect) => {
    if (film) {
      g.fillStyle = cssVar('--color-photo-frame-bg-3');
      for (let x = 12; x < w; x += 16) for (const y of [8, h - 8]) { g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill(); }
    }
    const pic = frame.querySelector('.ph-pic');
    if (!pic) return;
    const r = pic.getBoundingClientRect();
    const x = r.left - rect.left, y = r.top - rect.top;
    const [x0, y0, x1, y1] = gradientLine(r.width, r.height, 160);
    const grad = g.createLinearGradient(x + x0, y + y0, x + x1, y + y1);
    grad.addColorStop(0, cssVar('--color-photo-pic-bg')); grad.addColorStop(1, cssVar('--color-photo-pic-bg-2'));
    g.fillStyle = grad; g.fillRect(x, y, r.width, r.height);
    out.pic = { x, y, w: r.width, h: r.height };
  };
}

export function drawPhoto(block, ctx) {
  const style = PHOTO_STYLES.includes(block.style) ? block.style : 'polaroid';
  const frame = el('div', { class: 'ph-frame' },
    el('div', { class: 'ph-pic', role: 'img', 'aria-label': block.caption ? ctx.text(block.caption) : '사진' },
      el('span', { class: 'ph-scene', text: ctx.text(block.scene || '📷') }),
      block.date ? el('span', { class: 'ph-date', text: ctx.text(block.date) }) : null,
    ),
    block.caption ? el('figcaption', { class: 'ph-caption', text: ctx.text(block.caption) }) : null,
  );
  const fig = el('figure', { class: `b-photo ph-${style}${ctx.instant ? '' : ' enter'}` }, frame);
  ctx.append(fig);
  if (paper3dOk(ctx) && hold3d(fig)) afterFonts(() => {
    if (!fig.isConnected || !paper3dOk(ctx)) return release3d(fig);
    const film = style === 'film';
    const out = { pic: { x: 0, y: 0, w: 0, h: 0 } };
    const front = paintDom(frame, { flat: true, decorate: decorate(frame, film, out) });
    const k = front.width / Math.max(1, frame.offsetWidth);
    const pic = { x: out.pic.x * k, y: out.pic.y * k, w: out.pic.w * k, h: out.pic.h * k };
    if (film && pic.w) {
      // 필름 사진은 살짝 바랜 색 (CSS sepia와 같게)
      const g = front.getContext('2d');
      const copy = document.createElement('canvas');
      copy.width = Math.ceil(pic.w); copy.height = Math.ceil(pic.h);
      copy.getContext('2d').drawImage(front, pic.x, pic.y, pic.w, pic.h, 0, 0, copy.width, copy.height);
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.filter = 'sepia(0.25) saturate(1.1)'; g.drawImage(copy, pic.x, pic.y, pic.w, pic.h); g.restore();
    }
    const back = paperBack(front, cssVar(film ? '--color-photo-frame-bg-2' : '--color-photo-frame-bg'), 0.03);
    const state = { at: performance.now() };
    playTimed(fig, photoDrop({ el: frame, front, back, pic, film, state }), frameOf(frame, { l: 70, r: 120, t: 90, b: 60 }, clipOf(ctx)), film ? 1150 : 3250, {
      quiet: [[fig, ['enter']]],
    });
  }, frame);
}
