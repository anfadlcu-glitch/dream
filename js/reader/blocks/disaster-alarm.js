// 긴급재난문자 양식 '경보': 화면 전체가 붉게 번쩍이고 휴대폰 경보 상자가 떨면서 떠요.
// 진행은 막지 않아요 (기록 카드는 글 사이에 먼저 남고, 경보는 [확인]으로 닫아요).
import { el } from '../dom.js';
import { applyPaint } from '../block-paint.js?v=ppr1';
import { DISASTER_KIND_NAMES } from '../../engine/disaster-alert.js?v=ntc1';

/** 경보 진동: 부-웅 세 번 */
export const ALARM_BUZZ = [400, 160, 400, 160, 400];

export function alarmKind(block) {
  return Object.hasOwn(DISASTER_KIND_NAMES, block.kind) ? block.kind : 'emergency';
}

/** 경보 화면. framed면 편집기 미리보기처럼 상자 안에 */
export function alarmScene(block, ctx, { framed = false, onClose = () => {} } = {}) {
  const kind = alarmKind(block);
  const name = DISASTER_KIND_NAMES[kind];
  const still = framed || ctx.instant || ctx.reduceMotion;
  return applyPaint(el('div', { class: `sys-overlay da-overlay da-${kind}${framed ? ' da-framed' : ''}${still ? ' still' : ''}`, role: framed ? null : 'alertdialog', 'aria-modal': framed ? null : 'true', 'aria-label': name },
    el('i', { class: 'da-flash', 'aria-hidden': 'true' }),
    el('p', { class: 'da-top' }, el('span', { class: 'da-dot', 'aria-hidden': 'true' }), `${name} 수신`),
    el('section', { class: 'da-box' },
      el('header', { class: 'da-head' },
        el('span', { class: 'da-bang', 'aria-hidden': 'true', text: '!' }),
        el('div', {}, el('p', { class: 'da-name', text: name }), el('p', { class: 'da-from', text: `${ctx.text(block.label ?? '')} · 지금` }))),
      el('p', { class: 'da-text', text: ctx.text(block.text ?? '') }),
      el('p', { class: 'da-law', text: '이 문자는 재난안전법에 따라 발송되었습니다' }),
      el('button', { class: 'da-ok', type: 'button', text: '확인', onclick: onClose }))), 'disaster', block.paint);
}

/** 리더: 글 사이 기록을 남긴 뒤 화면 경보를 띄워요 */
export function showDisasterAlarm(block, ctx) {
  if (ctx.instant || ctx.skipping?.()) return;
  ctx.stage.querySelector('.da-overlay')?.remove();
  let closed = false;
  const overlay = alarmScene(block, ctx, { onClose: () => {
    if (closed) return;
    closed = true;
    const done = () => { overlay.remove(); if (!ctx.authorPreview) document.body.classList.remove('no-scroll'); };
    if (ctx.reduceMotion) return done();
    overlay.classList.add('leaving');
    setTimeout(done, 260);
  } });
  if (!ctx.authorPreview) document.body.classList.add('no-scroll');
  ctx.stage.append(overlay);
  if (!ctx.reduceMotion) ctx.vibrate?.(ALARM_BUZZ);
  ctx.playOnce?.();
  overlay.querySelector('.da-ok')?.focus({ preventScroll: true });
}
