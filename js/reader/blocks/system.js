// 시스템창: 상태창(status) / 알림(alert) / 퀘스트(quest) / 경고(warning)
// display: 'inline'(기본, 글 사이에 뜸) / 'popup'(화면 가운데 팝업 + 안쪽 버튼, 눌러야 넘어감)
import { el } from '../dom.js';
import { applyPaint } from '../block-paint.js?v=ppr1';
import { SYSTEM_STYLES, SYSTEM_SKINS, SYSTEM_TINTS } from '../../engine/story.js?v=stg14';
import { visibleOptions } from '../../engine/player.js?v=stg14';

const DEFAULT_TITLES = { status: '상태창', alert: '알림', quest: '퀘스트', warning: '경고' };
const ICONS = { status: '▣', alert: '🔔', quest: '❖', warning: '⚠' };

function toggle(event) {
  const button = event.currentTarget;
  const closed = button.closest('.b-system').classList.toggle('closed');
  button.setAttribute('aria-expanded', String(!closed));
  button.setAttribute('aria-label', closed ? '시스템창 펼치기' : '시스템창 접기');
}

/** 시스템창 상자 하나 (글 사이용·팝업용 공통) */
function systemBox(block, ctx, { animate, closable, id }) {
  const style = SYSTEM_STYLES.includes(block.style) ? block.style : 'status';
  const skin = SYSTEM_SKINS.includes(block.skin) ? block.skin : 'glass';
  const tint = SYSTEM_TINTS.includes(block.tint) ? ` tinted sys-tint-${block.tint}` : '';
  const notice = ['basic', 'warning'].includes(block.notice) ? block.notice : null;
  const ribbon = notice === 'warning' ? 'EMERGENCY // ALERT' : notice === 'basic' ? 'SYSTEM // NOTICE' : 'SYSTEM';
  const box = el('section', { class: `b-system sys-${style} skin-${skin}${tint}${notice ? ` notice-system notice-${notice}` : ''}${animate ? ' enter' : ''}`, role: style === 'warning' && closable ? 'alert' : null },
    el('div', { class: 's-bar' },
      el('span', { class: 's-label', 'aria-hidden': 'true', text: ribbon }),
      // ✕: 이 창만 작게 접어요 (이야기 진행에는 영향 없음). 다시 누르면 펼침
      closable ? el('button', { class: 's-close', type: 'button', 'aria-label': '시스템창 접기', 'aria-expanded': 'true', text: '✕', onclick: toggle }) : null,
    ),
    el('header', { class: 's-title', id },
      notice ? null : el('span', { class: 's-icon', 'aria-hidden': 'true', text: ICONS[style] }),
      ctx.text(block.title ?? DEFAULT_TITLES[style]),
    ),
    el('p', { class: 's-text', text: ctx.text(block.text) }),
  );
  return applyPaint(box, 'system', block.paint);
}

let popupCount = 0;

/** 경고 시스템창이 뜰 때 짧은 진동 (부르르-) */
export const WARNING_BUZZ = [70, 50, 140];

export function drawSystem(block, ctx) {
  if (block.display === 'popup') return drawPopup(block, ctx);
  const box = systemBox(block, ctx, { animate: !ctx.instant, closable: true });
  ctx.append(box);
  if ((block.style === 'warning' || block.notice === 'warning') && !ctx.instant && !ctx.reduceMotion) ctx.vibrate?.(WARNING_BUZZ);
  // 시스템창은 화면 한가운데에 뜨도록 스크롤 (불러오기로 다시 그릴 때는 그대로)
  if (!ctx.instant && !ctx.quiet?.()) box.scrollIntoView?.({ block: 'center', behavior: ctx.reduceMotion ? 'auto' : 'smooth' });
  return undefined;
}

/** 지나간 팝업은 글 사이에 기록으로 남김 (무슨 버튼을 눌렀는지 함께) */
function record(block, ctx, label) {
  const box = systemBox(block, ctx, { animate: false, closable: true });
  box.classList.add('was-popup');
  if (label) box.append(el('p', { class: 's-picked', text: `→ ${label}` }));
  return box;
}

/**
 * 팝업: 화면 전체를 어둡게 흐리고 가운데에 창. 버튼을 누르면 효과(기억)가 저장되고 창이 사라져요
 * @returns {number} 누를 수 있는 버튼 수 (0이면 막다른 길)
 */
function drawPopup(block, ctx) {
  if (ctx.chosen !== undefined) { // 불러오기: 기록만
    const option = (block.buttons?.length ? block.buttons : [{ text: '확인' }])[ctx.chosen];
    ctx.append(record(block, ctx, ctx.text(option?.text ?? '')));
    return 1;
  }
  const options = visibleOptions(block, ctx.vars);
  if (!options.length) return 0;

  const titleId = `sys-popup-${++popupCount}`;
  const box = systemBox(block, ctx, { animate: !ctx.reduceMotion, closable: false, id: titleId });
  box.classList.add('in-popup');
  if ((block.style === 'warning' || block.notice === 'warning') && !ctx.reduceMotion) ctx.vibrate?.(WARNING_BUZZ);
  const actions = el('div', { class: 's-actions' });
  const overlay = el('div', { class: block.notice ? 'sys-overlay notice-overlay' : 'sys-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId }, box);
  box.append(actions);

  options.forEach(({ option, index }, n) => {
    const button = el('button', { class: `s-action${n === 0 ? ' primary' : ''}`, type: 'button', text: ctx.text(option.text || '확인') });
    button.addEventListener('click', () => {
      for (const b of actions.querySelectorAll('button')) b.disabled = true;
      const done = () => {
        overlay.remove();
        if (!ctx.authorPreview) document.body.classList.remove('no-scroll');
        ctx.append(record(block, ctx, ctx.text(option.text || '확인')));
        ctx.onChoose(index);
      };
      if (ctx.reduceMotion) return done();
      overlay.classList.add('leaving'); // 페이드아웃 뒤 선명한 본문으로
      setTimeout(done, 260);
    });
    actions.append(button);
  });

  if (!ctx.authorPreview) document.body.classList.add('no-scroll'); // 본문 스크롤 멈춤
  ctx.stage.append(overlay);
  ctx.playOnce?.();
  actions.querySelector('button')?.focus({ preventScroll: true });
  return options.length;
}
