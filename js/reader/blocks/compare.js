// 두 기록을 같은 위치에 겹쳐 좌우로 비교합니다. 손을 쓰지 않아도 같은 단서를 읽을 수 있어요.
import { el } from '../dom.js';
import { paper3dOk, paintDom, frameOf, clipOf, play3d, afterFonts, hold3d, release3d } from '../gl/paper3d.js?v=fxs2';
import { compareRoll } from '../gl/paper3d-b.js?v=fxs2';

function record(label, text, imageSrc) {
  const pane = el('div', { class: 'cmp-pane' });
  const sheet = el('div', { class: 'cmp-sheet' },
    el('span', { class: 'cmp-label', text: label }),
    el('p', { class: 'cmp-transcript', text }));
  if (imageSrc) {
    const image = el('img', { alt: '', draggable: 'false', decoding: 'async' });
    image.addEventListener('error', () => image.remove(), { once: true });
    pane.append(image);
    image.src = imageSrc;
  }
  pane.append(sheet);
  return pane;
}

export function drawCompare(block, ctx) {
  const beforeLabel = ctx.text(block.beforeLabel || '이전 기록');
  const afterLabel = ctx.text(block.afterLabel || '이후 기록');
  const before = ctx.text(block.before);
  const after = ctx.text(block.after);
  const src = (value) => value?.startsWith('img-') ? ctx.story?.assets?.[value]?.data : value;
  const prior = record(beforeLabel, before, src(block.beforeImage));
  const current = record(afterLabel, after, src(block.afterImage));
  prior.classList.add('cmp-before');
  current.classList.add('cmp-after');
  const viewport = el('div', { class: 'cmp-window', 'aria-hidden': 'true' }, prior, current,
    el('span', { class: 'cmp-seam' }, el('span', { class: 'cmp-handle' })));
  // 범위 입력은 키보드/스크린리더 사용자에게 노출하고 기록 원문도 클리핑 없이 제공해요.
  const accessibleCopies = el('div', { class: 'cmp-accessible' },
    el('p', { text: `${beforeLabel}: ${before}` }),
    el('p', { text: `${afterLabel}: ${after}` }));
  const slider = el('input', { class: 'cmp-range', type: 'range', min: '0', max: '100', step: '1', value: '50',
    'aria-label': `${beforeLabel}와 ${afterLabel}의 경계 위치` });
  const note = el('p', { class: 'cmp-clue', 'aria-live': 'polite', hidden: true });
  const reveal = el('button', { class: 'cmp-reveal', type: 'button', text: '차이 보기' });
  const proceed = el('button', { class: 'cmp-next', type: 'button', text: '계속 읽기', disabled: true });
  const card = el('section', { class: 'b-compare', 'aria-label': ctx.text(block.title || '두 기록 겹쳐 보기') },
    el('header', {},
      el('span', { class: 'cmp-label', text: 'RECORDS // COMPARE' }),
      el('h3', { text: ctx.text(block.title || '두 기록 겹쳐 보기') })),
    viewport,
    el('div', { class: 'cmp-controls' },
      el('span', { text: afterLabel }),
      slider,
      el('span', { text: beforeLabel })),
    accessibleCopies,
    note,
    el('div', { class: 'cmp-actions' }, reveal, ctx.instant ? null : proceed));

  let found = Boolean(ctx.instant && ctx.chosen !== undefined);
  let sawBefore = false;
  let sawAfter = false;
  const showClue = (fromButton = false) => {
    if (!found || !note.textContent) {
      found = true;
      note.hidden = false;
      note.textContent = ctx.text(block.clue);
      proceed.disabled = false;
      if (fromButton && !ctx.instant) proceed.focus({ preventScroll: true });
      else if (fromButton) slider.focus({ preventScroll: true });
      reveal.hidden = true;
    }
  };

  function update(value) {
    const position = Math.min(100, Math.max(0, Math.round(value)));
    viewport.style.setProperty('--split', `${position}%`);
    slider.value = String(position);
    slider.setAttribute('aria-valuetext', `${beforeLabel} ${position}%, ${afterLabel} ${100 - position}%`);
    if (position >= 84) sawBefore = true;
    if (position <= 16) sawAfter = true;
    if (sawBefore && sawAfter) showClue();
  }
  let dragging = null;
  const move = (event) => {
    const { left, width } = viewport.getBoundingClientRect();
    if (width > 0) update((event.clientX - left) / width * 100);
  };
  viewport.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || dragging !== null) return;
    dragging = event.pointerId;
    viewport.setPointerCapture?.(event.pointerId);
    move(event);
  });
  viewport.addEventListener('pointermove', (event) => { if (dragging === event.pointerId) move(event); });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    viewport.addEventListener(type, (event) => { if (dragging === event.pointerId) dragging = null; });
  }
  viewport.addEventListener('click', (event) => event.stopPropagation());
  slider.addEventListener('input', () => update(Number(slider.value)));
  reveal.addEventListener('click', () => showClue(true));
  proceed.addEventListener('click', () => {
    if (!found || proceed.disabled) return;
    proceed.disabled = true;
    proceed.hidden = true;
    ctx.onChoose(0);
  });
  update(50);
  if (found) showClue();
  ctx.append(card);
  // 진짜 종이처럼: 위 기록지를 경계에서 두루마리처럼 말아 올려 아래 기록지를 보여 줘요 (끌면 말린 자리가 따라와요)
  if (paper3dOk(ctx) && hold3d(card)) afterFonts(() => {
    const photos = [...viewport.querySelectorAll('img')].map((img) => img.decode?.().catch(() => {}));
    Promise.race([Promise.all(photos), new Promise((ok) => setTimeout(ok, 600))]).then(() => {
      if (!card.isConnected || !paper3dOk(ctx)) return release3d(card);
      const top = paintDom(prior, { scale: 1.5 }), bottom = paintDom(current, { scale: 1.5 });
      const split = () => (parseFloat(viewport.style.getPropertyValue('--split')) || 50) / 100;
      const gl = play3d(compareRoll({ el: viewport, top, bottom, split }), frameOf(viewport, { l: 6, r: 6, t: 24, b: 24 }, clipOf(ctx)),
        () => card.classList.remove('p3'));
      if (!gl) card.classList.remove('p3');
    });
  }, card);
  return 1;
}
