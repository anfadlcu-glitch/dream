// The same approved ink sheet supplies all three poses. Each SVG crops one
// panel; author-provided strings are never used as image URLs or SVG markup.
const SVG = 'http://www.w3.org/2000/svg';
let sequence = 0;
const HAND_ART = new URL('../../../assets/illustrations/court-hands-ink.webp', import.meta.url).href;

export function inkNode(tag, attrs, ...children) {
  const node = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

export function inkSheet() {
  return inkNode('image', { href: HAND_ART, x: 0, y: 0, width: 1536, height: 1024 });
}

export function inkView(bounds, css, ...children) {
  const [x, y, width, height] = bounds.split(' ');
  const id = `court-ink-crop-${++sequence}`;
  const clip = inkNode('clipPath', { id }, inkNode('rect', { x, y, width, height, rx: 18 }));
  return inkNode('svg', { viewBox: bounds, class: css, 'aria-hidden': 'true', focusable: 'false' },
    inkNode('defs', {}, clip), inkNode('g', { 'clip-path': `url(#${id})` }, ...children));
}
