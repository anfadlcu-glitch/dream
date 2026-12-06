/** Clock, compass, and directional mirror puzzles. The reader owns the success branch. */
import { el } from '../dom.js';

const svgNS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs = {}, text = '') {
  const node = document.createElementNS(svgNS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  if (text) node.textContent = text;
  return node;
}
const wrap = (value, length) => ((value % length) + length) % length;
const pad = (number) => String(number).padStart(2, '0');
const button = (label, fn, props = {}) => el('button', {
  class: 'btn ghost small vp-control', type: 'button', text: label, onclick: fn, ...props,
});

export function timeFromTicks(hourTick, minuteTick) {
  return { hour: wrap(hourTick, 12) || 12, minute: wrap(minuteTick, 12) * 5 };
}
export function clockTick(x, y) {
  return wrap(Math.round(Math.atan2(x, -y) / (Math.PI / 6)), 12);
}

function clockHands(block, { body, finish, say }) {
  const goal = block.data;
  let hour = 0; let minute = 0;
  const face = svg('svg', { viewBox: '0 0 200 200', class: 'vp-face', 'aria-hidden': 'true' });
  face.append(svg('circle', { cx: 100, cy: 100, r: 94, class: 'vp-clock-ring' }));
  for (let i = 1; i <= 12; i++) {
    const theta = i * Math.PI / 6;
    const x = Math.sin(theta); const y = -Math.cos(theta);
    face.append(svg('line', {
      x1: 100 + 91 * x, y1: 100 + 91 * y, x2: 100 + 86 * x, y2: 100 + 86 * y, class: 'vp-clock-tick',
    }), svg('text', {
      x: 100 + 73 * x, y: 100 + 73 * y,
      'text-anchor': 'middle', 'dominant-baseline': 'central', class: 'vp-clock-index',
    }, String(i)));
  }
  const hourHand = svg('line', { x1: 100, x2: 100, y1: 104, y2: 54, class: 'vp-hour-hand' });
  const minuteHand = svg('line', { x1: 100, x2: 100, y1: 104, y2: 32, class: 'vp-minute-hand' });
  face.append(hourHand, minuteHand, svg('circle', { cx: 100, cy: 100, r: 4, class: 'vp-clock-center' }));
  const output = el('output', { class: 'vp-readout', 'aria-live': 'polite', 'aria-atomic': 'true' });
  const current = () => timeFromTicks(hour, minute);
  function paint() {
    const { hour: h, minute: m } = current();
    hourHand.setAttribute('transform', `rotate(${hour * 30} 100 100)`);
    minuteHand.setAttribute('transform', `rotate(${minute * 30} 100 100)`);
    output.textContent = `${pad(h)}:${pad(m)}`;
  }
  function adjust(hand, amount) {
    if (hand === 'hour') hour = wrap(hour + amount, 12);
    else minute = wrap(minute + amount, 12);
    paint();
  }

  // Inner reaches the short hand; outer reaches the long hand. Buttons provide
  // the same one-tick movements independently without requiring a gesture.
  let drag = null;
  const pointer = (event) => {
    const rect = face.getBoundingClientRect();
    return [event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2, rect.width];
  };
  function track(event) {
    const [x, y, width] = pointer(event);
    if (Math.hypot(x, y) < width * 0.06) return;
    if (drag.hand === 'hour') hour = clockTick(x, y);
    else minute = clockTick(x, y);
    paint();
  }
  face.addEventListener('pointerdown', (event) => {
    if (drag || event.button > 0) return;
    const [x, y, width] = pointer(event);
    const radius = Math.hypot(x, y) / width;
    if (radius < 0.06 || radius > 0.48) return;
    drag = { id: event.pointerId, hand: radius < 0.29 ? 'hour' : 'minute' };
    face.setPointerCapture?.(event.pointerId);
    track(event);
  });
  face.addEventListener('pointermove', (event) => { if (event.pointerId === drag?.id) track(event); });
  const release = (event) => { if (event.pointerId === drag?.id) drag = null; };
  face.addEventListener('pointerup', release);
  face.addEventListener('pointercancel', release);
  face.addEventListener('lostpointercapture', release);
  const controls = [
    ['hour', '시침', '1시간'], ['minute', '분침', '5분'],
  ].map(([hand, label, unit]) => el('div', { class: 'vp-clock-controls', role: 'group', 'aria-label': label },
    button('−', () => adjust(hand, -1), { 'aria-label': `${label} ${unit} 뒤로` }),
    el('span', { text: label }), button('+', () => adjust(hand, 1), { 'aria-label': `${label} ${unit} 앞으로` })));
  body.append(face, el('p', { class: 'vp-instruction', text: '안쪽은 시침, 바깥쪽은 분침이에요. 단추로도 옮길 수 있어요.' }),
    output, ...controls,
    button('시각 확인', () => {
      const time = current();
      if (time.hour === goal.hour && time.minute === goal.minute) finish();
      else say('아직 맞지 않아요. 두 바늘의 위치를 다시 확인해 보세요.');
    }),
  );
  paint();
}

const directions = {
  U: ['↑', '북쪽'], R: ['→', '동쪽'], D: ['↓', '남쪽'], L: ['←', '서쪽'],
};
export function compassMatch(picked, solution) {
  return picked.length === solution.length && solution.every((direction, i) => picked[i] === direction);
}
function compass(block, { body, finish, say }) {
  const goal = block.data.sequence;
  let picked = [];
  const output = el('output', { class: 'vp-readout vp-compass-readout', 'aria-live': 'polite', 'aria-atomic': 'true' });
  function paint() {
    output.textContent = Array.from({ length: goal.length }, (_, i) => directions[picked[i]]?.[0] ?? '·').join(' ');
    output.setAttribute('aria-label', picked.length ? picked.map((key) => directions[key][1]).join(', ') : '아직 누른 방향 없음');
  }
  function choose(direction) {
    if (picked.length >= goal.length) return;
    picked.push(direction);
    paint();
    if (compassMatch(picked, goal)) finish();
    else if (picked.length === goal.length) say('순서가 맞지 않아요. 한 칸씩 지우거나 처음부터 눌러 보세요.');
  }
  function undo() { picked.pop(); paint(); say(''); }
  function reset() { picked = []; paint(); say(''); }
  const group = el('div', { class: 'vp-compass-pad', role: 'group', 'aria-label': '방향 자물쇠' },
    Object.entries(directions).map(([key, [symbol, label]]) => button(`${symbol} ${label.slice(0, 1)}`, () => choose(key), {
      class: `btn ghost small vp-control vp-dir-${key.toLowerCase()}`, 'aria-label': label,
    })),
  );
  group.addEventListener('keydown', (event) => {
    const direction = { ArrowUp: 'U', ArrowRight: 'R', ArrowDown: 'D', ArrowLeft: 'L' }[event.key];
    if (direction) { event.preventDefault(); choose(direction); }
    else if (event.key === 'Backspace') { event.preventDefault(); undo(); }
  });
  body.append(output, group, el('div', { class: 'vp-precision-row' }, button('한 칸 지우기', undo), button('처음부터', reset)));
  paint();
}

const mirrorFaces = {
  0: [-1, -1], 1: [1, -1], 2: [1, 1], 3: [-1, 1],
};
const mirrorName = ['북서', '북동', '남동', '남서'];
const points = { source: [19, 100], first: [81, 100], second: [81, 38], sensor: [167, 38] };
const parallel = ([x, y], [a, b]) => x === a && y === b;
function reflect(incoming, index) {
  const normal = mirrorFaces[index];
  const dot = incoming[0] * normal[0] + incoming[1] * normal[1];
  if (dot >= 0) return null; // reflective face must be facing the incoming beam
  return [incoming[0] - dot * normal[0], incoming[1] - dot * normal[1]];
}

export function mirrorTrace(settings, target) {
  const faces = [wrap(settings[0] - target[0], 4), wrap(settings[1] - target[1] + 2, 4)];
  const lines = [[points.source, points.first]];
  const strike = (start, dir) => {
    if (!dir) return;
    const [x, y] = start; const [dx, dy] = dir;
    lines.push([start, [dx > 0 ? 176 : dx < 0 ? 9 : x, dy > 0 ? 124 : dy < 0 ? 12 : y]]);
  };
  const first = reflect([1, 0], faces[0]);
  if (!first || !parallel(first, [0, -1])) {
    strike(points.first, first);
    return { faces, lines, solved: false, stage: 1 };
  }
  lines.push([points.first, points.second]);
  const second = reflect(first, faces[1]);
  if (!second || !parallel(second, [1, 0])) {
    strike(points.second, second);
    return { faces, lines, solved: false, stage: 2 };
  }
  lines.push([points.second, points.sensor]);
  return { faces, lines, solved: true, stage: 3 };
}

function mirrors(block, { body, finish, say }) {
  const target = block.data.angles;
  const settings = target.every((angle) => angle === 0) ? [1, 1] : [0, 0];
  const board = svg('svg', { viewBox: '0 0 184 138', class: 'vp-mirror-board', 'aria-hidden': 'true' });
  const rays = svg('g');
  const fixtures = svg('g');
  const sensor = svg('circle', { cx: points.sensor[0], cy: points.sensor[1], r: 6, class: 'vp-sensor' });
  const info = el('output', { class: 'vp-mirror-info', 'aria-live': 'polite', 'aria-atomic': 'true' });
  const labels = [0, 1].map((i) => el('output', { class: 'vp-mirror-angle', 'aria-label': `거울 ${i + 1} 방향` }));
  board.append(svg('rect', { x: 1, y: 1, width: 182, height: 136, rx: 10, class: 'vp-mirror-wall' }),
    rays, fixtures, svg('circle', { cx: points.source[0], cy: points.source[1], r: 5, class: 'vp-emitter' }), sensor,
    svg('text', { x: 19, y: 117, 'text-anchor': 'middle', class: 'vp-mirror-index' }, '광원'),
    svg('text', { x: 164, y: 23, 'text-anchor': 'middle', class: 'vp-mirror-index' }, '센서'));
  function paint() {
    const { faces, lines, solved, stage } = mirrorTrace(settings, target);
    rays.replaceChildren(...lines.map(([[x1, y1], [x2, y2]]) =>
      svg('line', { x1, y1, x2, y2, class: 'vp-ray' })));
    fixtures.replaceChildren(...[points.first, points.second].map(([x, y], i) => {
      const [dx, dy] = mirrorFaces[faces[i]];
      labels[i].textContent = mirrorName[faces[i]];
      const mirror = svg('g');
      mirror.append(
        svg('line', { x1: x - dy * 9, y1: y + dx * 9, x2: x + dy * 9, y2: y - dx * 9, class: 'vp-mirror' }),
        svg('line', { x1: x + dx * 4 - dy * 7, y1: y + dy * 4 + dx * 7, x2: x + dx * 4 + dy * 7, y2: y + dy * 4 - dx * 7, class: 'vp-mirror-front' }),
        svg('text', { x: x + 12, y: y - 11, class: 'vp-mirror-index' }, String(i + 1)),
      );
      return mirror;
    }));
    sensor.classList.toggle('is-lit', solved);
    info.textContent = stage === 3 ? '빛이 센서에 도착했어요.' : `빛이 거울 ${stage}에서 막혔어요.`;
  }
  const controls = labels.map((label, i) =>
    el('div', { class: 'vp-precision-row' },
      button(`거울 ${i + 1} 돌리기`, () => { settings[i] = wrap(settings[i] + 1, 4); paint(); say(''); }), label));
  body.append(board, info, ...controls, button('센서 확인', () => {
    if (mirrorTrace(settings, target).solved) finish();
    else say('빛이 아직 센서에 닿지 않았어요.');
  }));
  paint();
}

export const precision = { clockHands, compass, mirrors };
