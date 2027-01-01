// 먹붓 글자 그리기: 글자를 쓴 뒤 가장자리를 번지게 하고, 붓털 자국과 튄 방울을 더해요.
const hash = (x, y) => {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const noise = (x, y) => {
  const a = Math.floor(x), b = Math.floor(y), f = x - a, g = y - b;
  const u = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g);
  return (hash(a, b) * (1 - u) + hash(a + 1, b) * u) * (1 - t) + (hash(a, b + 1) * (1 - u) + hash(a + 1, b + 1) * u) * t;
};
const clamp = (v) => Math.min(1, Math.max(0, v));

/**
 * canvas 한가운데(cy)에 글자를 그림. 돌려준 함수에 0~1을 주면 그만큼 마른 모습으로 다시 그려요.
 * @param {HTMLCanvasElement} canvas
 * @param {{ text: string, font: string, rgb: number[], width: number, height: number, cy: number, angle?: number }} look width·height: 글자가 들어갈 칸(px)
 * @returns {null | ((dry: number) => void)}
 */
export function paintInk(canvas, { text, font, rgb, width, height, cy, angle = -0.06 }) {
  const k = Math.min(1.6, globalThis.devicePixelRatio || 1);
  const W = Math.round(canvas.clientWidth * k), H = Math.round(canvas.clientHeight * k);
  const ctx = canvas.getContext?.('2d');
  const sheet = document.createElement('canvas');
  const g = sheet.getContext?.('2d', { willReadFrequently: true });
  if (!ctx || !g || W < 2 || H < 2) return null;
  canvas.width = sheet.width = W;
  canvas.height = sheet.height = H;
  g.font = `100px ${font}`;
  const m = g.measureText(text);
  const gw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, gh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  if (!(gw > 0 && gh > 0)) return null;
  const cos = Math.abs(Math.cos(angle)), sin = Math.abs(Math.sin(angle));
  const q = Math.min((width * k) / (gw * cos + gh * sin), (height * k) / (gh * cos + gw * sin));
  const seed = Math.floor(Math.random() * 9999), middle = cy * k;
  g.save();
  g.translate(W / 2, middle);
  g.rotate(angle);
  g.font = `${100 * q}px ${font}`;
  g.lineJoin = 'round';
  g.lineWidth = q * 1.2;
  const x0 = ((m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2) * q, y0 = ((m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2) * q;
  g.fillText(text, x0, y0);
  g.strokeText(text, x0, y0);
  g.restore();
  const base = g.getImageData(0, 0, W, H).data;
  g.clearRect(0, 0, W, H);
  const hot = [0, 1, 2].map(() => Math.random() * 6.283); // 먹물이 몰려 튀는 방향
  const reach = Math.min(W, Math.max(gw * q, gh * q)) * 0.55;
  for (let i = 0; i < 80; i++) {
    const a = hot[i % 3] + (Math.random() + Math.random() - 1) * 0.55, r = reach * (0.5 + Math.random() ** 1.4 * 0.75), z = (0.35 + Math.random() ** 9 * 4) * k;
    g.beginPath();
    g.ellipse(W / 2 + Math.cos(a) * r, middle + Math.sin(a) * r * 0.8, z * (1 + Math.random() * 0.5), z, a, 0, 7);
    g.fill();
  }
  const drops = g.getImageData(0, 0, W, H).data;
  const ink = new Float32Array(W * H), late = new Float32Array(W * H);
  const ca = Math.cos(-0.16), sa = Math.sin(-0.16), R = Math.round(5 * k);
  const at = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? base[(y * W + x) * 4 + 3] : 0);
  for (let y = 0, p = 0; y < H; y++) for (let x = 0; x < W; x++, p++) {
    const drop = drops[p * 4 + 3];
    if (!drop && !at(x, y) && !at(x + R, y) && !at(x - R, y) && !at(x, y + R) && !at(x, y - R)) continue;
    const X = x / k, Y = y / k, n1 = noise(X * 0.11 + seed, Y * 0.11), n2 = noise(X * 0.45, Y * 0.45 + seed);
    let a = at(x + Math.round(((n1 - 0.5) * 4 + (n2 - 0.5) * 1.6) * k), y + Math.round(((noise(X * 0.11, Y * 0.11 + seed + 50) - 0.5) * 4 + (n2 - 0.5) * 1.6) * k)) / 255;
    if (a > 0) {
      const u = X * ca + Y * sa, t = -X * sa + Y * ca;
      const bristle = noise(u * 0.012 + seed, t * 0.95) * 0.66 + noise(u * 0.05, t * 1.5 + seed) * 0.34;
      const rough = -0.1 + 0.62 * noise(X * 0.013 + seed + 9, Y * 0.013) ** 1.5 + (0.14 * x) / W;
      a *= clamp((bristle - rough + 0.1) / 0.09);
    }
    ink[p] = Math.max(a, drop / 255);
    late[p] = noise(X * 0.02 + seed + 3, Y * 0.02) * 0.6 + n1 * 0.28 + n2 * 0.12;
  }
  const image = ctx.createImageData(W, H);
  for (let p = 0; p < W * H; p++) image.data.set(rgb, p * 4);
  return (dry) => {
    const t = dry <= 0 ? -1 : -0.5 + dry * 1.45;
    for (let p = 0; p < W * H; p++) if (ink[p]) image.data[p * 4 + 3] = ink[p] * 255 * clamp((late[p] - t) / 0.5);
    ctx.putImageData(image, 0, 0);
  };
}
