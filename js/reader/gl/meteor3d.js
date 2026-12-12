// 운석: 울퉁불퉁한 돌덩이가 불꼬리를 끌며 비스듬히 떨어져 글에 꽂혀요.
// 부딪히면 번쩍 + 충격파 고리 + 튀는 돌 조각·불티 + 연기. 구멍 자체는 DOM(meteor.js)이 남겨요 (글이 끝날 때까지).
// 색은 전부 토큰(tokens.css)에서 읽어요.
import { clamp, cssVar, paperStage, colorOf } from './paper3d.js?v=p3i';

const rand = (a, b) => a + Math.random() * (b - a);
const easeIn = (x) => x * x * x;

/** 돌덩이 모양: 이십면체를 잘게 나눠 울퉁불퉁하게 밀고 깎아요 (매번 조금씩 다른 모양) */
function rockGeometry(THREE, detail = 3) {
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const seeds = Array.from({ length: 6 }, () => [rand(0, 6.28), rand(1.5, 4.5), rand(0.04, 0.12)]);
  // 크게 움푹 팬 자리 몇 군데
  const dents = Array.from({ length: 4 }, () => [new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(), rand(0.18, 0.3)]);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    let r = 1;
    for (const [ph, f, a] of seeds) r += Math.sin(v.x * f + ph) * Math.sin(v.y * f * 1.3 + ph * 0.7) * Math.cos(v.z * f * 0.8 + ph) * a;
    for (const [d, a] of dents) r -= Math.max(0, v.dot(d) - 0.82) * a * 4;
    v.multiplyScalar(r);
    v.y *= 0.84;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  // 돌 색 얼룩 (밝은 돌·어두운 돌 사이)
  const light = new THREE.Color(cssVar('--color-meteor-rock'));
  const dark = new THREE.Color(cssVar('--color-meteor-rock-dark'));
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    c.copy(dark).lerp(light, clamp(0.5 + Math.sin(v.x * 7.1) * Math.sin(v.y * 5.3 + v.z * 3.7) * 0.5 + rand(-0.15, 0.15), 0, 1));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** 부드러운 빛 덩이 그림 (불꽃·섬광) */
function glowTexture(THREE, inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, inner); grad.addColorStop(0.35, outer); grad.addColorStop(1, 'transparent');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** CPU로 움직이는 입자 묶음 (불티·연기). life 0→1 동안 색이 달라져요 */
function particlePool(THREE, n, { additive, hot, warm, cool, size }) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), life = new Float32Array(n), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { life[i] = 2; seed[i] = Math.random(); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aLife', new THREE.BufferAttribute(life, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uSize: { value: 1 }, uHot: { value: hot }, uWarm: { value: warm }, uCool: { value: cool } },
    vertexShader: `attribute float aLife, aSeed; uniform float uSize; varying float vL;
void main(){ vL = aLife; vec4 mv = modelViewMatrix * vec4(position, 1.);
  float grow = ${size === 'smoke' ? 'mix(.6, 2.4, aLife)' : 'mix(1.2, .2, aLife)'};
  gl_PointSize = uSize * grow * (.7 + aSeed * .6) / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uHot, uWarm, uCool; varying float vL;
void main(){ if (vL >= 1.) discard; float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., .1, d);
  vec3 col = vL < .35 ? mix(uHot, uWarm, vL / .35) : mix(uWarm, uCool, (vL - .35) / .65);
  float fade = ${size === 'smoke' ? 'sin(3.1416 * vL) * .55' : '(1. - vL)'};
  gl_FragColor = vec4(col, a * fade); }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  const vel = new Float32Array(n * 3), span = new Float32Array(n);
  let next = 0;
  return {
    points, mat,
    emit(x, y, z, vx, vy, vz, sec) {
      const i = next; next = (next + 1) % n;
      pos.set([x, y, z], i * 3); vel.set([vx, vy, vz], i * 3); life[i] = 0; span[i] = sec;
    },
    step(dt, gravity, drag) {
      for (let i = 0; i < n; i++) {
        if (life[i] >= 1) continue;
        life[i] = Math.min(1, life[i] + dt / span[i]);
        vel[i * 3 + 1] -= gravity * dt;
        const k = Math.exp(-drag * dt);
        vel[i * 3] *= k; vel[i * 3 + 1] *= k; vel[i * 3 + 2] *= k;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aLife.needsUpdate = true;
    },
  };
}

/**
 * @param {{ target: () => { x: number, y: number }, radius: number, state: { at: number|null, onImpact: () => void } }} o
 * target(): 부딪힐 자리(화면 px). 글이 스크롤돼도 따라가요. radius: 구멍 반지름(px)
 */
export const meteorStrike = ({ target, radius, state }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 30, 0.55);
  const FLY = 0.85; // 하늘에서 글까지
  const rockGeo = rockGeometry(THREE, 3);
  const rock = new THREE.Mesh(rockGeo, new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 6,
    emissive: colorOf(THREE, tools, '--color-meteor-lava'), emissiveIntensity: 0.12 }));
  // 앞쪽(날아가는 쪽)이 달아오른 껍질: 가장자리일수록, 앞쪽일수록 밝게
  const heatU = { uDir: { value: new THREE.Vector3(-1, -1, -0.4).normalize() }, uHot: { value: colorOf(THREE, tools, '--color-meteor-ember-hot') },
    uWarm: { value: colorOf(THREE, tools, '--color-meteor-ember') }, uOn: { value: 1 } };
  const heat = new THREE.Mesh(rockGeo, new THREE.ShaderMaterial({
    uniforms: heatU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN, vV; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 wp = modelMatrix * vec4(position * 1.06, 1.);
  vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform vec3 uDir, uHot, uWarm; uniform float uOn; varying vec3 vN, vV;
void main(){ float front = clamp(dot(normalize(vN), uDir), 0., 1.); float rim = pow(1. - abs(dot(normalize(vN), vV)), 2.);
  float a = (pow(front, 4.) * .7 + rim * .14) * uOn; gl_FragColor = vec4(mix(uWarm, uHot, front) * a, a); }`,
  }));
  const rockGroup = new THREE.Group();
  rockGroup.add(rock, heat);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(THREE, cssVar('--color-meteor-ember-hot'), cssVar('--color-meteor-ember-glow')), transparent: true,
    depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0.6 }));
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(THREE, cssVar('--color-meteor-flash'), cssVar('--color-meteor-ember-glow')), transparent: true,
    depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 64), new THREE.MeshBasicMaterial({
    color: colorOf(THREE, tools, '--color-meteor-ember'), transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  const hot = colorOf(THREE, tools, '--color-meteor-ember-hot'), warm = colorOf(THREE, tools, '--color-meteor-ember'), ash = colorOf(THREE, tools, '--color-meteor-ash');
  const fire = particlePool(THREE, 420, { additive: true, hot, warm, cool: ash, size: 'fire' });
  const smoke = particlePool(THREE, 140, { additive: false, hot: ash, warm: colorOf(THREE, tools, '--color-meteor-smoke'), cool: colorOf(THREE, tools, '--color-meteor-smoke'), size: 'smoke' });
  // 튀는 돌 조각
  const chipGeo = rockGeometry(THREE, 1);
  const chipMat = new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 4, emissive: colorOf(THREE, tools, '--color-meteor-lava'), emissiveIntensity: 0.16 });
  const chips = Array.from({ length: 12 }, () => {
    const m = new THREE.Mesh(chipGeo, chipMat);
    m.scale.setScalar(1e-4); // 처음부터 장면에 둬서 셰이더를 미리 준비 (부딪히는 순간 멈칫하지 않게)
    return { m, v: new THREE.Vector3(), spin: new THREE.Vector3(rand(-9, 9), rand(-9, 9), rand(-9, 9)), s: rand(0.1, 0.26) };
  });
  stage.scene.add(smoke.points, ring, rockGroup, halo, fire.points, flash, ...chips.map((c) => c.m));
  const spinAxis = new THREE.Vector3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize();
  let impacted = false, done = false, lastT = -1, emitAcc = 0, frames = 0;
  const prev = new THREE.Vector3();
  return {
    scene: stage.scene, camera: stage.camera,
    still: () => done,
    update(t0, dt0, w, h, k, view) {
      // 시계는 첫 그림(셰이더 준비)이 끝난 다음부터: 느린 기기에서도 날아오는 모습을 건너뛰지 않게
      if (frames++ < 2) state.at = performance.now();
      const now = (performance.now() - state.at) / 1000;
      const dt = lastT < 0 ? 0 : Math.min(0.05, now - lastT);
      lastT = now;
      const tp = target();
      const P = stage.place(view, { left: tp.x - radius, top: tp.y - radius, width: radius * 2, height: radius * 2 });
      const R = P.w / 2; // 구멍 반지름 (세계 단위)
      const size = R * 0.95; // 돌 반지름
      fire.mat.uniforms.uSize.value = view.height * R * 0.9;
      smoke.mat.uniforms.uSize.value = view.height * R * 1.6;
      // 날아오는 길: 오른쪽 위 화면 밖 + 카메라 쪽에서 → 부딪힐 자리
      const u = clamp(now / FLY, 0, 1);
      const e = easeIn(u) * 0.35 + u * u * 0.35 + u * 0.3; // 점점 빨라지며 내리꽂혀요
      const half = view.width / view.height;
      const sx = half + R * 2.5, sy = 1 + R * 2.5, sz = 0.6; // 오른쪽 위 화면 모서리 바로 밖, 조금 앞에서
      const x = sx + (P.x - sx) * e, y = sy + (P.y - sy) * e, z = sz * (1 - e) + size * 0.4;
      if (!impacted) {
        rockGroup.visible = true;
        rockGroup.position.set(x, y, z);
        rockGroup.scale.setScalar(size * (1 + (1 - e) * 0.25));
        rockGroup.quaternion.setFromAxisAngle(spinAxis, now * 7);
        heatU.uDir.value.set(P.x - sx, P.y - sy, -sz).normalize().applyQuaternion(rockGroup.quaternion.clone().invert());
        halo.position.set(x, y, z);
        halo.scale.setScalar(size * (2.5 + Math.sin(now * 40) * 0.2));
        // 불꼬리: 지나온 길을 따라 불티를 뿌려요
        if (dt > 0) {
          emitAcc += dt * 520;
          const dir = new THREE.Vector3(x, y, z).sub(prev);
          while (emitAcc >= 1) {
            emitAcc -= 1;
            const f = Math.random();
            fire.emit(x - dir.x * f + rand(-1, 1) * size * 0.5, y - dir.y * f + rand(-1, 1) * size * 0.5, z - dir.z * f,
              rand(-0.15, 0.15) * size * 4, rand(-0.15, 0.15) * size * 4, 0, rand(0.25, 0.55));
            if (Math.random() < 0.12) smoke.emit(x - dir.x * f, y - dir.y * f, z, rand(-0.2, 0.2) * size, rand(0, 0.4) * size, 0, rand(0.8, 1.4));
          }
        }
        prev.set(x, y, z);
        if (u >= 1) {
          impacted = true;
          rockGroup.visible = false; halo.visible = false;
          state.onImpact();
          // 터지는 불티와 연기
          for (let i = 0; i < 160; i++) {
            const a = rand(0, Math.PI * 2), sp = rand(0.6, 3.2) * R;
            fire.emit(P.x, P.y, 0.01, Math.cos(a) * sp, Math.sin(a) * sp + rand(0, 1.2) * R, rand(0.5, 2) * R, rand(0.35, 0.9));
          }
          for (let i = 0; i < 26; i++) {
            const a = rand(0, Math.PI * 2);
            smoke.emit(P.x + Math.cos(a) * R * 0.6, P.y + Math.sin(a) * R * 0.6, 0.02, Math.cos(a) * R * 0.5, rand(0.3, 0.9) * R, 0, rand(1.4, 2.4));
          }
          for (const c of chips) {
            const a = rand(0, Math.PI * 2);
            c.live = true;
            c.m.position.set(P.x, P.y, R * 0.3);
            c.v.set(Math.cos(a) * rand(1.5, 3.5) * R, Math.sin(a) * rand(1, 3) * R + R * 2, rand(1, 3) * R);
          }
        }
      }
      const ti = now - FLY; // 부딪힌 뒤 흐른 시간
      if (impacted) {
        flash.position.set(P.x, P.y, 0.02);
        flash.material.opacity = clamp(1 - ti / 0.35, 0, 1);
        flash.scale.setScalar(R * (5 + ti * 10));
        const rr = R * (1.1 + ti * 9);
        ring.position.set(P.x, P.y, 0);
        ring.scale.setScalar(rr);
        ring.material.opacity = clamp(0.9 - ti / 0.6, 0, 1);
        for (const c of chips) {
          if (!c.live) continue;
          c.v.y -= 9 * R * dt;
          c.m.position.addScaledVector(c.v, dt);
          c.m.rotation.x += c.spin.x * dt; c.m.rotation.y += c.spin.y * dt;
          c.m.scale.setScalar(c.s * R * clamp(1.6 - ti, 0, 1));
          if (ti > 1.6) { c.live = false; c.m.scale.setScalar(1e-4); }
        }
        // 구멍 가장자리에서 한동안 불티가 피어올라요
        if (ti < 1.4 && Math.random() < 0.7) {
          const a = rand(0, Math.PI * 2);
          fire.emit(P.x + Math.cos(a) * R, P.y + Math.sin(a) * R, 0.01, rand(-0.2, 0.2) * R, rand(0.4, 1.2) * R, 0, rand(0.5, 1));
        }
      }
      fire.step(dt, impacted ? 2.2 * R : 0, 1.4);
      smoke.step(dt, -0.6 * R, 0.9);
      done = impacted && ti > 2.6;
    },
  };
};
