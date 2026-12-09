// @ts-check
/**
 * 추리게임 그림: 직접 그린 그림 파일이 있으면 그걸, 없으면 기본 손그림(SVG)을 그려요.
 *
 * 그림 슬롯 (assets/mystery/<사건번호>/ 폴더에 이 이름으로 넣으면 끝):
 *   <용의자id>.png          초상화           예: shin.png
 *   <용의자id>-nervous.png  당황한 초상화 (없으면 기본 초상화 + 땀방울)
 *   floor-1.png, floor-2.png  층 도면 (가로:세로 = 420:355, 예: 1260×1065). 위조 스티커는 그 위에 게임이 덧그려요
 * .png .jpg .jpeg .webp 아무거나 돼요.
 */
const SVG = 'http://www.w3.org/2000/svg';
const EXTS = ['png', 'jpg', 'jpeg', 'webp'];

/** SVG 요소 만들기 */
export function s(tag, attrs = {}, ...children) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null && v !== false) node.setAttribute(k, String(v));
  for (const c of children.flat()) if (c) node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return node;
}

/** 그림 파일 찾기: 있으면 주소, 없으면 null (확장자를 차례로 시도) */
export function findImage(folder, name) {
  return EXTS.reduce((found, ext) => found.then((hit) => hit ?? new Promise((resolve) => {
    const url = `${folder}/${name}.${ext}`;
    const probe = new Image();
    probe.onload = () => resolve(url);
    probe.onerror = () => resolve(null);
    probe.src = url;
  })), Promise.resolve(/** @type {string|null} */ (null)));
}

/** 사건에 쓰이는 그림 슬롯을 한꺼번에 찾아 둠 */
export async function loadCaseImages(caseData) {
  const folder = `assets/mystery/${caseData.id}`;
  const names = [...caseData.suspects.flatMap((p) => [p.id, `${p.id}-nervous`]), ...caseData.floors.map((f) => `floor-${f.id}`)];
  const urls = await Promise.all(names.map((name) => findImage(folder, name)));
  return Object.fromEntries(names.map((name, i) => [name, urls[i]]).filter(([, url]) => url));
}

/** 기본 초상화 (그림 파일이 없을 때) */
export function portraitSvg(look, nervous) {
  const ink = '#1f2421';
  const hair = look.hair === 'long'
    ? s('path', { d: 'M20 35 Q20 14 40 14 Q60 14 60 35 L62 64 L54 64 L54 34 Q40 24 26 34 L26 64 L18 64 Z', fill: look.color, opacity: 0.85 })
    : look.hair === 'bun'
      ? s('g', {}, s('circle', { cx: 40, cy: 12, r: 7, fill: look.color }), s('path', { d: 'M21 35 Q22 15 40 15 Q58 15 59 35 Q45 24 21 35 Z', fill: look.color }))
      : s('path', { d: 'M21 34 Q22 14 40 14 Q58 14 59 34 Q42 23 21 34 Z', fill: look.color });
  return s('svg', { viewBox: '0 0 80 80', class: 'mx-portrait-art', 'aria-hidden': 'true' },
    s('circle', { cx: 40, cy: 43, r: 19, fill: '#fdfbf7', stroke: ink, 'stroke-width': 2 }),
    hair,
    s('path', { d: nervous ? 'M26 36 L36 33 M44 33 L54 36' : 'M26 35 L36 35 M44 35 L54 35', stroke: ink, 'stroke-width': 2, fill: 'none' }),
    s('circle', { cx: 31, cy: 42, r: 2, fill: ink }), s('circle', { cx: 49, cy: 42, r: 2, fill: ink }),
    look.glasses ? s('g', { fill: 'none', stroke: ink, 'stroke-width': 1.5 },
      s('rect', { x: 24, y: 38, width: 13, height: 9, rx: 2 }), s('rect', { x: 43, y: 38, width: 13, height: 9, rx: 2 }), s('line', { x1: 37, y1: 42, x2: 43, y2: 42 })) : null,
    nervous ? s('path', { d: 'M33 54 Q40 49 47 54', stroke: ink, 'stroke-width': 2, fill: 'none' }) : s('line', { x1: 34, y1: 53, x2: 46, y2: 53, stroke: ink, 'stroke-width': 2 }),
    nervous ? s('path', { d: 'M58 30 Q62 36 58 40 Q54 36 58 30 Z', fill: '#38bdf8', stroke: '#0284c7', 'stroke-width': 1 }) : null);
}

const P = { wall: '#2c2724', inner: '#3d3632', floor: '#c4bcb0', outer: '#b8b0a4', room: '#c7bfb3', water: '#b9c6c9', stair: '#b4aca0', step: '#9e968b', furn: '#a8a095', tag: '#2c2724', tagText: '#f5efe6', blue: '#1e3a8a', pipe: '#1d4ed8', red: '#991b1b', secret: '#d4b8b8', secretFurn: '#b99393', secretLine: '#7f1d1d' };

/** 기본 손그림 도면 한 층 (방 누르는 자리는 따로 hotspots가 그려요) */
export function floorArt(floor) {
  const [sx, sy, sw, sh] = floor.stairs.box;
  const [tx, ty, tw, th] = floor.stairs.steps;
  return s('g', { class: 'mx-floor-art', filter: 'url(#mx-sketch)' },
    s('path', { d: floor.outline, fill: P.outer, stroke: P.wall, 'stroke-width': 3.5 }),
    s('path', { d: 'M 34 44 L 384 44 L 384 312 L 34 312 Z', fill: P.floor, stroke: P.inner, 'stroke-width': 1.5 }),
    s('rect', { x: sx, y: sy, width: sw, height: sh, fill: P.stair, stroke: P.inner, 'stroke-width': 1.5 }),
    s('g', { stroke: P.inner, 'stroke-width': 1.1, fill: P.step },
      s('rect', { x: tx, y: ty, width: tw, height: th }),
      ...[7, 14, 21, 28, 35].map((d) => s('line', { x1: tx, y1: ty + d, x2: tx + tw, y2: ty + d }))),
    s('text', { x: sx + sw / 2, y: ty - 9, 'font-size': 11, 'text-anchor': 'middle', fill: P.inner, 'font-weight': 'bold' }, floor.stairs.label),
    ...floor.rooms.map(roomArt),
    s('g', { stroke: P.room, 'stroke-width': 4 }, ...floor.doors.map(([x1, y1, x2, y2]) => s('line', { x1, y1, x2, y2 }))));
}

/** 방 하나 그리기 (손그림) */
function roomArt(room) {
  const [x, y, w, h] = room.rect;
  const [cx, cy] = room.labelAt ?? [x + w / 2, y + h / 2];
  if (room.secret) return s('g', {},
    s('rect', { x, y, width: w, height: h, fill: P.secret, stroke: P.red, 'stroke-width': 2.2 }),
    ...(room.furniture ?? []).map(([fx, fy, fw, fh]) => s('rect', { x: fx, y: fy, width: fw, height: fh, rx: 3, fill: P.secretFurn, stroke: P.secretLine, 'stroke-width': 1 })),
    s('text', { x: cx, y: cy + 1, 'font-size': 11.5, 'font-weight': 'bold', 'text-anchor': 'middle', fill: P.red }, room.label));
  const tagW = room.label.length * (room.small ? 10.5 : 12.5) + 14;
  return s('g', {},
    s('rect', { x, y, width: w, height: h, fill: room.water ? P.water : P.room, stroke: P.wall, 'stroke-width': 2.2 }),
    ...(room.furniture ?? []).map(([fx, fy, fw, fh]) => s('rect', { x: fx, y: fy, width: fw, height: fh, rx: room.water ? 4 : 0, fill: P.furn, stroke: P.inner, 'stroke-width': 1 })),
    room.pipe ? s('circle', { cx: room.pipe[0], cy: room.pipe[1], r: 4, fill: P.pipe }) : null,
    s('g', { transform: `translate(${cx}, ${cy})` },
      s('rect', { x: -tagW / 2, y: room.small ? -10 : -13, width: tagW, height: room.small ? 19 : 24, rx: 7, fill: P.tag, opacity: 0.7 }),
      s('text', { x: 0, y: room.small ? 4 : 4.5, 'font-size': room.small ? 11.5 : 14, 'font-weight': 'bold', 'text-anchor': 'middle', fill: P.tagText }, room.label)),
    room.note ? s('text', { x: (room.noteAt ?? [cx])[0], y: (room.noteAt ?? [0, cy + 22])[1], 'font-size': 10.5, 'font-weight': room.danger ? 'bold' : 'normal', 'text-anchor': 'middle', fill: room.danger ? P.red : '#5c574f' }, room.note) : null);
}

/** 위조 스티커 (진짜 방 위에 덧붙인 종이): 손그림 방 모양 그대로 */
export function stickerArt(sticker) {
  return s('g', { class: 'mx-sticker-art', filter: 'url(#mx-sketch)' }, ...sticker.map(roomArt));
}

/** 도면 공통 꾸밈(종이 질감·빗금) */
export function mapDefs() {
  return s('defs', {},
    s('filter', { id: 'mx-sketch', x: '-5%', y: '-5%', width: '110%', height: '110%' },
      s('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.04, numOctaves: 3, result: 'noise' }),
      s('feDisplacementMap', { in: 'SourceGraphic', in2: 'noise', scale: 1.6, xChannelSelector: 'R', yChannelSelector: 'G' })),
    s('radialGradient', { id: 'mx-vignette', cx: '50%', cy: '50%', r: '70%' },
      s('stop', { offset: '55%', 'stop-color': '#cfc8be' }), s('stop', { offset: '100%', 'stop-color': '#8c837a' })),
    s('pattern', { id: 'mx-hatch', width: 8, height: 8, patternTransform: 'rotate(45 0 0)', patternUnits: 'userSpaceOnUse' },
      s('line', { x1: 0, y1: 0, x2: 0, y2: 8, stroke: '#44403c', 'stroke-width': 1.2, opacity: 0.45 })));
}
