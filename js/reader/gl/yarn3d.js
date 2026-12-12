// 추리 보드의 붉은 털실 (three.js)
// - 카드를 누른 채 끌면 압정에 감긴 털실이 손끝을 따라 늘어나요. 처지고 흔들리는 건 밧줄 물리(점 사이 거리 유지)로.
// - 다른 카드 위에서 놓으면 그 압정에 한 바퀴 반 감기며 팽팽해지고, 압정이 톡 흔들려요.
// - 빈 곳에서 놓으면 실이 아래로 툭 떨어지며 사라져요. 틀린 추리도 실이 풀려 떨어져요.
// - 맞힌 추리는 실이 금빛으로 바뀌어요.
// 이 캔버스는 보드 시트 안에 따로 있어요 (공용 3D 화면은 시트 아래에 깔려서).
// 색은 css/tokens.css 변수에서만 읽어요.
import { tokenColor } from './runtime.js?v=gl12';

const N = 28;          // 실 한 가닥의 점 개수
const R = 2.1;         // 실 굵기 (반지름, px) — 도톰한 털실
const PIN_Z = 9;       // 압정 머리 높이
const LIFT_Z = 30;     // 끄는 동안 손끝 쪽 실이 떠 있는 높이
const G = 2200;        // 중력 (px/s²) — 벽에 붙은 보드라 화면 아래로
const DAMP = 0.982;
const WRAP_R = 7.4;    // 압정 머리 둘레에 감기는 고리 반지름 (머리보다 조금 크게 보이게)

/** 실 결: 두 가닥이 꼬인 사선 무늬 + 잔털 점 (흑백, 색은 재질 색으로) */
function fiberCanvas() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = 'white'; g.fillRect(0, 0, 64, 32);
  g.strokeStyle = 'black'; g.lineWidth = 5;
  for (let x = -64; x < 128; x += 16) {
    g.globalAlpha = 0.26; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 32, 32); g.stroke();
    g.globalAlpha = 0.1; g.beginPath(); g.moveTo(x + 8, 0); g.lineTo(x + 40, 32); g.stroke();
  }
  for (let i = 0; i < 220; i++) {
    g.globalAlpha = 0.08 + Math.random() * 0.12;
    g.fillStyle = Math.random() < 0.5 ? 'black' : 'white';
    g.fillRect(Math.random() * 64, Math.random() * 32, 1 + Math.random() * 2, 1);
  }
  return c;
}

/**
 * @param {any} THREE
 * @param {HTMLElement} wall 보드(카드들이 붙은 판). 캔버스를 이 안에 깔아요.
 * @param {{ pinOf: (name: string) => ({ x: number, y: number } | null), names: string[] }} opts
 *   pinOf: 그 카드 압정 자리 (보드 안 좌표, px)
 */
export function yarnBoard(THREE, wall, { pinOf, names }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'bd-yarn';
  canvas.setAttribute('aria-hidden', 'true');
  wall.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 4000);
  scene.add(new THREE.AmbientLight('white', 1.1));
  const sun = new THREE.DirectionalLight('white', 1.9);
  sun.position.set(-0.6, 1, 1.6);
  scene.add(sun);

  const color = (name, fb) => { const c = tokenColor(name, fb); return new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace); };
  const RED = color('--color-board-string', [0.84, 0.27, 0.25, 1]);
  const GOLD = color('--color-board-string-ok', [0.95, 0.76, 0.31, 1]);
  const PIN = color('--color-board-pin', [0.75, 0.22, 0.17, 1]);
  const METAL = color('--color-board-pin-metal', [0.78, 0.78, 0.8, 1]);
  const shade = tokenColor('--color-board-shadow', [0, 0, 0, 0.35]);
  const SHADE = new THREE.Color().setRGB(shade[0], shade[1], shade[2], THREE.SRGBColorSpace);

  const fiber = new THREE.CanvasTexture(fiberCanvas());
  fiber.colorSpace = THREE.SRGBColorSpace;
  fiber.wrapS = fiber.wrapT = THREE.RepeatWrapping;

  let W = 1, H = 1;
  /** 보드 좌표(px, 아래로 +y) → 3D 좌표 */
  const v3 = (x, y, z) => new THREE.Vector3(x - W / 2, H / 2 - y, z);
  function fit() {
    const r = wall.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (w === W && h === H) return;
    W = w; H = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.set(0, 0, (h / 2) / Math.tan((camera.fov * Math.PI) / 360));
    camera.near = 1; camera.far = camera.position.z * 3;
    camera.updateProjectionMatrix();
  }

  /* ───── 압정 (빨간 머리 + 금속 목) ───── */
  const pinHead = new THREE.CylinderGeometry(5.2, 6, 4, 20);
  const pinCap = new THREE.SphereGeometry(5.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const pinNeck = new THREE.CylinderGeometry(2, 2.6, 5, 12);
  const pinMat = new THREE.MeshStandardMaterial({ color: PIN, roughness: 0.32, metalness: 0.08 });
  const neckMat = new THREE.MeshStandardMaterial({ color: METAL, roughness: 0.3, metalness: 0.9 });
  const pinShadowGeo = new THREE.CircleGeometry(6.5, 20);
  const shadowMat = new THREE.MeshBasicMaterial({ color: SHADE, transparent: true, opacity: shade[3] * 0.9, depthWrite: false });
  const pins = new Map();
  for (const name of names) {
    const g = new THREE.Group();
    const neck = new THREE.Mesh(pinNeck, neckMat); neck.rotation.x = Math.PI / 2; neck.position.z = 2.5;
    const head = new THREE.Mesh(pinHead, pinMat); head.rotation.x = Math.PI / 2; head.position.z = 6.5;
    const cap = new THREE.Mesh(pinCap, pinMat); cap.rotation.x = Math.PI / 2; cap.position.z = 8.5; cap.scale.set(1, 0.45, 1);
    g.add(neck, head, cap);
    const sh = new THREE.Mesh(pinShadowGeo, shadowMat); sh.renderOrder = -1;
    scene.add(g, sh);
    pins.set(name, { g, sh, wobble: 0, phase: Math.random() * 6 });
  }

  /* ───── 실 ───── */
  /** @typedef {{ x: number, y: number, z: number, px: number, py: number, pz: number }} P */
  const ropes = new Set();
  const yarnMat = () => new THREE.MeshStandardMaterial({ color: RED.clone(), map: fiber.clone(), roughness: 0.92, metalness: 0, transparent: true });
  function makeRope(from, to = null) {
    const a = pinOf(from) ?? { x: W / 2, y: H / 2 };
    /** @type {P[]} */
    const pts = Array.from({ length: N }, () => ({ x: a.x, y: a.y, z: PIN_Z, px: a.x, py: a.y, pz: PIN_Z }));
    const mat = yarnMat();
    mat.map.needsUpdate = true;
    const fuzzMat = new THREE.MeshBasicMaterial({ color: RED.clone(), transparent: true, opacity: 0.2, depthWrite: false });
    const shMat = new THREE.MeshBasicMaterial({ color: SHADE, transparent: true, opacity: shade[3], depthWrite: false });
    const yarn = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    const fuzz = new THREE.Mesh(new THREE.BufferGeometry(), fuzzMat);
    const shadow = new THREE.Mesh(new THREE.BufferGeometry(), shMat);
    shadow.renderOrder = -1;
    scene.add(shadow, yarn, fuzz);
    const rope = {
      from, to, pts, yarn, fuzz, shadow, mat, fuzzMat, shMat,
      /** 손끝(끄는 중) 또는 날아가는 끝 */
      end: { x: a.x, y: a.y, z: PIN_Z },
      mode: to ? 'fly' : 'drag', // drag | fly | tie | fall
      len: 30, wrap: 0, tieAt: 0, flyFrom: null, flyAt: 0, fade: 1, fallAt: 0, gold: 0, goldTo: 0,
    };
    ropes.add(rope);
    return rope;
  }
  function removeRope(rope) {
    ropes.delete(rope);
    for (const m of [rope.yarn, rope.fuzz, rope.shadow]) { scene.remove(m); m.geometry.dispose(); }
    rope.mat.map.dispose(); rope.mat.dispose(); rope.fuzzMat.dispose(); rope.shMat.dispose();
  }

  /** 압정에 감긴 고리 점들 (들어오는 방향 dir에서 시작해 turns 바퀴) */
  function coil(c, dir, turns, zFrom, zTo) {
    const out = [];
    const steps = Math.max(2, Math.round(turns * 12));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ang = dir + t * turns * Math.PI * 2;
      out.push({ x: c.x + Math.cos(ang) * WRAP_R, y: c.y + Math.sin(ang) * WRAP_R, z: zFrom + (zTo - zFrom) * t });
    }
    return out;
  }

  const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  let now = 0;
  function stepRope(rope, dt) {
    const a = pinOf(rope.from);
    if (!a) { removeRope(rope); return 0; }
    const b = rope.to ? pinOf(rope.to) : null;
    const { pts } = rope;
    // 끝의 자리
    if (rope.mode === 'fly' && b) {
      // 눌러서 이을 때: 끝이 포물선을 그리며 날아가 압정에 걸려요
      const k = ease((now - rope.flyAt) / 380);
      const f = rope.flyFrom ?? a;
      rope.end.x = f.x + (b.x - f.x) * k;
      rope.end.y = f.y + (b.y - f.y) * k - Math.sin(k * Math.PI) * 40;
      rope.end.z = PIN_Z + Math.sin(k * Math.PI) * 26;
      if (k >= 1) { rope.mode = 'tie'; rope.tieAt = now; tug(rope.to); }
    } else if (rope.mode === 'tie' && b) {
      // 압정 가장자리(실이 들어오는 쪽)에 걸고 감아요
      const k = ease((now - rope.tieAt) / 150);
      const inDir = Math.atan2(pts[N - 4].y - b.y, pts[N - 4].x - b.x);
      const ex = b.x + Math.cos(inDir) * WRAP_R, ey = b.y + Math.sin(inDir) * WRAP_R;
      rope.end.x += (ex - rope.end.x) * Math.max(k, 0.35);
      rope.end.y += (ey - rope.end.y) * Math.max(k, 0.35);
      rope.end.z += (PIN_Z - rope.end.z) * Math.max(k, 0.35);
      rope.wrap = ease((now - rope.tieAt) / 320);
    }
    // 길이: 끄는 동안은 넉넉히(처짐), 묶이면 팽팽하게
    const tx = rope.mode === 'fall' ? pts[N - 1].x : rope.end.x, ty = rope.mode === 'fall' ? pts[N - 1].y : rope.end.y;
    const dist = Math.hypot(tx - a.x, ty - a.y);
    const want = rope.mode === 'drag' || rope.mode === 'fly' ? Math.max(dist * 1.1 + 26, 40)
      : rope.mode === 'tie' ? dist * 1.015 + 3 : rope.len;
    rope.len += (want - rope.len) * (rope.mode === 'tie' ? 0.12 : 0.35);
    const seg = rope.len / (N - 1);
    // 벽에 붙은 실: 처지는 건 화면 아래, 떠 있던 실은 천천히 벽 쪽으로
    let moved = 0;
    const g = G * dt * dt;
    for (let i = 1; i < N; i++) {
      const p = pts[i];
      const vx = (p.x - p.px) * DAMP, vy = (p.y - p.py) * DAMP, vz = (p.z - p.pz) * DAMP;
      p.px = p.x; p.py = p.y; p.pz = p.z;
      p.x += vx; p.y += vy + g; p.z += vz + (R + 1.5 - p.z) * 0.02;
      moved = Math.max(moved, Math.abs(vx) + Math.abs(vy));
    }
    const pinEnd = rope.mode !== 'fall';
    // 시작은 압정 가장자리 (실이 나가는 쪽)
    const out = Math.atan2(pts[3].y - a.y, pts[3].x - a.x);
    const ax = a.x + Math.cos(out) * WRAP_R, ay = a.y + Math.sin(out) * WRAP_R;
    for (let it = 0; it < 16; it++) {
      pts[0].x = ax; pts[0].y = ay; pts[0].z = PIN_Z;
      if (pinEnd) { const e = pts[N - 1]; e.x = rope.end.x; e.y = rope.end.y; e.z = rope.end.z; }
      for (let i = 0; i < N - 1; i++) {
        const p = pts[i], q = pts[i + 1];
        const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;
        const d = Math.hypot(dx, dy, dz) || 1e-6;
        const diff = (d - seg) / d * 0.5;
        const fixP = i === 0, fixQ = pinEnd && i + 1 === N - 1;
        const kp = fixP ? 0 : fixQ ? 2 : 1, kq = fixQ ? 0 : fixP ? 2 : 1;
        p.x += dx * diff * kp; p.y += dy * diff * kp; p.z += dz * diff * kp;
        q.x -= dx * diff * kq; q.y -= dy * diff * kq; q.z -= dz * diff * kq;
      }
      for (const p of pts) if (p.z < R) p.z = R;
    }
    // 떨어지는 실은 잠깐 뒤 흐려지며 사라져요
    if (rope.mode === 'fall') {
      const t = now - rope.fallAt;
      rope.fade = 1 - Math.min(1, Math.max(0, (t - 380) / 420));
      if (rope.fade <= 0) { removeRope(rope); return 0; }
    }
    rope.gold += (rope.goldTo - rope.gold) * 0.08;
    return moved + (rope.mode === 'fly' || (rope.mode === 'tie' && rope.wrap < 1) ? 1 : 0) + Math.abs(rope.goldTo - rope.gold) * 10;
  }

  function drawRope(rope) {
    const a = pinOf(rope.from);
    if (!a) return;
    const { pts } = rope;
    // 시작 압정에는 늘 한 바퀴 반 감겨 있고, 끝 압정은 묶이는 동안 감겨 들어가요
    const out = Math.atan2(pts[0].y - a.y, pts[0].x - a.x);
    const startCoil = coil(a, out - Math.PI * 3, 1.5, PIN_Z - 3, PIN_Z);
    let path = [...startCoil, ...pts.slice(1)];
    const b = rope.to ? pinOf(rope.to) : null;
    if (b && rope.wrap > 0.02) {
      const e = pts[N - 1];
      const inDir = Math.atan2(e.y - b.y, e.x - b.x);
      path = path.concat(coil(b, inDir, 1.5 * rope.wrap, PIN_Z, PIN_Z - 3).slice(1));
    }
    const vs = path.map((p) => v3(p.x, p.y, p.z));
    const curve = new THREE.CatmullRomCurve3(vs, false, 'centripetal');
    const segs = Math.min(220, Math.max(40, Math.round(curve.getLength() / 3)));
    rope.yarn.geometry.dispose();
    rope.yarn.geometry = new THREE.TubeGeometry(curve, segs, R, 7, false);
    rope.mat.map.repeat.set(curve.getLength() / (R * 5), 1);
    rope.fuzz.geometry.dispose();
    rope.fuzz.geometry = new THREE.TubeGeometry(curve, segs, R * 1.55, 6, false);
    // 그림자: 높이 떠 있을수록 오른쪽 아래로 멀리
    const sv = path.map((p) => v3(p.x + p.z * 0.3, p.y + p.z * 0.5, 0.4));
    rope.shadow.geometry.dispose();
    rope.shadow.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sv, false, 'centripetal'), segs, R * 1.25, 4, false);
    const c = RED.clone().lerp(GOLD, rope.gold);
    rope.mat.color.copy(c); rope.fuzzMat.color.copy(c);
    rope.mat.emissive?.copy(GOLD).multiplyScalar(rope.gold * 0.35);
    rope.mat.opacity = rope.fade; rope.fuzzMat.opacity = 0.2 * rope.fade; rope.shMat.opacity = shade[3] * rope.fade;
  }

  function tug(name) {
    const pin = pins.get(name);
    if (pin) pin.wobble = 1;
    kick();
  }

  let raf = 0, quiet = 0, last = 0, dead = false;
  function kick() { quiet = 0; if (!raf && !dead) raf = requestAnimationFrame(frame); }
  function frame(t) {
    raf = 0;
    if (dead) return;
    if (!wall.isConnected) { dispose(); return; }
    const dt = 1 / 60;
    now = t;
    last = t;
    fit();
    let motion = 0;
    for (const rope of [...ropes]) motion += stepRope(rope, dt / 2) + stepRope(rope, dt / 2);
    for (const rope of ropes) drawRope(rope);
    for (const [name, pin] of pins) {
      const p = pinOf(name);
      pin.g.visible = pin.sh.visible = Boolean(p);
      if (!p) continue;
      pin.wobble *= 0.9;
      motion += pin.wobble;
      pin.g.position.copy(v3(p.x, p.y, 0));
      pin.g.rotation.x = Math.sin(t / 26 + pin.phase) * pin.wobble * 0.35;
      pin.g.rotation.y = Math.cos(t / 31 + pin.phase) * pin.wobble * 0.35;
      pin.sh.position.copy(v3(p.x + 3.2, p.y + 5, 0.2));
    }
    renderer.render(scene, camera);
    quiet = motion > 0.04 || dragging ? 0 : quiet + 1;
    if (quiet < 30) raf = requestAnimationFrame(frame);
  }

  let dragging = null;
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => kick()) : null;
  ro?.observe(wall);

  function dispose() {
    if (dead) return;
    dead = true;
    cancelAnimationFrame(raf);
    ro?.disconnect();
    for (const rope of [...ropes]) removeRope(rope);
    for (const geo of [pinHead, pinCap, pinNeck, pinShadowGeo]) geo.dispose();
    for (const mat of [pinMat, neckMat, shadowMat]) mat.dispose();
    fiber.dispose();
    renderer.dispose();
    canvas.remove();
  }

  const key = (a, b) => (a < b ? `${a}\n${b}` : `${b}\n${a}`);
  const find = (a, b) => [...ropes].find((r) => r.to && r.mode !== 'fall' && key(r.from, r.to) === key(a, b));
  kick();
  return {
    /** 카드 from에서 실을 끌기 시작. 손끝 자리(x, y)는 보드 안 좌표 */
    drag(from, x, y) {
      const rope = makeRope(from);
      rope.end = { x, y, z: LIFT_Z };
      dragging = rope;
      kick();
      return {
        move(nx, ny) { rope.end.x = nx; rope.end.y = ny; kick(); },
        /** 다른 카드 압정에 묶기 */
        tie(to) { dragging = null; rope.to = to; rope.mode = 'tie'; rope.tieAt = now; tug(to); tug(from); },
        /** 빈 곳에 놓기: 실이 떨어지며 사라져요 */
        drop() { dragging = null; rope.mode = 'fall'; rope.fallAt = now; kick(); },
      };
    },
    /** 눌러서 이을 때: from 압정에서 실 끝이 날아가 to에 감겨요. instant면 이미 묶인 채로 */
    link(from, to, { instant = false, gold = false } = {}) {
      if (find(from, to)) return;
      const rope = makeRope(from, to);
      rope.flyAt = now || performance.now();
      if (gold) rope.gold = rope.goldTo = 1;
      if (instant) {
        const b = pinOf(to), a = pinOf(from);
        if (a && b) {
          rope.mode = 'tie'; rope.wrap = 1; rope.tieAt = -1e9;
          rope.end = { x: b.x, y: b.y, z: PIN_Z };
          rope.len = Math.hypot(b.x - a.x, b.y - a.y) * 1.015 + 3;
          rope.pts.forEach((p, i) => { const t = i / (N - 1); p.x = p.px = a.x + (b.x - a.x) * t; p.y = p.py = a.y + (b.y - a.y) * t; });
        }
      }
      kick();
    },
    /** name에 걸린 실을 모두 풀어 떨어뜨려요 (only가 있으면 그 둘 사이만) */
    detach(name, only = null) {
      for (const rope of ropes) {
        if (rope.mode === 'fall' || rope.gold > 0.5) continue;
        if (rope.from !== name && rope.to !== name) continue;
        if (only && key(rope.from, rope.to ?? '') !== key(name, only)) continue;
        rope.mode = 'fall'; rope.fallAt = now;
      }
      kick();
    },
    /** 고른 실(금빛이 아닌 것)을 모두 떨어뜨려요 — 틀린 추리 */
    dropAll() {
      for (const rope of ropes) if (rope.goldTo < 1 && rope.mode !== 'fall') { rope.mode = 'fall'; rope.fallAt = now; }
      kick();
    },
    /** 지금 묶인 실을 금빛으로 — 맞힌 추리 */
    gold() {
      for (const rope of ropes) if (rope.mode !== 'fall') rope.goldTo = 1;
      for (const name of pins.keys()) tug(name);
      kick();
    },
    kick,
    dispose,
  };
}
