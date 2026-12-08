import { inkNode, inkSheet, inkView } from './court-hand-art.js';

// The open proof-sheet panel already includes a bandage. Only that frame
// needs the legacy bare-skin cover. The closed pose is a clean redraw.
const OPEN_BARE = [
  'M619 244 L677 240 Q687 256 695 277 Q701 293 709 310 L711 322 Q678 309 645 333 Q637 317 632 297 Q625 272 619 244 Z',
  'M619 244 Q626 274 632 297 Q637 319 645 333 M677 240 Q686 254 695 277 Q701 293 709 310 L711 322',
];
const FIST_ART = new URL('../../../assets/illustrations/court-fist-ink.png', import.meta.url).href;

// Each quad follows the visible finger pad, not the other side of the hand
// or the thumb in front of a curled finger. Curvature is pose-specific.
const OPEN = {
  index: { quad: [[625, 263], [680, 248], [701, 297], [641, 316]], bow: 9 },
  middle: { quad: [[724, 246], [782, 236], [797, 284], [738, 296]], bow: 8 },
  ring: { quad: [[806, 268], [864, 257], [879, 301], [819, 313]], bow: 7 },
  pinky: { quad: [[873, 322], [916, 309], [931, 350], [885, 364]], bow: 6 },
  wrist: { quad: [[694, 688], [929, 650], [953, 701], [743, 751]], bow: 14 },
};
const CLOSED = {
  index: { quad: [[1189, 284], [1234, 272], [1258, 323], [1214, 337]], bow: 6 },
  middle: { quad: [[1093, 367], [1129, 337], [1177, 391], [1153, 430]], bow: 6 },
  ring: { quad: [[1072, 424], [1097, 395], [1148, 441], [1122, 479]], bow: 5 },
  pinky: { quad: [[1061, 488], [1081, 457], [1124, 499], [1101, 535]], bow: 5 },
  wrist: { quad: [[1202, 677], [1434, 612], [1471, 663], [1243, 733]], bow: 12 },
};
let maskSequence = 0;

function bandAt({ quad: [[lx, ly], [rx, ry], [brx, bry], [blx, bly]], bow }, n) {
  const at = (a, b, t) => a + (b - a) * t;
  const edge = (t) => [at(lx, blx, t), at(ly, bly, t), at(rx, brx, t), at(ry, bry, t)];
  const [a, b, c, d] = edge(n / 3);
  const [e, f, g, h] = edge((n + 1) / 3);
  // Bend across the finger, perpendicular to the seam, even on a tilted fist.
  const length = Math.hypot(c - a, d - b) || 1;
  const dx = (d - b) / length * bow;
  const dy = -(c - a) / length * bow;
  return `M${a} ${b} Q${(a + c) / 2 + dx} ${(b + d) / 2 + dy} ${c} ${d}
    L${g} ${h} Q${(e + g) / 2 + dx} ${(f + h) / 2 + dy} ${e} ${f} Z`;
}

function pose(name, bounds, target) {
  const open = name === 'open';
  const wraps = (open ? OPEN : CLOSED)[target];
  const base = open ? inkSheet()
    : inkNode('image', { href: FIST_ART, x: 1032, y: 70, width: 493, height: 894 });
  const [x, y, width, height] = bounds.split(' ');
  const mask = `court-tape-skin-${++maskSequence}`;
  const clip = inkNode('mask', { id: mask, x, y, width, height, maskUnits: 'userSpaceOnUse', 'mask-type': 'alpha' },
    base.cloneNode(true));
  return inkView(bounds, `th-svg th-pose th-${name}`, base,
    inkNode('defs', {}, clip),
    inkNode('g', { mask: `url(#${mask})` },
      ...(open ? [
        inkNode('path', { d: OPEN_BARE[0], class: 'th-bare' }),
        inkNode('path', { d: OPEN_BARE[1], class: 'th-edge' }),
      ] : []),
      ...[0, 1, 2].map(n => inkNode('path', { d: bandAt(wraps, n), class: `th-wrap th-wrap-${n + 1}` }))));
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
