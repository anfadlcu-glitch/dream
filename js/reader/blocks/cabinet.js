import { el } from '../dom.js';
import { CABINET_DOORS, CABINET_HOLD_MS, cabinetCell, cabinetSlot } from '../../engine/cabinet.js';

const pos = (x, y) => ({ '--cab-x': `${x / 4.08}%`, '--cab-y': `${y / 4.42}%` });
const decor = (file, css, vars) => el('img', { src: `assets/cabinet/${file}.svg`, alt: '', draggable: 'false', class: css, vars });
const number = (n) => String(n).padStart(2, '0');

export function drawCabinet(block, ctx) {
  const { mode, clues } = block.cabinet;
  const targets = CABINET_DOORS.filter(n => clues[n]);
  const search = mode === 'dark' && !ctx.reduceMotion && !ctx.readAll &&
    !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const found = new Set();
  const results = el('ul', { class: 'cab-results', 'aria-label': '찾은 단서' });
  const status = el('p', { class: 'cab-status', role: 'status' });
  const room = el('div', { class: `cab-room cab-${mode}${search ? ' cab-search' : ''}`, role: 'group', 'aria-label': '보관함 9칸' },
    decor(mode === 'bright' ? 'light' : 'dark', 'cab-art'));
  const doors = new Map();
  const glints = new Map();
  const box = el('section', { class: 'b-cabinet', 'aria-label': '캐비닛' },
    block.text ? el('p', { class: 'cab-caption', text: ctx.text(block.text) }) : null, room);
  box.addEventListener('click', e => e.stopPropagation());
  const next = el('button', { type: 'button', class: 'btn primary cab-next', text: '계속 읽기', hidden: true });
  let timer = 0, hover = 0, pointer = null, finished = false;
  const disarm = () => {
    clearTimeout(timer);
    timer = 0;
    glints.get(hover)?.classList.remove('lit');
    hover = 0;
  };
  function beam(x, y) {
    room.style.setProperty('--cab-light-x', `${Math.max(0, Math.min(100, x / 4.08))}%`);
    room.style.setProperty('--cab-light-y', `${Math.max(0, Math.min(100, y / 4.42))}%`);
  }
  function reveal(n, silent = false) {
    if (!targets.includes(n) || found.has(n)) return;
    disarm(); found.add(n);
    glints.get(n)?.remove();
    const door = doors.get(n);
    door?.setAttribute('aria-pressed', 'true');
    const [x, y] = cabinetSlot(n);
    room.append(decor(n === 7 ? 'paper' : 'key', 'cab-open', pos(x - 11, y)));
    results.append(el('li', {},
      el('strong', { text: `${number(n)}번` }), el('p', { text: ctx.text(clues[n]) })));
    if (!silent) {
      status.textContent = `${number(n)}번에서 단서를 찾았어요. (${found.size}/${targets.length})`;
      ctx.vibrate?.(20);
      if (found.size === targets.length) {
        next.hidden = false;
        help.hidden = true;
        if ([door, help].includes(document.activeElement)) next.focus({ preventScroll: true });
      }
    }
  }
  function arm(n) {
    if (n === hover || finished) return;
    disarm();
    if (!targets.includes(n) || found.has(n)) return;
    hover = n;
    glints.get(n)?.classList.add('lit');
    timer = setTimeout(() => reveal(n), CABINET_HOLD_MS);
  }
  function aim(e) {
    const r = room.getBoundingClientRect();
    const x = (e.clientX - r.left) * 408 / r.width, y = (e.clientY - r.top) * 442 / r.height;
    beam(x, y); arm(cabinetCell(x, y));
  }
  const help = el('button', { type: 'button', class: 'btn ghost small cab-help', text: '다음 단서 찾기', hidden: true, onclick: () => {
    const n = targets.find(n => !found.has(n));
    if (n) { const [x,y] = cabinetSlot(n); beam(x+51,y+53); reveal(n); }
  } });
  for (let n = 1; n <= 9; n++) {
    const [x, y] = cabinetSlot(n);
    if (search && targets.includes(n)) {
      const glint = el('span', { class: 'cab-glint', 'aria-hidden': 'true', vars: pos(x+86,y+62) });
      glints.set(n, glint); room.append(glint);
    }
    if (ctx.chosen !== undefined) continue;
    const door = el('button', { class: 'cab-door', type: 'button', 'aria-label': `${number(n)}번 보관함`,
      'aria-pressed': 'false', vars: pos(x, y), onclick: e => {
        if (finished) return;
        if (!search || e.detail === 0) {
          if (targets.includes(n)) { beam(x + 51, y + 53); reveal(n); }
          else if (!search) {
            door.classList.toggle('empty');
            const opened = door.classList.contains('empty');
            door.setAttribute('aria-pressed', String(opened));
            status.textContent = opened ? `${number(n)}번 보관함은 비어 있어요.` : `${number(n)}번 보관함을 닫았어요.`;
          }
        }
      } });
    door.addEventListener('focus', () => { if (search && door.matches(':focus-visible')) beam(x+51,y+53); });
    doors.set(n, door); room.append(door);
  }
  if (ctx.chosen !== undefined) {
    for (const n of targets) reveal(n, true);
    box.append(results); ctx.append(box); return 1;
  }
  const helpTimer = search ? setTimeout(() => { if (found.size < targets.length) help.hidden = false; }, 5200) : 0;
  if (search) {
    room.addEventListener('pointerdown', e => {
      if (e.button !== 0 || pointer !== null) return;
      pointer = e.pointerId;
      if (e.pointerType !== 'mouse') { try { room.setPointerCapture(pointer); } catch {} }
      aim(e);
    });
    room.addEventListener('pointermove', e => { if (pointer === e.pointerId || (pointer === null && e.pointerType === 'mouse')) aim(e); });
    room.addEventListener('pointerup', e => { if (pointer === e.pointerId) pointer = null; });
    room.addEventListener('pointercancel', e => { if (pointer === e.pointerId) { pointer = null; disarm(); } });
    room.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && pointer === null) disarm(); });
  }
  status.textContent = search ? '빛을 옮겨 반짝이는 문에 잠깐 머물러 보세요.' : '문을 눌러 안을 살펴보세요.';
  next.hidden = targets.length > 0;
  next.addEventListener('click', e => {
    e.stopPropagation();
    if (finished || found.size < targets.length) return;
    finished = true;
    disarm(); clearTimeout(helpTimer);
    for (const door of doors.values()) door.disabled = true;
    next.remove(); help.remove();
    ctx.onChoose(0, {});
  });
  ctx.onDispose?.(() => { finished = true; disarm(); clearTimeout(helpTimer); });
  box.append(status, results, help, next);
  ctx.append(box);
  return 1;
}
