import { el } from '../dom.js';

const SVG = 'http://www.w3.org/2000/svg';
function svg(tag, props = {}, ...children) {
  const node = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(props)) node.setAttribute(key, String(value));
  node.append(...children);
  return node;
}

const control = (text, onclick, className = 'vv-btn') => el('button', { type: 'button', class: className, text, onclick });
const clampShift = (n) => Math.max(-2, Math.min(2, n));
const paintFilm = ({x, y, r}) => `translate(${x * 16} ${y * 16}) rotate(${r * 90} 120 100)`;
const filmMatch = (a, b) => a.x === b.x && a.y === b.y && a.r === b.r;

function registration(mark, x, y) {
  if (mark === 'cross') return svg('path', { d: `M${x-8} ${y}h16m-8 -8v16`, class: 'vv-register' });
  if (mark === 'diamond') return svg('path', { d: `M${x} ${y-7}l7 7 -7 7 -7 -7z`, class: 'vv-register' });
  return svg('circle', { cx: x, cy: y, r: 6, class: 'vv-register' });
}

function filmPlane(front) {
  return svg('g', { class: front ? 'vv-film-front' : 'vv-film-back' },
    svg('rect', { x: 57, y: 44, width: 126, height: 112, rx: 8, class: 'vv-film-page' }),
    svg('path', { d: front ? 'M76 94h28l12-13h48M89 128h44l31-22' : 'M77 81h24l15 13h48M96 113l20 15h48', class: 'vv-film-ink' }),
    registration('cross', 75, 62), registration('ring', 164, 62), registration('diamond', 165, 137),
  );
}

function films(block, { body, ctx, finish, say }) {
  const data = block.data ?? {};
  const goal = { x: data.shiftX ?? 0, y: data.shiftY ?? 0, r: data.rotation ?? 0 };
  const initial = { x: 0, y: 0, r: filmMatch(goal, { x: 0, y: 0, r: 0 }) ? 1 : 0 };
  let state = { ...initial };
  let drag, done = false;
  const bottom = filmPlane(false), top = filmPlane(true);
  bottom.setAttribute('transform', paintFilm(goal));
  const image = svg('svg', { viewBox: '0 0 240 200', class: 'vv-film-stage', role: 'img',
    'aria-label': '고정 필름과 움직이는 필름의 십자, 원, 마름모 등록점', tabindex: '0' }, bottom, top);
  const clue = el('div', { class: 'vv-reveal', hidden: true },
    el('p', { text: ctx.text(data.reveal ?? '') }), control('단서 챙기기', () => {
      if (!done && filmMatch(state, goal)) {
        done = true;
        for (const b of controls.querySelectorAll('button')) b.disabled = true;
        clue.querySelector('button').disabled = true;
        finish();
      }
    }));
  const readout = el('output', { class: 'vv-readout', 'aria-label': '필름 위치' });
  const moved = (dx, dy) => {
    if (done) return;
    state.x = clampShift(state.x + dx);
    state.y = clampShift(state.y + dy);
    render();
  };
  const turn = () => {
    if (done) return;
    state.r = (state.r + 1) % 4;
    render();
  };
  const controls = el('div', { class: 'vv-controls', role: 'group', 'aria-label': '필름 조작' },
    control('← 왼쪽', () => moved(-1, 0)), control('↑ 위', () => moved(0, -1)),
    control('↓ 아래', () => moved(0, 1)), control('→ 오른쪽', () => moved(1, 0)),
    control('90° 돌리기', turn), control('처음 위치', () => { if (!done) { state = { ...initial }; render(); } }));
  let alignedBefore = false;
  function render() {
    const aligned = filmMatch(state, goal);
    top.setAttribute('transform', paintFilm(state));
    image.classList.toggle('is-aligned', aligned);
    clue.hidden = !aligned;
    readout.textContent = `가로 ${state.x} · 세로 ${state.y} · ${state.r * 90}°`;
    if (aligned && !alignedBefore) say('세 표식이 모두 겹쳤어요. 새로 보이는 단서를 확인하세요.');
    else if (!aligned && alignedBefore) say('필름의 표식이 다시 어긋났어요.');
    alignedBefore = aligned;
  }
  image.addEventListener('pointerdown', (e) => {
    if (done || drag || e.button !== 0) return;
    const rect = image.getBoundingClientRect();
    if (!rect.width) return;
    drag = { id: e.pointerId, px: e.clientX, py: e.clientY, x: state.x, y: state.y, step: rect.width * 16 / 240 };
    image.setPointerCapture?.(e.pointerId);
  });
  image.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id || done) return;
    state.x = clampShift(drag.x + Math.round((e.clientX - drag.px) / drag.step));
    state.y = clampShift(drag.y + Math.round((e.clientY - drag.py) / drag.step));
    render();
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) image.addEventListener(ev, (e) => { if (e.pointerId === drag?.id) drag = null; });
  image.addEventListener('keydown', (e) => {
    const shifts = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (Object.hasOwn(shifts, e.key)) { e.preventDefault(); moved(shifts[e.key][0], shifts[e.key][1]); }
    else if (e.key.toLowerCase() === 'r') { e.preventDefault(); turn(); }
  });
  body.append(el('p', { class: 'vv-instruction', text: '파란 필름을 끌거나 화살표를 눌러 움직이고, 세 모양이 각각 같은 모양에 겹치도록 돌리세요.' }),
    image, readout, controls, clue);
  render();
}

const WIRE_MARKS = ['○', '△', '□', '◇', '＋', '×'];

function wires(block, { body, ctx, finish, say }) {
  const pairs = block.data?.pairs ?? [];
  if (!pairs.length) return;
  const order = [...pairs.keys()].reverse(); // destination positions do not encode the input order
  const lines = svg('svg', { viewBox: `0 0 100 ${pairs.length * 52}`, preserveAspectRatio: 'none', class: 'vv-wirelines', 'aria-hidden': 'true' });
  const junction = el('div', { class: 'vv-wiring' });
  const left = el('div', { class: 'vv-terminals', role: 'group', 'aria-label': '왼쪽 단자' });
  const right = el('div', { class: 'vv-terminals', role: 'group', 'aria-label': '오른쪽 단자' });
  const undo = el('div', { class: 'vv-undo', role: 'group', 'aria-label': '연결 해제' });
  const mapping = new Map();
  let active = null, drag = null, ignoreSource = null, done = false;
  const fromText = (i) => ctx.text(pairs[i].from);
  const toText = (i) => ctx.text(pairs[i].to);

  const from = pairs.map((_, i) => {
    const b = control(`${WIRE_MARKS[i]} ${fromText(i)}`, () => {
      if (done || ignoreSource === i) return;
      if (active === i) { active = null; say('출발 단자 선택을 취소했어요.'); }
      else { active = i; say(`${fromText(i)}에서 연결할 오른쪽 단자를 고르세요.`); }
      render();
    }, 'vv-terminal vv-from');
    b.setAttribute('aria-label', `왼쪽 ${fromText(i)}`);
    b.addEventListener('pointerdown', (e) => {
      if (done || e.button !== 0 || drag) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, source: i, moved: false };
      b.setPointerCapture?.(e.pointerId);
    });
    b.addEventListener('pointermove', (e) => {
      if (!drag || drag.id !== e.pointerId || done) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10) return;
      drag.moved = true;
      const box = lines.getBoundingClientRect();
      if (!box.width || !box.height) return;
      drag.targetX = Math.max(0, Math.min(100, (e.clientX - box.left) / box.width * 100));
      drag.targetY = Math.max(0, Math.min(pairs.length * 52, (e.clientY - box.top) / box.height * pairs.length * 52));
      renderLines();
    });
    b.addEventListener('pointerup', (e) => {
      if (!drag || drag.id !== e.pointerId || done) return;
      const d = drag;
      drag = null;
      if (!d.moved) return;
      ignoreSource = i;
      window.setTimeout(() => { if (ignoreSource === i) ignoreSource = null; }, 0);
      const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('.vv-to');
      const dest = to.findIndex((n) => n === target);
      if (dest < 0) { renderLines(); say('오른쪽 단자 위에 놓아야 전선이 연결돼요.'); return; }
      join(i, dest);
    });
    const cancel = (e) => {
      if (drag?.id === e.pointerId) { drag = null; renderLines(); }
    };
    b.addEventListener('pointercancel', cancel);
    b.addEventListener('lostpointercapture', cancel);
    return b;
  });
  const to = order.map((dest, j) => {
    const b = control(`${j + 1} · ${toText(dest)}`, () => {
      if (done) return;
      if (active === null) { say('먼저 왼쪽에서 출발 단자를 고르세요.'); return; }
      join(active, j);
    }, 'vv-terminal vv-to');
    b.setAttribute('aria-label', `오른쪽 ${toText(dest)}`);
    return b;
  });
  const verify = control('배선 확인', () => {
    if (done || mapping.size < pairs.length) return;
    const mistakes = pairs.length - [...mapping].filter(([src, dest]) => src === order[dest]).length;
    if (mistakes) { say(`맞지 않는 연결이 ${mistakes}개 있어요. 잘못 연결한 선만 빼고 다시 이으세요.`); return; }
    done = true;
    say('모든 단자에 신호가 들어왔어요.');
    render();
    finish();
  });
  function join(src, dest) {
    const occupied = [...mapping].find(([a, b]) => b === dest && a !== src);
    if (occupied) {
      active = src;
      render();
      say('오른쪽 단자에 선이 이미 꽂혀 있어요. 그 선만 먼저 빼세요.');
      return;
    }
    mapping.set(src, dest);
    active = null;
    render();
    say(`${fromText(src)}에서 ${toText(order[dest])}(으)로 연결했어요.`);
  }
  function wirePath(x, y, u, v) { return `M${x} ${y} C${x + 32} ${y},${u - 32} ${v},${u} ${v}`; }
  function renderLines() {
    lines.replaceChildren(...[...mapping].map(([src, dest]) => svg('path', {
      d: wirePath(0, src * 52 + 26, 100, dest * 52 + 26), class: `vv-link vv-link-${src}`, 'vector-effect': 'non-scaling-stroke',
    })));
    if (drag?.moved && drag.targetY !== undefined) lines.append(svg('path', {
      d: wirePath(0, drag.source * 52 + 26, drag.targetX, drag.targetY), class: 'vv-link vv-link-pending', 'vector-effect': 'non-scaling-stroke',
    }));
  }
  function render() {
    renderLines();
    from.forEach((n, i) => {
      n.setAttribute('aria-pressed', String(i === active));
      n.classList.toggle('is-wired', mapping.has(i));
      n.disabled = done;
    });
    to.forEach((n, i) => {
      n.classList.toggle('is-wired', [...mapping.values()].includes(i));
      n.disabled = done;
    });
    undo.replaceChildren(...[...mapping].map(([src]) => {
      const b = control(`${WIRE_MARKS[src]} ${fromText(src)} 선 빼기`, () => {
        if (done) return;
        mapping.delete(src);
        render();
        say(`${fromText(src)} 선을 뺐어요.`);
        from[src].focus();
      });
      b.disabled = done;
      return b;
    }));
    verify.disabled = done || mapping.size < pairs.length;
  }
  left.append(...from); right.append(...to);
  junction.append(left, lines, right);
  body.append(el('p', { class: 'vv-instruction', text: '왼쪽 단자에서 오른쪽으로 끌거나, 양쪽 단자를 차례로 누르세요. 연결한 선은 하나씩 뺄 수 있어요.' }),
    junction, undo, verify);
  render();
}

const SPOTS = [
  ['frame','벽 액자'],
  ['lamp','스탠드'],
  ['drawer','책상 서랍'],
  ['tile','책상 아래 바닥 타일'],
];

function cameraArt(after, answer) {
  const changed = (key) => after && key === answer;
  const image = svg('svg', { viewBox: '0 0 320 190', class: 'vv-camera-art', 'aria-hidden': 'true' },
    svg('path', { d: 'M0 0h320v128H0z', class: 'vv-wall' }),
    svg('path', { d: 'M0 128h320v62H0z', class: 'vv-floor' }),
    svg('path', { d: 'M0 128h320M0 148h320M0 170h320M63 128l-14 62m113-62v62m78-62 14 62', class: 'vv-room-lines' }),
    svg('g', { transform: changed('frame') ? 'rotate(-18 54 57)' : 'rotate(0 54 57)' },
      svg('rect', { x: 32, y: 38, width: 44, height: 39, rx: 2, class: 'vv-room-object' }),
      svg('path', { d: 'M38 70l11-15 9 8 6-8 7 15z', class: 'vv-room-lines' })),
    svg('path', { d: 'M147 95h140v12H147zm8 12h13v44h-13zm109 0h13v44h-13z', class: 'vv-room-object' }),
    svg('path', { d: 'M240 63v31m-14 0h27', class: 'vv-room-lines' }),
    svg('path', { d: 'M225 52h28l8 13h-44z', class: changed('lamp') ? 'vv-room-changed' : 'vv-room-object' }),
    svg('path', { d: changed('drawer') ? 'M199 113h71l-8 16h-69zM222 120h13' : 'M192 107h70v18h-70zM217 116h13', class: 'vv-room-object' }),
    svg('path', { d: changed('tile') ? 'M66 155l14-22 53 3-14 21zM66 155l6 8h49l-2-6' : 'M66 149h61l-8 18H58z', class: changed('tile') ? 'vv-room-changed' : 'vv-room-object' }));
  return image;
}

function spot(block, { body, ctx, finish, say }) {
  const answer = block.data?.answer ?? 'tile';
  const host = el('div', { class: 'vv-camera' });
  const before = cameraArt(false, answer), after = cameraArt(true, answer);
  const art = el('div', { class: 'vv-camera-image' });
  let viewAfter = false, sawAfter = false, done = false;
  const caption = el('p', { class: 'vv-readout' });
  const hits = SPOTS.map(([id, label]) => {
    const b = control(label, () => pick(id), `vv-btn vv-hit vv-hit-${id}`);
    b.setAttribute('aria-label', `화면에서 ${label} 선택`);
    return b;
  });
  const options = el('div', { class: 'vv-controls vv-spot-choices', role: 'group', 'aria-label': '달라진 곳 선택' },
    SPOTS.map(([id, label]) => control(label, () => pick(id))));
  const pre = control('이전 화면', () => show(false));
  const post = control('이후 화면', () => show(true));
  const reveal = el('div', { class: 'vv-reveal', hidden: true }, control('발견한 곳 살피기', () => {
    if (!done || reveal.querySelector('button').disabled) return;
    reveal.querySelector('button').disabled = true;
    finish();
  }));
  function pick(id) {
    if (done) return;
    if (!sawAfter) { say('먼저 이후 화면도 열어 CCTV 기록을 비교하세요.'); return; }
    if (id !== answer) { say('그곳은 두 화면에서 같아요. 이전과 이후를 다시 비교해 보세요.'); return; }
    done = true;
    show(true);
    host.classList.add('found', `vv-found-${id}`);
    reveal.hidden = false;
    for (const b of [...hits, ...options.querySelectorAll('button')]) b.disabled = true;
    say(`달라진 곳은 ${SPOTS.find(([key]) => id === key)[1]}이에요. 발견한 곳을 살펴보세요.`);
  }
  function show(next) {
    viewAfter = next;
    sawAfter ||= next;
    art.replaceChildren(viewAfter ? after : before);
    caption.textContent = viewAfter ? 'CAM 02 · 이후 기록' : 'CAM 02 · 이전 기록';
    pre.setAttribute('aria-pressed', String(!viewAfter));
    post.setAttribute('aria-pressed', String(viewAfter));
  }
  host.append(art, ...hits);
  body.append(el('p', { class: 'vv-instruction', text: 'CCTV의 이전과 이후를 번갈아 보고 실제로 달라진 곳을 누르세요.' }),
    el('div', { class: 'vv-controls', role: 'group', 'aria-label': 'CCTV 화면 전환' }, pre, post), caption, host, options, reveal);
  show(false);
}

export const visual = { films, wires, spot };
