// 3D 7단계: 운명 뽑기 카드 · 노래 턴테이블
// 원래 DOM이 단추·결과·읽어 주기를 그대로 맡고, three.js는 그 위에 진짜 물건처럼 그려요. 못 쓰면 원래 CSS 모습.
// 색은 전부 토큰(tokens.css)에서 읽어요.
import { clamp, cssVar, paperStage, textureOf, softShadow, colorOf } from './paper3d.js?v=fxs2';
import { roundedBox } from './props3d.js?v=fxs2';

const since = (at) => (performance.now() - at) / 1000;
const smooth = (x) => { const e = clamp(x, 0, 1); return e * e * (3 - 2 * e); };
const outBack = (x) => { const e = clamp(x, 0, 1) - 1; return 1 + 2.2 * e * e * e + 1.2 * e * e; };

/* ───────── 운명 뽑기: 금박 테두리 카드가 섞이며 깔리고, 고른 카드가 들려 뒤집혀요 ───────── */
function starPath(g, x, y, r) {
  // 네 갈래 반짝이 별 (✦ 모양을 직접 그려요: 글꼴 이모지 없이)
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const rr = i % 2 ? r * 0.28 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
}
function cardBack() {
  const W = 256, H = 362;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, cssVar('--color-fate-back-1')); grad.addColorStop(1, cssVar('--color-fate-back-2'));
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  const gold = cssVar('--color-fate-gold');
  // 마름모 무늬
  g.strokeStyle = gold; g.globalAlpha = 0.16; g.lineWidth = 1;
  for (let k = -H; k < W + H; k += 18) {
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k + H, H); g.stroke();
    g.beginPath(); g.moveTo(k, H); g.lineTo(k + H, 0); g.stroke();
  }
  g.globalAlpha = 1;
  // 금박 두 줄 테두리
  g.lineWidth = 6; g.strokeRect(12, 12, W - 24, H - 24);
  g.lineWidth = 2; g.strokeRect(24, 24, W - 48, H - 48);
  // 가운데 큰 별 + 둘레 원
  g.fillStyle = gold;
  starPath(g, W / 2, H / 2, 46); g.fill();
  g.lineWidth = 2; g.beginPath(); g.arc(W / 2, H / 2, 70, 0, Math.PI * 2); g.stroke();
  for (const [x, y] of [[40, 40], [W - 40, 40], [40, H - 40], [W - 40, H - 40]]) { starPath(g, x, y, 11); g.fill(); }
  return c;
}
function cardFace(text, font, aspect) {
  const W = 300, H = Math.round(300 / aspect);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = cssVar('--color-surface'); g.fillRect(0, 0, W, H);
  g.strokeStyle = cssVar('--color-fate-gold'); g.lineWidth = 6; g.strokeRect(9, 9, W - 18, H - 18);
  g.fillStyle = cssVar('--color-text');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // 줄바꿈: 칸에 맞게 글자 단위로
  let size = 44;
  const fit = () => {
    g.font = `800 ${size}px ${font}`;
    // 띄어쓰기 단위로 줄을 바꾸고, 한 낱말이 칸보다 길 때만 글자 단위로 잘라요
    const lines = [];
    let line = '';
    const room = W - 50;
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (g.measureText(next).width <= room) { line = next; continue; }
      if (line) lines.push(line);
      line = '';
      for (const ch of word) {
        if (g.measureText(line + ch).width > room && line) { lines.push(line); line = ch; } else line += ch;
      }
    }
    if (line) lines.push(line);
    return lines;
  };
  let lines = fit();
  while (lines.length * size * 1.35 > H - 50 && size > 16) { size -= 3; lines = fit(); }
  lines.forEach((ln, i) => g.fillText(ln, W / 2, H / 2 + (i - (lines.length - 1) / 2) * size * 1.35));
  return c;
}

/**
 * @param {{ cards: HTMLElement[], state: { intro: number, pick: number, at: number, face: string|null } }} o
 * state.pick: 고른 DOM 카드 번호(-1이면 아직), state.face: 결과 글
 */
export const fateCards = ({ cards, state }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 24, 0.42);
  const backTex = textureOf(THREE, cardBack());
  const edge = new THREE.MeshPhongMaterial({ color: colorOf(THREE, tools, '--color-fate-gold'), shininess: 80 });
  const geo = roundedBox(THREE, 1, 1, 0.024, 0.07, 4);
  const n = cards.length;
  // 섞기: 카드 j가 [가운데 더미 → 깔린 자리 → 바뀐 자리]로 움직여요 (마지막에 양 끝 두 장이 자리를 바꿔요)
  const perm = cards.map((_, j) => j);
  if (n >= 2) { perm[0] = n - 1; perm[n - 1] = 0; }
  const items = cards.map((_, j) => {
    const back = new THREE.MeshPhongMaterial({ map: backTex, shininess: 50, specular: new THREE.Color(0.35, 0.3, 0.2), transparent: true });
    const face = new THREE.MeshBasicMaterial({ color: colorOf(THREE, tools, '--color-surface'), transparent: true }); // 결과 면은 조명 없이 또렷하게
    const mats = [edge, edge, edge, edge, back, face];
    const m = new THREE.Mesh(geo, mats);
    const shadow = softShadow(THREE);
    stage.scene.add(shadow, m);
    return { m, back, face, shadow, j, faceSet: false };
  });
  const slotOf = (j) => perm[j];
  let done = false;
  return {
    scene: stage.scene, camera: stage.camera,
    still: () => done,
    update(t, dt, w, h, k, view) {
      const rects = cards.map((c) => c.getBoundingClientRect());
      const Ps = rects.map((r) => stage.place(view, r));
      const mid = Ps.reduce((a, P) => ({ x: a.x + P.x / n, y: a.y + P.y / n }), { x: 0, y: 0 });
      const ti = since(state.intro);
      const picked = state.pick >= 0;
      const tp = picked ? since(state.at) : 0;
      for (const it of items) {
        const slot = slotOf(it.j);
        const P = Ps[slot];
        // 섞기
        const deal = smooth((ti - it.j * 0.08) / 0.45);
        const swap = smooth((ti - 0.7) / 0.5);
        const from = Ps[it.j], to = P;
        let x = mid.x + (from.x - mid.x) * deal, y = mid.y + (from.y - mid.y) * deal - (1 - deal) * it.j * P.h * 0.02;
        x += (to.x - from.x) * swap; y += (to.y - from.y) * swap;
        const arc = Math.sin(Math.PI * swap) * (it.j === 0 ? 1 : it.j === n - 1 ? -1 : 0);
        let z = (1 - deal) * it.j * 0.004 + Math.abs(arc) * P.h * 0.35 + Math.sin(Math.PI * deal) * P.h * 0.2;
        y += arc * P.h * 0.25;
        let sx = P.w, sy = P.h, rotY = 0, rotZ = (1 - deal) * (it.j - (n - 1) / 2) * 0.12 + arc * 0.15, alpha = 1;
        // 살짝 숨 쉬듯 떠 있어요
        z += Math.sin(t * 1.6 + it.j * 1.3) * P.h * 0.012;
        if (picked) {
          if (slot === state.pick) {
            if (!it.faceSet && state.face !== null) {
              const tex = textureOf(THREE, cardFace(state.face, getComputedStyle(cards[slot]).fontFamily || 'sans-serif', Math.max(0.5, rects[slot].width / rects[slot].height)));
              it.face.map = tex; it.face.color.setRGB(1, 1, 1); it.face.needsUpdate = true; it.faceSet = true;
            }
            const lift = Math.sin(Math.PI * clamp(tp / 0.75, 0, 1));
            z += lift * P.h * 0.45;
            const s = 1 + lift * 0.12;
            sx *= s; sy *= s;
            rotY = Math.PI * smooth((tp - 0.1) / 0.5);
            rotZ = lift * 0.06;
          } else {
            const fall = smooth(tp / 0.4);
            alpha = 1 - 0.75 * fall;
            y -= fall * P.h * 0.04;
          }
        }
        it.m.position.set(x, y, z);
        it.m.scale.set(sx, sy, P.w);
        it.m.rotation.set(-0.08, rotY, rotZ);
        it.back.opacity = alpha; it.face.opacity = alpha;
        it.shadow.position.set(x + P.w * 0.08 + z * 0.3, y - P.h * 0.06 - z * 0.4, -0.02);
        it.shadow.scale.set(sx * 1.25, sy * 1.15, 1);
        it.shadow.material.opacity = alpha * (0.85 - clamp(z / P.h, 0, 0.5));
      }
      done = picked && tp > 0.9;
    },
    dispose() { backTex.dispose(); geo.dispose(); for (const it of items) it.face.map?.dispose(); },
  };
};

/* ───────── 노래: 나무 턴테이블. 바늘이 판 위로 넘어와 내려앉고, 판이 돌아가요 ───────── */
function woodTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = cssVar('--color-turntable-wood-1'); g.fillRect(0, 0, 512, 256);
  g.strokeStyle = cssVar('--color-turntable-wood-2');
  for (let i = 0; i < 46; i++) {
    g.globalAlpha = 0.15 + ((i * 37) % 10) / 30;
    g.lineWidth = 1 + ((i * 13) % 3);
    const y0 = (i * 5.6) % 256;
    g.beginPath();
    for (let x = 0; x <= 512; x += 16) g.lineTo(x, y0 + Math.sin(x / 60 + i) * 3 + Math.sin(x / 23 + i * 2) * 1.2);
    g.stroke();
  }
  g.globalAlpha = 1;
  return c;
}
function vinylTexture(title) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const r = S / 2;
  g.fillStyle = cssVar('--color-turntable-vinyl');
  g.beginPath(); g.arc(r, r, r, 0, Math.PI * 2); g.fill();
  // 소리골
  g.strokeStyle = cssVar('--color-turntable-groove');
  for (let rr = r * 0.36; rr < r * 0.97; rr += 2.2) {
    g.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(rr * 0.21));
    g.lineWidth = 0.9;
    g.beginPath(); g.arc(r, r, rr, 0, Math.PI * 2); g.stroke();
  }
  // 곡 사이 빈 띠
  g.globalAlpha = 1; g.lineWidth = 3; g.strokeStyle = cssVar('--color-turntable-vinyl');
  for (const f of [0.55, 0.72, 0.86]) { g.beginPath(); g.arc(r, r, r * f, 0, Math.PI * 2); g.stroke(); }
  // 가운데 라벨
  g.fillStyle = cssVar('--color-accent');
  g.beginPath(); g.arc(r, r, r * 0.32, 0, Math.PI * 2); g.fill();
  g.fillStyle = cssVar('--color-on-accent') || 'white';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${Math.round(r * 0.075)}px sans-serif`;
  g.fillText(String(title ?? '').slice(0, 14), r, r - r * 0.12);
  g.font = `600 ${Math.round(r * 0.05)}px sans-serif`;
  g.fillText('33⅓', r, r + r * 0.14);
  g.fillStyle = cssVar('--color-turntable-metal');
  g.beginPath(); g.arc(r, r, r * 0.025, 0, Math.PI * 2); g.fill();
  return c;
}

/**
 * @param {{ deck: HTMLElement, title: string, state: { at: number } }} o
 */
export const turntable = ({ deck, title, state }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 26, 0.5);
  const woodTex = textureOf(THREE, woodTexture());
  const vinylTex = textureOf(THREE, vinylTexture(title));
  const metal = new THREE.MeshPhongMaterial({ color: colorOf(THREE, tools, '--color-turntable-metal'), shininess: 90, specular: new THREE.Color(0.6, 0.6, 0.6) });
  const dark = new THREE.MeshPhongMaterial({ color: colorOf(THREE, tools, '--color-turntable-vinyl'), shininess: 30 });
  const top = new THREE.MeshPhongMaterial({ map: woodTex, shininess: 25 });
  const group = new THREE.Group();
  // 받침 (나무)
  const plinth = new THREE.Mesh(roundedBox(THREE, 1.6, 1.12, 0.14, 0.05, 4), top);
  plinth.position.z = -0.07;
  // 회전판 + 판
  const platter = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.04, 64), metal);
  platter.rotation.x = Math.PI / 2;
  platter.position.set(-0.22, 0, 0.02);
  const discGeo = new THREE.CylinderGeometry(0.44, 0.44, 0.012, 96);
  const disc = new THREE.Mesh(discGeo, [dark, new THREE.MeshPhongMaterial({ map: vinylTex, shininess: 120, specular: new THREE.Color(0.5, 0.5, 0.55) }), dark]);
  disc.rotation.x = Math.PI / 2;
  const spin = new THREE.Group(); // z축으로 돌아요
  spin.position.set(-0.22, 0, 0.047);
  spin.add(disc);
  // 바늘 팔: 오른쪽 위 받침을 축으로 돌아 판 위로
  const pivot = new THREE.Group();
  pivot.position.set(0.55, 0.36, 0.09);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.07, 32), metal);
  base.rotation.x = Math.PI / 2;
  const lift = new THREE.Group(); // 내려앉기 (x축으로 살짝 기울기)
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.72, 16), metal);
  arm.position.set(0, -0.36, 0.04);
  const head = new THREE.Mesh(roundedBox(THREE, 0.07, 0.12, 0.03, 0.01, 2), dark);
  head.position.set(0, -0.74, 0.03);
  const weight = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.09, 24), dark);
  weight.position.set(0, 0.07, 0.04);
  lift.add(arm, head, weight);
  pivot.add(base, lift);
  // 전원 불빛·손잡이
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.018, 16), new THREE.MeshBasicMaterial({ color: colorOf(THREE, tools, '--color-turntable-led') }));
  led.position.set(0.66, -0.44, 0.002);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 24), metal);
  knob.rotation.x = Math.PI / 2;
  knob.position.set(0.5, -0.42, 0.02);
  group.add(plinth, platter, spin, pivot, led, knob);
  const shadow = softShadow(THREE);
  stage.scene.add(shadow, group);
  let angle = 0, speed = 0, lastT = -1;
  return {
    scene: stage.scene, camera: stage.camera,
    // 화면 밖이면 그리지 않아요 (배터리)
    still: () => { const r = deck.getBoundingClientRect(); return r.bottom < 0 || r.top > innerHeight || (since(state.at) > 12 && speed < 0.01); },
    update(t, dt0, w, h, k, view) {
      const dt = lastT < 0 ? 0 : Math.min(0.05, t - lastT);
      lastT = t;
      const r = deck.getBoundingClientRect();
      const P = stage.place(view, r);
      const S = Math.min(P.w / 1.75, P.h / 1.0);
      group.position.set(P.x, P.y + S * 0.03, 0);
      group.scale.setScalar(S);
      group.rotation.set(-0.72, 0, 0); // 위가 뒤로 기울어 윗면이 보여요
      const tt = since(state.at);
      // 바늘: 0.2~1.0초 판 위로, 1.0~1.3초 내려앉기
      // 재생 막대(8초)가 끝나면 바늘이 들려 제자리로 돌아가고 판이 서서히 멈춰요
      const swing = smooth((tt - 0.2) / 0.8) * (1 - smooth((tt - 8.6) / 0.8));
      const inward = smooth((tt - 1.0) / 7.6);
      pivot.rotation.z = 0.06 - swing * (0.64 + inward * 0.14);
      lift.rotation.x = 0.12 * (1 - smooth((tt - 1.0) / 0.3) + smooth((tt - 8.2) / 0.3));
      // 판: 바늘이 내려앉으면 33⅓회전으로 (서서히 빨라져요)
      const goal = tt > 1.1 && tt < 8.3 ? 3.49 : 0;
      speed += (goal - speed) * Math.min(1, dt * 1.6);
      angle -= speed * dt;
      spin.rotation.z = angle;
      led.material.color.lerp(colorOf(THREE, tools, tt > 0.1 ? '--color-turntable-led' : '--color-turntable-vinyl'), 0.2);
      shadow.position.set(P.x + S * 0.08, P.y - S * 0.3, -S * 0.6);
      shadow.scale.set(S * 2.2, S * 1.0, 1);
    },
    dispose() { woodTex.dispose(); vinylTex.dispose(); discGeo.dispose(); },
  };
};

export { outBack };
