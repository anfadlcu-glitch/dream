// 종이 소품 3D 4단계: 편지·일기·쪽지 · 영수증·티켓 · 사진 · 달력 · 문서
// 원래 DOM 소품이 글·읽어 주기·복사를 그대로 맡고, three.js는 그 위에 잠깐 진짜 종이의 움직임(접힘·말림·찢김·광택)을 그려요.
// 색은 전부 토큰(tokens.css)에서 읽어요.
import {
  clamp, ease, cssVar, paperStage, textureOf, colorOf, underMaterial, paperShine, showThrough, layoutRect, tiltOf,
  curlAt, curlPoint, SHADOW_DIR, shadowMaterial, play3d, release3d,
} from './paper3d.js?v=fxs2';

/**
 * 정해진 길이만큼 3D를 틀고, 끝나면 DOM으로 살짝 겹쳐 넘겨줘요.
 * quiet: 3D가 시작되면 지울 CSS 등장 움직임 클래스 ([요소, 클래스들]) — 3D가 대신 등장시키니까 DOM이 다시 등장하지 않게.
 * onDone: DOM으로 돌아가기 직전에 (구운 그늘 붙이기 등)
 * @param {HTMLElement} box @param {(THREE: any, tools: any) => any} make @param {any} frame @param {number} ms
 * @param {{ quiet?: [Element, string[]][], onDone?: () => void }} [o]
 */
export function playTimed(box, make, frame, ms, { quiet = [], onDone } = {}) {
  let handle = null;
  const timer = setTimeout(() => { box.classList.add('p3-done'); setTimeout(() => handle?.remove(), 220); }, ms);
  handle = play3d(make, frame, () => { handle = null; clearTimeout(timer); onDone?.(); release3d(box); });
  if (!handle) { clearTimeout(timer); release3d(box); return null; }
  for (const [node, names] of quiet) node.classList.remove(...names);
  return handle;
}

/* ───────── 공통 ───────── */
/** 종이 크기에 맞춘 흐린 그림자 그림 (가장자리 blur px). 메시는 (w + 4·blur) × (h + 4·blur) 크기로 깔아요 */
function boxShadowTexture(THREE, w, h, blur, token) {
  const k = Math.min(1, 256 / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(4, Math.round((w + 4 * blur) * k)); c.height = Math.max(4, Math.round((h + 4 * blur) * k));
  const g = c.getContext('2d');
  const shade = cssVar(token) || cssVar('--color-paper-shadow');
  g.shadowColor = shade; g.shadowBlur = blur * k; g.shadowOffsetX = 4000;
  g.fillStyle = shade; g.fillRect(2 * blur * k - 4000, 2 * blur * k, w * k, h * k);
  return new THREE.CanvasTexture(c);
}
/** 바닥 그림자 한 장: place(가운데, 크기, 높이)로 빛 반대쪽으로 밀리고 높을수록 옅어져요 */
function groundShadow(THREE, rect, blur, token) {
  const tex = boxShadowTexture(THREE, rect.width, rect.height, blur, token);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowMaterial(THREE, tex));
  mesh.renderOrder = -1;
  return {
    mesh, tex,
    place(x, y, w, h, z, s, rot = 0, fade = 1) {
      mesh.position.set(x + SHADOW_DIR[0] * z, y + SHADOW_DIR[1] * z, -0.02);
      const grow = 1 + z / Math.max(h, 1e-3) * 0.5;
      mesh.scale.set((w + 4 * blur * s) * grow, (h + 4 * blur * s) * grow, 1);
      mesh.rotation.z = rot;
      mesh.material.opacity = fade * (1 - clamp(z / Math.max(h, 1e-3), 0, 0.7));
    },
  };
}
/** 종이 뒷면: 종이 색에 앞면 잉크가 옅게 비쳐요 (뒤에서 보면 저절로 좌우가 뒤집혀 보여요) */
export function paperBack(front, color, alpha = 0.08) {
  const c = document.createElement('canvas');
  c.width = front.width; c.height = front.height;
  const g = c.getContext('2d');
  g.fillStyle = color || cssVar('--color-paper-back');
  g.fillRect(0, 0, c.width, c.height);
  return showThrough(c, front, alpha);
}
/** 그림 두 장을 같은 크기로 (회색 그늘 굽기용) */
export function greyLike(source) {
  const c = document.createElement('canvas');
  c.width = source.width; c.height = source.height;
  const g = c.getContext('2d');
  g.fillStyle = cssVar('--color-gl-neutral');
  g.fillRect(0, 0, c.width, c.height);
  return c;
}
/** 시간(초) */
const since = (at) => (performance.now() - at) / 1000;

/* ───────── 편지·일기·쪽지: 접힌 종이가 내려앉아 한 칸씩 펼쳐져요 ───────── */
/** 접힌 선 자리 (위가 +0.5인 종이 좌표). 편지 = 세 번 접기, 쪽지 = 반 접기, 일기 = 안 접음 */
export const FOLD_LINES = Object.freeze({ thirds: [1 / 6, -1 / 6], half: [0], none: [] });
/**
 * 접힌 자국: 골을 따라 아주 옅은 그늘과 빛 한 줄 (펼친 뒤에도 남는 자국)
 * @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {number[]} lines
 */
export function creaseMarks(g, w, h, lines) {
  const shade = cssVar('--color-paper-shadow') || cssVar('--color-gl-dark');
  const light = cssVar('--color-gl-glint');
  for (const f of lines) {
    const y = (0.5 - f) * h;
    g.save();
    g.globalAlpha = 0.24; g.fillStyle = shade; g.fillRect(0, y - 0.5, w, 1);
    g.globalAlpha = 0.6; g.fillStyle = light; g.fillRect(0, y + 0.8, w, 1.2);
    g.restore();
  }
}
/** 접힌 선에서 d만큼 떨어진 점이 각 a만큼 접힌 뒤 가는 자리 [접힌 선을 따라, 높이] (반지름 r로 둥글게 꺾여요) */
export function foldPoint(d, a, r) {
  if (a < 1e-4) return [d, 0];
  if (r < 1e-6) return [d * Math.cos(a), d * Math.sin(a)];
  if (d < r * a) { const f = d / r; return [r * Math.sin(f), r * (1 - Math.cos(f))]; }
  const rest = d - r * a;
  return [r * Math.sin(a) + rest * Math.cos(a), r * (1 - Math.cos(a)) + rest * Math.sin(a)];
}
/** 시간 τ(초)에 접힌 칸들의 각도 (처음엔 π = 완전히 접힘, 끝엔 rest만큼 살짝 들린 채) */
export function unfoldAngles(lines, tau, rest, start = 0) {
  const open = (t0) => {
    const x = clamp((tau - t0) / 0.46, 0, 1);
    // 종이가 펴지는 힘: 빨리 열리고 끝에서 살짝 되튀어요
    const e = 1 - Math.pow(1 - x, 3);
    const bounce = x >= 1 ? 0 : Math.sin(x * Math.PI) * 0.06 * x;
    return rest + (Math.PI - rest) * (1 - e) - bounce;
  };
  // 겉에 있는 칸(위)부터 펴고, 안쪽 칸(아래)이 뒤따라요
  return lines.length === 2 ? [open(start), open(start + 0.34)] : lines.length === 1 ? [open(start)] : [];
}
/**
 * @param {{ el: HTMLElement, front: HTMLCanvasElement, back: HTMLCanvasElement, fold: 'thirds'|'half'|'none', state: { at: number, land: boolean }, bake?: boolean, rest?: number, shadow?: string }} o
 */
export const foldSheet = ({ el, front, back, fold, state, bake = false, rest = 0.14, shadow = '--color-paper-letter-shadow' }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 20, 0.45);
  const lines = FOLD_LINES[fold] ?? [];
  const geo = new THREE.PlaneGeometry(1, 1, 6, lines.length ? 72 : 12);
  const flat = Float32Array.from(geo.attributes.position.array);
  const texF = textureOf(THREE, front), texB = textureOf(THREE, back);
  const faceF = new THREE.Mesh(geo, paperShine(THREE, texF, THREE.FrontSide));
  const faceB = new THREE.Mesh(geo, paperShine(THREE, texB, THREE.BackSide));
  const sheet = new THREE.Group();
  sheet.add(faceF, faceB);
  const r0 = layoutRect(el);
  const ground = bake ? null : groundShadow(THREE, r0, 12, shadow);
  if (ground) stage.scene.add(ground.mesh);
  stage.scene.add(sheet);
  const tilt = bake ? 0 : tiltOf(el);
  const LAND = state.land ? 0.34 : 0;
  const end = LAND + (lines.length === 2 ? 0.34 : 0) + 0.62;
  return {
    scene: stage.scene, camera: stage.camera,
    still: () => bake || since(state.at) > end,
    update(t, dt, w, h, k, view) {
      const rect = bake ? { left: 0, top: 0, width: w, height: h } : layoutRect(el);
      const P = stage.place(bake ? rect : view, rect);
      const tau = bake ? 99 : since(state.at);
      const angles = bake ? lines.map(() => rest) : unfoldAngles(lines, tau, rest, LAND);
      // 접힌 칸이 겹쳐 쌓이는 두께: 바깥 칸일수록 큰 반지름으로 꺾여요
      const R = 1.6 * P.s;
      const pos = geo.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        const fx = flat[i], fy = flat[i + 1];
        let y = fy * P.h, z = 0;
        if (lines.length && fy > lines[0]) {
          const [along, up] = foldPoint((fy - lines[0]) * P.h, angles[0], R * lines.length);
          y = lines[0] * P.h + along; z = up;
        } else if (lines.length === 2 && fy < lines[1]) {
          const [along, up] = foldPoint((lines[1] - fy) * P.h, angles[1], R);
          y = lines[1] * P.h - along; z = up;
        }
        pos[i] = fx * P.w; pos[i + 1] = y; pos[i + 2] = z;
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      // 내려앉기: 접힌 채 살짝 기울어 떨어져요
      const e = LAND ? 1 - Math.pow(1 - clamp(tau / LAND, 0, 1), 2) : 1;
      const lift = (1 - e) * 0.35 * P.h;
      const spin = (1 - e) * 7;
      sheet.position.set(P.x + (1 - e) * 0.04 * P.w, P.y + (1 - e) * 0.05 * P.h, lift);
      sheet.rotation.set((1 - e) * 0.18, 0, -(tilt + spin) * Math.PI / 180);
      if (ground) {
        // 접혀 있는 동안은 그림자도 접힌 크기만큼
        const top = lines.length ? lines[0] * P.h + foldPoint((0.5 - lines[0]) * P.h, angles[0], R)[0] : P.h / 2;
        const bottom = lines.length === 2 ? lines[1] * P.h - foldPoint((lines[1] + 0.5) * P.h, angles[1], R)[0] : -P.h / 2;
        const hh = Math.max(top, bottom) - Math.min(top, bottom);
        ground.place(P.x, P.y + (Math.max(top, bottom) + Math.min(top, bottom)) / 2, P.w, hh, lift + 2 * P.s, P.s, sheet.rotation.z);
      }
    },
    dispose() { texF.dispose(); texB.dispose(); ground?.tex.dispose(); },
  };
};

/* ───────── 영수증: 출력구에서 한 줄씩 밀려 올라오고, 끝을 뜯으면 둥글게 말린 채 내려앉아요 ───────── */
/** 영수증 아래쪽 톱니 (CSS mask와 같은 모양): 그림 아래 8px 띠에 반원 홈 */
export function scallopEdge(canvas, cssWidth) {
  const g = canvas.getContext('2d');
  const k = canvas.width / Math.max(1, cssWidth);
  const h = canvas.height;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0); // paintDom이 남긴 확대를 빼고 그림 픽셀 그대로
  g.beginPath(); g.rect(0, h - 8 * k, canvas.width, 8 * k); g.clip();
  g.globalCompositeOperation = 'destination-out';
  for (let x = 6 * k; x < canvas.width + 12 * k; x += 12 * k) { g.beginPath(); g.arc(x, h - 8 * k, 5 * k, 0, Math.PI * 2); g.fill(); }
  g.restore();
  return canvas;
}
/** 출력 진행(0~1): 프린터가 한 줄씩 덜컥 밀어내요 */
export function printProgress(tau, T) {
  const x = clamp(tau / T, 0, 1);
  const steps = Math.max(8, Math.round(T * 26));
  const step = Math.floor(x * steps) / steps;
  const within = x * steps - Math.floor(x * steps);
  return x >= 1 ? 1 : step + ease(clamp(within * 2.2, 0, 1)) / steps;
}
/**
 * @param {{ el: HTMLElement, front: HTMLCanvasElement, back: HTMLCanvasElement, state: { at: number }, bake?: boolean }} o
 */
/** 영수증 3D 길이(ms): 길수록 출력이 오래 걸려요 */
export const receiptMs = (height) => Math.round((clamp(height / 240, 0.9, 1.8) + 0.18 + 0.55 + 0.1) * 1000);
export const receiptPrint = ({ el, front, back, state, bake = false }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 20, 0.45);
  const geo = new THREE.PlaneGeometry(1, 1, 4, 90);
  const flat = Float32Array.from(geo.attributes.position.array);
  const texF = textureOf(THREE, front), texB = textureOf(THREE, back);
  const faceF = new THREE.Mesh(geo, paperShine(THREE, texF, THREE.FrontSide));
  const faceB = new THREE.Mesh(geo, paperShine(THREE, texB, THREE.BackSide));
  // 출력구 입술: 종이가 이 아래에서 나와요
  const lipMat = new THREE.MeshPhongMaterial({ color: colorOf(THREE, tools, '--color-gl-metal-dark'), shininess: 40, specular: new THREE.Color(0.2, 0.2, 0.2), transparent: true });
  const lip = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), lipMat);
  const r0 = layoutRect(el);
  const ground = bake ? null : groundShadow(THREE, r0, 8, '--color-paper-receipt-shadow');
  if (ground) stage.scene.add(ground.mesh);
  stage.scene.add(faceF, faceB, lip);
  lip.visible = !bake;
  const T = clamp(r0.height / 240, 0.9, 1.8);
  const TEAR = T + 0.18, FALL = 0.55;
  return {
    scene: stage.scene, camera: stage.camera,
    still: () => bake || since(state.at) > TEAR + FALL + 0.1,
    update(t, dt, w, h, k, view) {
      const rect = bake ? { left: 0, top: 0, width: w, height: h } : layoutRect(el);
      const P = stage.place(bake ? rect : view, rect);
      const tau = bake ? 99 : since(state.at);
      const p = printProgress(tau, T);
      // 뜯는 순간 살짝 위로 당겨지고, 말려 있던 종이가 내려앉으며 끝만 조금 말린 채 남아요
      const tear = clamp((tau - TEAR) / FALL, 0, 1);
      const settle = 1 - Math.pow(1 - tear, 2);
      const curl = bake ? 0.035 : 0.035 + (0.2 - 0.035) * (1 - settle) + (tear > 0 ? 0.03 * Math.sin(tear * Math.PI * 3) * (1 - tear) : 0);
      const tug = tau > TEAR ? Math.sin(clamp((tau - TEAR) / 0.18, 0, 1) * Math.PI) * 3 * P.s : 0;
      const slot = P.y - P.h / 2;
      const pos = geo.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        const fx = flat[i], fy = flat[i + 1];
        const u = fy + 0.5; // 0 아래 → 1 위 (제목)
        const above = (u - (1 - p)) * P.h; // 출력구에서 나온 길이
        if (above < 0) { pos[i] = fx * P.w; pos[i + 1] = slot; pos[i + 2] = -0.01; continue; }
        // 나온 쪽 끝일수록 둥글게 들려요 (감열지가 말리는 결)
        const s = above / P.h;
        const lift = curl * P.h * Math.pow(s / Math.max(p, 1e-3), 2.4) * (0.5 + 0.5 * p);
        // 다 내려앉은 뒤엔 아래쪽 뜯긴 끝도 살짝 들려요
        const tail = bake || tear > 0 ? curl * 0.5 * P.h * Math.pow(1 - u, 6) : 0;
        pos[i] = fx * P.w; pos[i + 1] = slot + above + tug; pos[i + 2] = lift + tail;
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      for (const m of [faceF, faceB]) m.position.set(P.x, 0, 0);
      lip.position.set(P.x, slot - 5 * P.s, 4 * P.s);
      lip.scale.set(P.w * 1.16, 14 * P.s, 8 * P.s);
      lipMat.opacity = 1 - clamp((tau - TEAR) / 0.3, 0, 1);
      if (ground) {
        const len = p * P.h;
        ground.place(P.x, slot + len / 2 + tug, P.w, len, curl * P.h * 0.5, P.s, 0, Math.min(1, p * 3));
      }
    },
    dispose() { texF.dispose(); texB.dispose(); ground?.tex.dispose(); },
  };
};

/* ───────── 티켓: 빳빳한 코팅 종이가 떨어져 반짝이고, 아래 꼬리표가 절취선을 따라 뜯겨 나가요 ───────── */
/** CSS linear-gradient(각도)처럼 그리기용 시작·끝 점 */
export function gradientLine(w, h, deg) {
  const a = deg * Math.PI / 180;
  const dx = Math.sin(a), dy = -Math.cos(a);
  const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
  return [w / 2 - dx * half, h / 2 - dy * half, w / 2 + dx * half, h / 2 + dy * half];
}
/** 티켓 바탕(강조색 → 어두운 강조색) */
export function ticketPaint(g, w, h) {
  g.fillStyle = cssVar('--color-accent');
  g.fillRect(0, 0, w, h);
  const grad = g.createLinearGradient(...gradientLine(w, h, 120));
  grad.addColorStop(0, 'transparent');
  grad.addColorStop(1, cssVar('--mask-solid'));
  g.save(); g.globalAlpha = 0.4; g.fillStyle = grad; g.fillRect(0, 0, w, h); g.restore();
}
/** 양옆 반원 홈 (CSS ::before/::after) */
export function notchEdges(canvas, cssWidth, cssHeight) {
  const g = canvas.getContext('2d');
  const k = canvas.width / Math.max(1, cssWidth);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-out';
  for (const x of [0, canvas.width]) { g.beginPath(); g.arc(x, (cssHeight / 2) * k, 11 * k, 0, Math.PI * 2); g.fill(); }
  g.restore();
  return canvas;
}
/** 뜯겨 나갈 꼬리표 그림: 티켓과 같은 바탕 + 위쪽 절취선 구멍 */
export function ticketStub(width, height, scale) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(width * scale); c.height = Math.ceil(height * scale);
  const g = c.getContext('2d');
  g.scale(scale, scale);
  g.save(); g.beginPath();
  if (g.roundRect) g.roundRect(0, 0, width, height, [0, 0, 14, 14]); else g.rect(0, 0, width, height);
  g.clip();
  ticketPaint(g, width, height);
  g.restore();
  g.globalCompositeOperation = 'destination-out';
  for (let x = 6; x < width; x += 9) { g.beginPath(); g.arc(x, 0, 2.2, 0, Math.PI * 2); g.fill(); }
  // 꼬리표 가운데 옅은 띠 (찍힌 무늬 대신 줄 두 개)
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 0.35; g.fillStyle = cssVar('--color-on-accent');
  g.fillRect(16, height * 0.45, width - 32, 1.5); g.fillRect(16, height * 0.62, (width - 32) * 0.6, 1.5);
  return c;
}
/**
 * @param {{ el: HTMLElement, front: HTMLCanvasElement, back: HTMLCanvasElement, stub: HTMLCanvasElement, stubHeight: number, stubSide?: 'right', frontOnly?: boolean, state: { at: number } }} o
 */
export const ticketDrop = ({ el, front, back, stub, stubHeight, stubSide, frontOnly, state }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 20, 0.45);
  const glossy = (map, side) => new THREE.MeshPhongMaterial({ map, side, transparent: true, alphaTest: 0.5, shininess: frontOnly ? 19 : 70, specular: frontOnly ? new THREE.Color(.07,.07,.07) : new THREE.Color(.32,.32,.32) });
  const SEG = 16;
  const geo = new THREE.PlaneGeometry(1, 1, SEG, 4);
  const flat = Float32Array.from(geo.attributes.position.array);
  const texF = textureOf(THREE, front), texB = textureOf(THREE, back), texS = textureOf(THREE, stub);
  const card = new THREE.Group();
  card.add(new THREE.Mesh(geo, glossy(texF, THREE.FrontSide)), new THREE.Mesh(geo, glossy(texB, THREE.BackSide)));
  const stubMat = glossy(texS, THREE.DoubleSide);
  const stubMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), stubMat);
  const pivot = new THREE.Group(); // 꼬리표 왼쪽 위 모서리 (절취선 왼쪽 끝)
  pivot.add(stubMesh);
  card.add(pivot);
  const r0 = layoutRect(el);
  const ground = groundShadow(THREE, { width: r0.width + (stubSide === 'right' ? stubHeight : 0),
    height: r0.height + (stubSide === 'right' ? 0 : stubHeight) }, 10, '--color-paper-letter-shadow');
  stage.scene.add(ground.mesh, card);
  const LAND = 0.5, TEAR = 0.82, GONE = 1.5;
  return {
    scene: stage.scene, camera: stage.camera,
    still: () => since(state.at) > GONE + 0.1,
    update(t, dt, w, h, k, view) {
      const rect = layoutRect(el);
      const P = stage.place(view, rect);
      const tau = since(state.at);
      const e = 1 - Math.pow(1 - clamp(tau / LAND, 0, 1), 2.4);
      const bounce = tau > LAND ? Math.exp(-(tau - LAND) * 9) * Math.sin((tau - LAND) * 30) * 0.012 : 0;
      // 빳빳해서 떨어지는 동안만 아주 살짝 휘어요
      const arch = frontOnly ? 0 : (1 - e) * 0.05 + bounce;
      const pos = geo.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        const fx = flat[i];
        pos[i] = fx * P.w; pos[i + 1] = flat[i + 1] * P.h; pos[i + 2] = arch * P.w * (0.25 - fx * fx);
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
      const lift = (1 - e) * 0.45 * P.h;
      card.position.set(P.x - (1 - e) * 0.08 * P.w, P.y + (1 - e) * 0.12 * P.h, lift);
      if (frontOnly) card.rotation.set(0,0,0);
      else card.rotation.set((1 - e) * 0.35, (1 - e) * -0.25, (1 - e) * 9 * Math.PI / 180);
      // 꼬리표: 오른쪽부터 찢어져 왼쪽 끝을 축으로 돌며 떨어지고, 사라져요
      const SH = stubHeight * P.s;
      const q = clamp((tau - TEAR) / (GONE - TEAR), 0, 1);
      const qe = q * q;
      if (stubSide === 'right') {
        pivot.position.set(P.w / 2 + qe * 0.18 * P.w, P.h / 2 - qe * 0.34 * P.h, qe * 0.10 * P.h);
        pivot.rotation.set(qe * 0.4, -qe * 0.68, -qe * 0.47);
        stubMesh.position.set(SH / 2 + P.s, -P.h / 2, 0);
        stubMesh.scale.set(SH, P.h, 1);
      } else {
        pivot.position.set(-P.w / 2, -P.h / 2 - qe * 0.35 * P.h, qe * 0.12 * P.h);
        pivot.rotation.set(qe * 0.9, 0, -qe * 0.85);
        stubMesh.position.set(P.w / 2, -SH / 2 - 1 * P.s, 0);
        stubMesh.scale.set(P.w, SH, 1);
      }
      stubMat.opacity = 1 - clamp((q - 0.55) / 0.45, 0, 1);
      stubMat.alphaTest = stubMat.opacity < 1 ? 0 : 0.5;
      const extra = SH * (1 - clamp(q * 2, 0, 1));
      const totalH = P.h + (stubSide === 'right' ? 0 : extra);
      const totalW = P.w + (stubSide === 'right' ? extra : 0);
      ground.place(card.position.x + (totalW - P.w) / 2, P.y + (P.h - totalH) / 2, totalW, totalH, lift + 2 * P.s, P.s, card.rotation.z);
    },
    dispose() { texF.dispose(); texB.dispose(); texS.dispose(); ground.tex.dispose(); },
  };
};

/* ───────── 사진: 던져진 사진이 미끄러져 멈추고, 폴라로이드는 그 자리에서 서서히 상이 떠올라요 ───────── */
/** 현상 덮개: 처음엔 탁한 잿빛, 시간이 지나며 색이 돌아와요 (dev 0 → 1) */
export function developOver(g, rect, dev) {
  if (dev >= 1) return;
  g.save();
  g.beginPath(); g.rect(rect.x, rect.y, rect.w, rect.h); g.clip();
  // 색이 먼저 빠졌다가 (잿빛) 나중에 돌아와요
  g.globalCompositeOperation = 'saturation';
  g.globalAlpha = clamp(1 - dev * 1.15, 0, 1);
  g.fillStyle = cssVar('--color-gl-neutral');
  g.fillRect(rect.x, rect.y, rect.w, rect.h);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = Math.pow(1 - dev, 1.4);
  g.fillStyle = cssVar('--color-photo-develop');
  g.fillRect(rect.x, rect.y, rect.w, rect.h);
  g.restore();
}
/**
 * @param {{ el: HTMLElement, front: HTMLCanvasElement, back: HTMLCanvasElement, pic: { x: number, y: number, w: number, h: number }, film: boolean, state: { at: number } }} o
 * pic: 사진 칸 자리 (front 그림의 픽셀)
 */
export const photoDrop = ({ el, front, back, pic, film, state }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 20, 0.45);
  // 현상되는 동안 그림을 매 프레임 다시 그려요
  const live = document.createElement('canvas');
  live.width = front.width; live.height = front.height;
  const lg = live.getContext('2d');
  const paint = (dev) => { lg.clearRect(0, 0, live.width, live.height); lg.drawImage(front, 0, 0); if (!film) developOver(lg, pic, dev); };
  paint(0);
  // 광택: 사진 칸만 번들거려요 (폴라로이드 테두리는 무광, 필름은 전체가 번들)
  const spec = document.createElement('canvas');
  spec.width = 64; spec.height = Math.max(8, Math.round(64 * front.height / front.width));
  const sg = spec.getContext('2d');
  sg.fillStyle = cssVar('--color-gl-neutral'); sg.fillRect(0, 0, spec.width, spec.height);
  sg.fillStyle = 'white';
  const kx = spec.width / front.width, ky = spec.height / front.height;
  if (film) sg.fillRect(0, 0, spec.width, spec.height); else sg.fillRect(pic.x * kx, pic.y * ky, pic.w * kx, pic.h * ky);
  const texF = textureOf(THREE, live), texB = textureOf(THREE, back), texS = new THREE.CanvasTexture(spec);
  const SEG = 20;
  const geo = new THREE.PlaneGeometry(1, 1, SEG, film ? 4 : SEG);
  const flat = Float32Array.from(geo.attributes.position.array);
  const faceF = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ map: texF, specularMap: texS, transparent: true, alphaTest: 0.5, shininess: 90, specular: new THREE.Color(0.55, 0.55, 0.55) }));
  const faceB = new THREE.Mesh(geo, paperShine(THREE, texB, THREE.BackSide));
  const card = new THREE.Group();
  card.add(faceF, faceB);
  const r0 = layoutRect(el);
  const ground = groundShadow(THREE, r0, 12, film ? '--color-paper-shadow' : '--color-photo-frame-shadow');
  stage.scene.add(ground.mesh, card);
  const tilt = tiltOf(el);
  const FALL = 0.48, SLIDE = 0.42, DEV0 = 0.6, DEV = 2.6;
  const end = film ? FALL + SLIDE + 0.2 : DEV0 + DEV;
  let developed = film ? 1 : 0;
  return {
    scene: stage.scene, camera: stage.camera,
    still: () => since(state.at) > end + 0.05,
    update(t, dt, w, h, k, view) {
      const rect = layoutRect(el);
      const P = stage.place(view, rect);
      const tau = since(state.at);
      const e = 1 - Math.pow(1 - clamp(tau / FALL, 0, 1), 2);
      // 닿은 뒤 미끄러지며 멈춰요
      const s = 1 - ease(clamp((tau - FALL * 0.6) / SLIDE, 0, 1));
      const hop = tau > FALL ? Math.exp(-(tau - FALL) * 14) * Math.abs(Math.sin((tau - FALL) * 22)) * 0.04 * P.h : 0;
      // 필름은 길이 방향으로 둥글게 말려 있다가 펴져요
      const curl = film ? 0.03 + 0.1 * (1 - e) : 0.02 * (1 - e);
      const pos = geo.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        const fx = flat[i], fy = flat[i + 1];
        pos[i] = fx * P.w; pos[i + 1] = fy * P.h;
        pos[i + 2] = film ? curl * P.w * (0.25 - fx * fx) * 1.2 : curl * P.w * (0.5 - fx * fx - fy * fy);
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
      const lift = (1 - e) * 0.55 * P.h + hop;
      card.position.set(P.x + (0.22 * (1 - e) + 0.05 * s) * P.w, P.y + (0.1 * (1 - e) + 0.03 * s) * P.h, lift);
      card.rotation.set((1 - e) * -0.3 + 0.04 * s * Math.sin(tau * 18), (1 - e) * 0.4, -(tilt + 16 * (1 - e) + 4 * s) * Math.PI / 180);
      ground.place(card.position.x, card.position.y, P.w, P.h, lift + 2 * P.s, P.s, card.rotation.z);
      if (!film) {
        const dev = ease(clamp((tau - DEV0) / DEV, 0, 1));
        if (dev !== developed) { developed = dev; paint(dev); texF.needsUpdate = true; }
      }
    },
    dispose() { texF.dispose(); texB.dispose(); texS.dispose(); ground.tex.dispose(); },
  };
};

/* ───────── 달력: 어제 장이 아래 모서리부터 들려 위쪽에서 뜯겨 날아가요 ───────── */
const WEEK = '일월화수목금토';
/**
 * 어제 장에 쓸 글: 날짜는 하루 앞, 요일도 하루 앞, D-day는 하루 더 (모르는 모양이면 빈칸)
 * @param {{ date?: string, weekday?: string, text?: string }} block
 */
export function previousPage(block) {
  const date = String(block.date ?? '');
  const m = date.match(/(\d+)(\s*일)(?!.*\d+\s*일)/);
  const prevDate = date.trim() === '오늘' ? '어제'
    : m && Number(m[1]) > 1 ? date.slice(0, m.index) + (Number(m[1]) - 1) + date.slice(m.index + m[1].length) : '';
  const wd = String(block.weekday ?? '');
  const wi = wd.length === 1 ? WEEK.indexOf(wd) : -1;
  const prevWeekday = wi >= 0 ? WEEK[(wi + 6) % 7] : '';
  const text = String(block.text ?? '');
  const d = text.match(/^D-(\d+)$/i);
  const prevText = d ? `D-${Number(d[1]) + 1}` : '';
  return { date: prevDate, weekday: prevWeekday, text: prevText };
}
/**
 * @param {{ el: HTMLElement, front: HTMLCanvasElement, back: HTMLCanvasElement, under: HTMLCanvasElement, state: { at: number } }} o
 */
export const calendarTear = ({ el, front, back, under, state }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 18, 0.45);
  const texF = textureOf(THREE, front), texB = textureOf(THREE, back), texU = textureOf(THREE, under);
  const base = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), underMaterial(THREE, texU));
  const U = base.material.uniforms;
  const geo = new THREE.PlaneGeometry(1, 1, 30, 30);
  const flat = Float32Array.from(geo.attributes.position.array);
  const matF = paperShine(THREE, texF, THREE.FrontSide), matB = paperShine(THREE, texB, THREE.BackSide);
  const leaf = new THREE.Group();
  leaf.add(new THREE.Mesh(geo, matF), new THREE.Mesh(geo, matB));
  stage.scene.add(base, leaf);
  const PEEL = 0.5, FLY = 0.55;
  return {
    scene: stage.scene, camera: stage.camera,
    still: () => since(state.at) > PEEL + FLY + 0.05,
    update(t, dt, w, h, k, view) {
      const P = stage.place(view, el.getBoundingClientRect());
      const tau = since(state.at);
      // 들리기: 아래 오른쪽 모서리부터 말려 올라가요 (책장 넘기기와 같은 원통 말림, 위쪽이 철한 곳)
      const q = 0.42 * ease(clamp(tau / PEEL, 0, 1));
      const L = P.h, B = P.w;
      const K = curlAt(q, L, B, { stiff: false });
      const pos = geo.attributes.position.array;
      for (let i = 0; i < pos.length; i += 3) {
        const x = flat[i] * P.w, y = flat[i + 1] * P.h;
        // 위쪽 철한 곳 기준 좌표: a = 철한 곳 → 아래 끝, b = 철한 곳을 따라
        const [a2, b2, z] = curlPoint(-y, x, K, L);
        pos[i] = b2; pos[i + 1] = -a2; pos[i + 2] = z + 0.002;
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      // 뜯기기: 다 들린 뒤 위로 홱 날아가며 돌고 사라져요
      const f = clamp((tau - PEEL) / FLY, 0, 1);
      const fe = f * f;
      leaf.position.set(P.x + fe * 0.35 * P.w, P.y + fe * 0.9 * P.h, fe * 0.6 * P.h);
      leaf.rotation.set(-fe * 0.6, fe * 0.3, -fe * 0.5);
      matF.opacity = matB.opacity = 1 - clamp((f - 0.45) / 0.55, 0, 1);
      base.position.set(P.x, P.y, 0); base.scale.set(P.w, P.h, 1);
      U.uSize.value.set(P.w, P.h); U.uL.value = L;
      U.uN.value.set(K.ny, -K.nx);
      U.uC.value = K.c; U.uR.value = K.R; U.uK.value = 0.38 * Math.sin(Math.PI * q / 0.42 * 0.5) * (1 - f);
    },
    dispose() { texF.dispose(); texB.dispose(); texU.dispose(); },
  };
};

/* ───────── 문서: 서류철 표지가 열리며 안의 문서가 드러나요 ───────── */
/**
 * 서류철 겉표지 그림: 마닐라 표지 + 가운데 이름표 (+ 보고서면 붉은 대외비 도장)
 * @param {number} width @param {number} height @param {number} scale @param {{ label: string, stamp?: string, font: string }} o
 */
export function folderCover(width, height, scale, { label, stamp = '', font }) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(width * scale); c.height = Math.ceil(height * scale);
  const g = c.getContext('2d');
  g.scale(scale, scale);
  const round = (x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };
  g.fillStyle = cssVar('--color-paper-folder');
  round(0, 0, width, height, 6); g.fill();
  // 표지 결: 아주 옅은 가로 섬유
  g.save(); round(0, 0, width, height, 6); g.clip();
  g.fillStyle = cssVar('--color-paper-folder-edge');
  for (let i = 0; i < height / 3; i++) { g.globalAlpha = 0.04 + Math.random() * 0.05; g.fillRect(0, Math.random() * height, width, 0.6 + Math.random()); }
  g.globalAlpha = 1;
  // 접는 금 (왼쪽 가장자리 따라 두 줄)
  g.globalAlpha = 0.35; g.fillRect(10, 0, 1, height); g.fillRect(14, 0, 1, height);
  g.restore();
  // 이름표
  const lw = Math.min(width * 0.62, 260), lh = 46, lx = (width - lw) / 2, ly = Math.min(height * 0.28, 90);
  g.globalAlpha = 1;
  g.fillStyle = cssVar('--color-paper-folder-label');
  round(lx, ly, lw, lh, 3); g.fill();
  g.strokeStyle = cssVar('--color-paper-folder-edge'); g.lineWidth = 1; round(lx + 4, ly + 4, lw - 8, lh - 8, 2); g.stroke();
  g.fillStyle = cssVar('--color-paper-document-text');
  g.font = `900 15px ${font}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(label, width / 2, ly + lh / 2, lw - 20);
  if (stamp) {
    g.save();
    g.translate(width / 2 + lw * 0.32, ly + lh + 30); g.rotate(-8 * Math.PI / 180);
    g.strokeStyle = g.fillStyle = cssVar('--color-paper-document-label-text');
    g.globalAlpha = 0.85; g.lineWidth = 2.5;
    g.font = `900 14px ${font}`;
    const sw = g.measureText(stamp).width + 18;
    round(-sw / 2, -13, sw, 26, 4); g.stroke();
    g.fillText(stamp, 0, 1);
    g.restore();
  }
  return c;
}
/** 서류철 안쪽 면 (표지가 넘어가면 보이는 쪽) */
export function folderInside(width, height, scale) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(width * scale); c.height = Math.ceil(height * scale);
  const g = c.getContext('2d');
  g.scale(scale, scale);
  g.fillStyle = cssVar('--color-paper-folder-in');
  g.beginPath(); if (g.roundRect) g.roundRect(0, 0, width, height, 6); else g.rect(0, 0, width, height); g.fill();
  return c;
}
