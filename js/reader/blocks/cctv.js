/**
 * CCTV 화면: 흑백 노이즈 화면에 카메라 이름·녹화 시각, 그 안에 보이는 장면 설명
 * { type: 'cctv', camera: 'CAM 03 · 지하 주차장', time: '2025.06.12 23:41:07', text }
 */
import { el } from '../dom.js';

export function drawCctv(block, ctx) {
  ctx.append(el('figure', { class: `b-cctv${ctx.instant ? '' : ' enter'}`, 'aria-label': 'CCTV 화면' },
    el('div', { class: 'cc-screen' },
      el('div', { class: 'cc-top' },
        el('span', { class: 'cc-rec', text: '● REC' }),
        el('span', { class: 'cc-cam', text: ctx.text(block.camera || 'CAM 01') }),
      ),
      el('p', { class: 'cc-text', text: ctx.text(block.text ?? '') }),
      block.time ? el('span', { class: 'cc-time', text: ctx.text(block.time) }) : null,
    ),
  ));
}
