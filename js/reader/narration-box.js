import { cleanNarrationBox } from '../engine/narration-box.js?v=1';

function tile(box) {
  const { color, line, texture, width } = box;
  const id = line === 'wave' ? 'M12 6 Q15 1 18 6 T24 6 T30 6 T36 6' : 'M12 6 H36';
  const dots = line === 'dotted' ? 'stroke-dasharray="0 6" stroke-linecap="round"'
    : line === 'dashed' ? 'stroke-dasharray="5 3"' : '';
  // The motif uses only fixed vector art. Color and size have already been
  // checked; no author-supplied CSS or SVG is interpolated into the template.
  const mid = line === 'wave' ? [5, 7, 5] : [6, 6, 6];
  const weight = width > 5 ? 4.5 : 3.6;
  const details = line === 'dotted' ? '' : texture === 'yarn'
    ? [15, 23, 31].map((x, i) => `<path d="M${x} ${mid[i] - 2}l3 4" stroke="#fff" stroke-opacity=".6" stroke-width=".9"/>`).join('')
    : texture === 'wood' ? `<path d="M13 6q3 -2 5 0t5 0m3 0q2 2 4 0t4 0" fill="none" stroke="#18110c" stroke-opacity=".42" stroke-width=".75"/>`
      : texture === 'leaves' ? `<path fill="${color}" d="M17 6q-1 -5 4 -5q.5 4 -4 5m12 0q1 5 -4 5q-.5 -4 4 -5"/>` : '';
  const leafDots = line === 'dotted' && texture !== 'plain' ? `<path stroke="${color}" stroke-width=".9" fill="none" d="M17 4l2 -1m10 5 2 1"/>` : '';
  const side = `<path d="${id}" stroke="${color}" stroke-width="${weight}" fill="none" ${dots}/>${details}${leafDots}`;
  const corner = `<path d="M6 12V9 Q6 6 9 6H12" fill="none" stroke="${color}" stroke-width="${weight}"/>`;
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">${[0, 90, 180, 270].map(angle => `<g transform="rotate(${angle} 24 24)">${side}${corner}</g>`).join('')}</svg>`)}")`;
}

export function paintNarrationBox(node, raw) {
  const box = cleanNarrationBox(raw);
  if (!box) {
    if (!node.classList.contains('narration-box')) return node;
    node.classList.remove('narration-box');
    delete node.dataset.boxPreset;
    for (const name of ['--box-color','--box-width','--box-line','--box-art','--box-image-width']) node.style.removeProperty(name);
    return node;
  }
  node.classList.add('narration-box');
  node.dataset.boxPreset = box.preset;
  node.style.setProperty('--box-color', box.color);
  node.style.setProperty('--box-width', `${box.width}px`);
  node.style.setProperty('--box-line', box.line === 'wave' ? 'solid' : box.line);
  if (box.line === 'wave' || (box.line !== 'none' && box.texture !== 'plain')) {
    node.style.setProperty('--box-art', tile(box));
    node.style.setProperty('--box-image-width', `${box.width + (box.line === 'wave' || box.texture === 'leaves' ? 7 : 4)}px`);
  } else {
    node.style.removeProperty('--box-art');
    node.style.removeProperty('--box-image-width');
  }
  return node;
}
