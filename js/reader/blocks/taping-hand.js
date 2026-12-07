import { inkNode, inkSheet, inkView } from './court-hand-art.js';

// The proof sheet has tape on its index finger. These small ink patches
// restore bare skin for stage zero and for authors who choose another target.
const INDEX_BARE = {
  open: ['M619 244 L677 240 Q687 256 695 277 Q701 293 709 310 L711 322 Q678 309 645 333 Q637 317 632 297 Q625 272 619 244 Z',
    'M619 244 Q626 274 632 297 Q637 319 645 333 M677 240 Q686 254 695 277 Q701 293 709 310 L711 322'],
  closed: ['M1192 273 Q1208 260 1249 256 L1259 255 Q1281 273 1289 301 L1293 338 L1243 343 Q1228 309 1192 273 Z',
    'M1192 273 Q1208 260 1249 256 L1259 255 M1243 343 Q1265 337 1293 338'],
};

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
  index: [[1191, 273], [1258, 258], [1290, 334], [1242, 346]],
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
  const [skin, edge] = INDEX_BARE[name];
  const useOriginal = name === 'closed' && target === 'index';
  const wraps = (name === 'open' ? OPEN : CLOSED)[target];
  return inkView(bounds, `th-svg th-pose th-${name}`, inkSheet(),
    ...(useOriginal ? [] : [
      inkNode('path', { d: skin, class: 'th-bare' }),
      inkNode('path', { d: edge, class: 'th-edge' }),
      ...[0, 1, 2].map(n => inkNode('path', {
        d: bandAt(wraps, n), class: `th-wrap th-wrap-${n + 1}`,
      })),
    ]));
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
