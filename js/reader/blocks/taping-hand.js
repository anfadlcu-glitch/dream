import { inkNode, inkSheet, inkView } from './court-hand-art.js';

// The open proof-sheet panel already includes a bandage. Only that frame
// needs the legacy bare-skin cover. The closed pose is a clean redraw.
const OPEN_BARE = [
  'M619 244 L677 240 Q687 256 695 277 Q701 293 709 310 L711 322 Q678 309 645 333 Q637 317 632 297 Q625 272 619 244 Z',
  'M619 244 Q626 274 632 297 Q637 319 645 333 M677 240 Q686 254 695 277 Q701 293 709 310 L711 322',
];
const FIST_ART = new URL('../../../assets/illustrations/court-fist-ink.png', import.meta.url).href;

// Four coordinates describe the top and bottom edges of each wrap. Curves
// follow the existing ink contours, instead of growing a generic white badge.
const OPEN = {
  index: [[621, 264], [684, 250], [706, 301], [639, 326]],
  middle: [[720, 244], [782, 233], [799, 289], [732, 307]],
  ring: [[811, 269], [864, 258], [882, 306], [823, 324]],
  pinky: [[879, 326], [935, 336], [937, 376], [882, 368]],
  wrist: [[695, 693], [933, 645], [951, 704], [751, 755]],
};
const CLOSED = {
  index: [[1201, 269], [1246, 270], [1274, 327], [1233, 337]],
  middle: [[1101, 363], [1144, 331], [1201, 415], [1176, 449]],
  ring: [[1075, 422], [1103, 394], [1176, 460], [1153, 506]],
  pinky: [[1057, 493], [1073, 464], [1147, 525], [1117, 557]],
  wrist: [[1201, 687], [1440, 607], [1476, 672], [1249, 757]],
};

function bandAt([[lx, ly], [rx, ry], [brx, bry], [blx, bly]], n) {
  const at = (a, b, t) => Math.round(a + (b - a) * t);
  const edge = (t) => [at(lx, blx, t), at(ly, bly, t), at(rx, brx, t), at(ry, bry, t)];
  const [a, b, c, d] = edge(n / 3);
  const [e, f, g, h] = edge((n + 1) / 3);
  const bow = Math.min(29, Math.abs(c - a) * .22);
  return `M${a} ${b} Q${(a + c) / 2} ${(b + d) / 2 - bow} ${c} ${d}
    Q${(c + g) / 2 + 1} ${(d + h) / 2} ${g} ${h}
    Q${(e + g) / 2} ${(f + h) / 2 - bow} ${e} ${f} Z`;
}

function pose(name, bounds, target) {
  const open = name === 'open';
  const wraps = (open ? OPEN : CLOSED)[target];
  const base = open ? inkSheet()
    : inkNode('image', { href: FIST_ART, x: 1032, y: 70, width: 493, height: 894 });
  return inkView(bounds, `th-svg th-pose th-${name}`, base,
    ...(open ? [
      inkNode('path', { d: OPEN_BARE[0], class: 'th-bare' }),
      inkNode('path', { d: OPEN_BARE[1], class: 'th-edge' }),
    ] : []),
    ...[0, 1, 2].map(n => inkNode('path', { d: bandAt(wraps, n), class: `th-wrap th-wrap-${n + 1}` })));
}

export function createTapingHand(target) {
  const key = Object.hasOwn(OPEN, target) ? target : 'wrist';
  const art = document.createElement('div');
  art.className = 'taping-hand';
  art.dataset.stage = '0';
  art.dataset.target = key;
  art.setAttribute('aria-hidden', 'true');
  art.append(pose('open', '517 70 493 894', key), pose('closed', '1032 70 493 894', key));
  return art;
}
