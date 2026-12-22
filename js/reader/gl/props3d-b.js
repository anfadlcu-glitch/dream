// 3D 6단계: 카운트다운(넘김 숫자판) · 젖은 시야(눈물막) · 과호흡(좁아지는 시야와 핏줄) · 음성 메시지(출렁이는 막대)
// 원래 DOM이 글자·단추·읽어 주기·판정을 그대로 맡고, three.js는 그 위에 그림만 그려요. 못 쓰면 원래 CSS 모습.
// 색은 전부 토큰(tokens.css)에서 읽고, 셰이더는 미리 곱한 알파(rgb*a, a)로 내보내요.
import { clamp, cssVar, paperStage, textureOf, softShadow, colorOf } from './paper3d.js?v=fxs2';
import { roundedBox } from './props3d.js?v=fxs2';
import { vec4u } from './effects.js?v=2';
import { overlay } from './effects2.js?v=6';

const since = (at) => (performance.now() - at) / 1000;
const smooth = (x) => { const e = clamp(x, 0, 1); return e * e * (3 - 2 * e); };

/* ───────── 카운트다운: 공항 안내판 같은 넘김 숫자판 ─────────
   글자가 바뀌면 윗장이 경첩을 축으로 앞으로 떨어지며 새 숫자가 나타나요. 처음엔 빈 판에서 다르륵 넘어와요.
   남은 시간이 10초 아래면 숫자가 박자마다 붉게 번쩍이고, 0이 되면 판이 덜컹 떨려요. */
const FLAP_T = 0.3;
const GLYPH_W = 128, GLYPH_H = 176;
const narrow = (ch) => ch === ':' || ch === '.';

function glyphCanvas(ch, font, look) {
  const c = document.createElement('canvas');
  c.width = GLYPH_W; c.height = GLYPH_H;
  const g = c.getContext('2d');
  // 위는 살짝 밝고 아래는 어두운 판 (위에서 비추는 빛)
  const grad = g.createLinearGradient(0, 0, 0, GLYPH_H);
  grad.addColorStop(0, look.top); grad.addColorStop(0.5, look.flap); grad.addColorStop(1, look.flap);
  if (!narrow(ch)) { g.fillStyle = grad; g.fillRect(0, 0, GLYPH_W, GLYPH_H); } // 쌍점은 판 없이 점만
  if (ch.trim()) {
    g.fillStyle = look.glyph;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${narrow(ch) ? 120 : 132}px ${font}`;
    g.fillText(ch, GLYPH_W / 2, GLYPH_H / 2 + 8);
  }
  return c;
}

/**
 * @param {{ el: HTMLElement, box: HTMLElement, state: { urgent: boolean, zero: number, beat: number } }} o
 * el: 숫자가 적힌 DOM (textContent를 그대로 읽어요). state.beat: 1초마다 바뀐 시각 (번쩍임 박자)
 */
export const flipClock = ({ el, box, state }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 22, 0.42);
  const font = getComputedStyle(el).fontFamily || 'monospace';
  const look = { flap: cssVar('--color-flip-flap'), top: cssVar('--color-flip-flap-top'), glyph: cssVar('--color-screen-countdown-text') };
  const mats = new Map();
  const matOf = (ch) => {
    let m = mats.get(ch);
    if (!m) {
      const tex = textureOf(THREE, glyphCanvas(ch, font, look));
      m = new THREE.MeshPhongMaterial({ map: tex, emissiveMap: tex, transparent: narrow(ch), alphaTest: narrow(ch) ? 0.05 : 0, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0.28, shininess: 40, specular: new THREE.Color(0.1, 0.1, 0.1) });
      mats.set(ch, m);
    }
    return m;
  };
  const half = (top) => {
    const g = new THREE.PlaneGeometry(1, 0.5);
    g.translate(0, top ? 0.256 : -0.256, 0); // 가운데 경첩 틈
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, top ? 0.5 + uv.getY(i) * 0.5 : uv.getY(i) * 0.5);
    return g;
  };
  const TOP = half(true), BOTTOM = half(false);
  const housingMat = new THREE.MeshPhysicalMaterial({ color: colorOf(THREE, tools, '--color-flip-housing'), metalness: 0.35, roughness: 0.55, clearcoat: 0.3 });
  const group = new THREE.Group();
  const shadow = softShadow(THREE);
  stage.scene.add(shadow, group);
  let housing = null;
  let units = [];
  let shown = '';
  const build = (chars) => {
    for (const u of units) group.remove(u.root);
    units = chars.map((ch, i) => {
      const root = new THREE.Group();
      const top = new THREE.Mesh(TOP, matOf(' ')), bottom = new THREE.Mesh(BOTTOM, matOf(' '));
      const front = new THREE.Mesh(TOP, matOf(' ')), back = new THREE.Mesh(BOTTOM, matOf(' '));
      back.rotation.x = Math.PI; // 떨어지는 장의 뒷면 = 새 글자의 아랫부분
      const pivot = new THREE.Group();
      pivot.add(front, back);
      pivot.visible = false;
      root.add(top, bottom, pivot);
      group.add(root);
      // 처음엔 빈 판 → 아무 글자 → 진짜 글자로 다르륵
      const spin = narrow(ch) ? [ch] : [String(Math.floor(Math.random() * 10)), ch];
      return { root, top, bottom, front, back, pivot, cur: ' ', queue: spin, from: ' ', to: ' ', at: -1, wait: performance.now() + i * 70, w: narrow(ch) ? 0.42 : 1 };
    });
    if (housing) { group.remove(housing); housing.geometry.dispose(); }
    const W = units.reduce((s, u) => s + u.w, 0) * 1.08 + 0.3;
    housing = new THREE.Mesh(roundedBox(THREE, W, 1.62, 0.5, 0.12, 6), housingMat);
    housing.position.z = -0.27;
    group.add(housing);
    shown = chars.join('');
  };
  const set = (u, ch) => { u.top.material = matOf(ch); u.bottom.material = matOf(ch); };
  const flipping = () => units.some((u) => u.at >= 0 || u.queue.length);
  return {
    scene: stage.scene, camera: stage.camera,
    still: () => !flipping() && since(state.beat) > 0.6 && (!state.zero || since(state.zero) > 1.2),
    update(t, dt, w, h, k, view) {
      const text = el.textContent ?? '';
      const chars = [...text];
      if (chars.length !== units.length || chars.some((c, i) => narrow(c) !== narrow(shown[i] ?? ''))) build(chars);
      // 목표 글자가 바뀐 판은 줄을 세워요 (넘기는 중이면 끝나고 바로 다음 장)
      chars.forEach((ch, i) => {
        const u = units[i];
        const last = u.queue.length ? u.queue[u.queue.length - 1] : (u.at >= 0 ? u.to : u.cur);
        if (last !== ch) u.queue.push(ch);
      });
      const now = performance.now();
      for (const u of units) {
        if (narrow(u.cur) || (u.queue[0] && narrow(u.queue[0]))) { // 쌍점은 넘기지 않고 그대로
          if (u.queue.length) { u.cur = u.queue.pop(); u.queue.length = 0; set(u, u.cur); }
          continue;
        }
        if (u.at < 0 && u.queue.length && now >= u.wait) {
          u.from = u.cur; u.to = u.queue.shift(); u.at = now;
          u.top.material = matOf(u.to); u.bottom.material = matOf(u.from);
          u.front.material = matOf(u.from); u.back.material = matOf(u.to);
          u.pivot.visible = true;
        }
        if (u.at >= 0) {
          const p = (now - u.at) / 1000 / FLAP_T;
          // 처음엔 천천히, 떨어질수록 빨라지다 끝에서 살짝 튕겨요
          const fall = Math.min(1, p * p * (1.6 - 0.6 * p));
          const bounce = p > 1 ? Math.sin(Math.min(1, (p - 1) / 0.35) * Math.PI) * 0.08 * (1 - Math.min(1, (p - 1) / 0.35)) : 0;
          u.pivot.rotation.x = Math.PI * fall - bounce;
          if (p >= 1) { u.bottom.material = matOf(u.to); u.front.material = matOf(u.to); }
          if (p >= 1.35) { u.cur = u.to; u.at = -1; u.pivot.visible = false; u.pivot.rotation.x = 0; }
        }
      }
      // 자리: DOM 숫자 칸에 맞춰요
      const r = el.getBoundingClientRect();
      const P = stage.place(view, r);
      const total = units.reduce((s, u) => s + u.w, 0) * 1.08 + 0.3;
      const S = Math.min(P.w * 1.04 / total, (P.h * 1.25) / 1.62);
      let x = -(total - 0.3) / 2;
      for (const u of units) {
        const uw = u.w;
        u.root.position.set(x + uw * 0.54, 0, 0.01);
        u.root.scale.set(uw, 1.36, 1);
        // 떨어지는 장은 판 앞쪽 (경첩) 에서 돌아요
        u.pivot.position.z = 0.012;
        x += uw * 1.08;
      }
      group.position.set(P.x, P.y, 0);
      group.scale.setScalar(S);
      // 번쩍임·떨림
      const beat = state.urgent ? Math.exp(-since(state.beat) * 5) : 0;
      for (const m of mats.values()) m.emissiveIntensity = 0.28 + beat * 0.9;
      const zt = state.zero ? since(state.zero) : 9;
      const shake = zt < 1.2 ? Math.sin(zt * 55) * 0.025 * (1 - zt / 1.2) : 0;
      group.rotation.set(0.1, -0.06, shake);
      shadow.position.set(P.x + S * 0.1, P.y - S * 0.3, -S * 0.6);
      shadow.scale.set(S * total * 1.15, S * 2.2, 1);
    },
    dispose() {
      for (const m of mats.values()) { m.map?.dispose(); m.dispose(); }
      TOP.dispose(); BOTTOM.dispose();
    },
  };
};

/* ───────── 젖은 시야: 눈물막이 가장자리부터 본문을 흐리고 휘게 해요 ─────────
   아래 눈꺼풀 쪽엔 눈물이 고여 반짝이고, 방울이 맺혀 천천히 흘러내려요. 깜빡이면 눈꺼풀이 감겼다 뜨며 눈물이 걷혀요.
   state.wet: 0~1 (남은 깜빡임 비율), state.blinkAt: 깜빡인 시각, state.clearAt: 다 걷힌 시각 */
const PAGE = `uniform sampler2D uTex; uniform vec4 uBg;
vec3 pageAt(vec2 uv){ vec4 c = texture2D(uTex, clamp(uv, 0., 1.)); return mix(uBg.rgb, c.rgb, c.a); }`;
export const tearFilm = (snap, state) => (THREE, tools) => {
  const tex = tools.textureFromCanvas(snap.canvas);
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  let wet = 0;
  const seed = Math.random() * 40;
  return overlay(THREE, {
    uTex: { value: tex }, uBg: vec4u(THREE, tools.cssColor(snap.paper, [1, 1, 1, 1])),
    uWet: { value: 0 }, uLid: { value: 0 }, uFade: { value: 1 }, uSeed: { value: seed },
    uTint: vec4u(THREE, tools.tokenColor('--teary-wet', [0.78, 0.86, 0.94, 0.28])),
    uShine: vec4u(THREE, tools.tokenColor('--teary-shine', [1, 1, 1, 0.35])),
    uLidC: vec4u(THREE, tools.tokenColor('--teary-lid', [0.04, 0.04, 0.05, 1])),
    uGlow: vec4u(THREE, tools.tokenColor('--color-gl-lid-glow', [0.45, 0.1, 0.1, 0.5])),
  }, `${PAGE}
uniform float uWet, uLid, uFade, uSeed; uniform vec4 uTint, uShine, uLidC, uGlow;
// 눈물막 두께: 가장자리일수록 두껍고, 천천히 흐르며 출렁여요. 아래 눈꺼풀 쪽엔 고인 눈물
float film(vec2 uv){
  vec2 q = (uv - vec2(.5, .52)) * vec2(uAsp, 1.) / vec2(max(uAsp, .6), 1.);
  float d = length(q * vec2(1., 1.18));
  float edge = smoothstep(.2, .66, d + (fbm(uv * 3. + vec2(uSeed, uT * .05)) - .5) * .18);
  float pool = smoothstep(.2, .0, uv.y) * (.75 + .25 * sin(uv.x * 14. + uT * .9 + uSeed));
  float ripple = (fbm(uv * vec2(6., 4.) + vec2(uT * .06, -uT * .13) + uSeed) - .5) * .35;
  return (edge * (1. + ripple) + pool * 1.3) * uWet;
}
// 흘러내리는 방울: 아래 고인 눈물에서 생겨 아래로 미끄러지는 대신, 가장자리에서 맺혀 천천히 내려와요
float drops(vec2 uv, out vec2 lens){
  float m = 0.; lens = vec2(0.);
  for (int i = 0; i < 6; i++){
    float fi = float(i);
    float x = fract(sin(fi * 12.9 + uSeed) * 43758.5);
    x = x < .5 ? x * .36 + .02 : 1. - (x - .5) * .36 - .02; // 왼쪽·오른쪽 가장자리 쪽
    float sp = .025 + fract(fi * .37 + uSeed) * .03;
    float y = 1.1 - fract(uT * sp + fi * .23) * 1.25;
    float r = (.018 + fract(fi * .71) * .016) * (.4 + .6 * uWet);
    vec2 d = (uv - vec2(x, y)) * vec2(uAsp, 1.);
    d.y *= .82; // 아래로 처진 방울
    float k = 1. - smoothstep(r * .7, r, length(d));
    if (k > m) { m = k; lens = -d / max(r, 1e-3); }
  }
  return m * step(.02, uWet);
}
void main(){
  vec2 px = 1. / uRes;
  float f = film(vUv);
  vec2 g = vec2(film(vUv + vec2(px.x * 2., 0.)) - f, film(vUv + vec2(0., px.y * 2.)) - f) / (px * 2.);
  vec2 lens; float dm = drops(vUv, lens);
  vec2 off = -g * .00045 + lens * .012 * dm;
  // 흐림: 두께만큼 여러 점을 섞어요 (가운데는 또렷)
  float blur = clamp(f, 0., 1.4) * 7.;
  vec3 col = vec3(0.);
  for (int i = 0; i < 8; i++){
    float a = float(i) * .785 + uT * .3;
    col += pageAt(vUv + off + vec2(cos(a), sin(a)) * px * blur);
  }
  col /= 8.;
  col = mix(col, uTint.rgb, uTint.a * clamp(f, 0., 1.));
  // 눈물 표면 반짝임 (위 왼쪽에서 오는 빛)
  float spec = pow(clamp(dot(normalize(vec3(-g * .02, 1.)), normalize(vec3(-.4, .6, 1.))), 0., 1.), 60.);
  float rim = dm * smoothstep(.75, .98, length(lens));
  float glint = dm * pow(clamp(1. - length(lens - vec2(-.35, .4)) * 2.4, 0., 1.), 3.);
  col += uShine.rgb * uShine.a * (spec * clamp(f * 2., 0., 1.) * 1.5 + glint * 2.2 + rim * .8);
  col = mix(col, col * .93, rim * .4);
  float a = clamp(max(clamp(f * 1.6, 0., 1.), dm), 0., 1.) * uFade;
  // 눈꺼풀: 위아래가 휘어진 선으로 다가와 만나요. 가장자리는 부드럽고 살 안쪽 붉은 빛
  float bow = (vUv.x - .5) * (vUv.x - .5) * .5;
  // 아몬드 모양 눈: 눈꼬리 쪽이 먼저 닫히고 가운데가 마지막에 닫혀요
  float topEdge = 1. - uLid * .6 - bow * uLid;
  float botEdge = uLid * .5 + bow * uLid * .6;
  float lid = max(smoothstep(topEdge - .03, topEdge + .01, vUv.y), smoothstep(botEdge + .03, botEdge - .01, vUv.y)) * step(.001, uLid);
  float near = max(smoothstep(topEdge - .16, topEdge, vUv.y), smoothstep(botEdge + .16, botEdge, vUv.y)) * step(.001, uLid);
  vec3 lidCol = mix(uLidC.rgb, uGlow.rgb, uGlow.a * (1. - lid) * near);
  col = mix(col, lidCol, max(lid, near * .5 * uLid));
  a = max(a, max(lid, near * .5 * uLid) * uLidC.a);
  gl_FragColor = vec4(col * a, a);
}`, (u, k, t) => {
    // 눈물은 천천히 차오르고(처음), 깜빡일 때 줄어든 만큼 금방 걷혀요
    wet += (state.wet - wet) * (wet < state.wet ? 0.02 : 0.09);
    u.uWet.value = wet;
    const bt = state.blinkAt > 0 ? since(state.blinkAt) / 0.26 : 9;
    u.uLid.value = bt < 1 ? Math.sin(bt * Math.PI) : 0;
    u.uFade.value = state.clearAt > 0 ? 1 - smooth(since(state.clearAt) / 0.9) : smooth(t / 0.5);
  });
};

/* ───────── 과호흡: 시야가 좁아지고 가장자리에 핏줄이 번지며, 심장 박동(쿵-쿵)에 맞춰 조여요 ─────────
   state.period: 숨 한 번의 길이(초, 짧을수록 가쁨), state.pressing, state.calmAt, state.strong */
export const panicTunnel = (state) => (THREE, tools) => {
  const dark = tools.tokenColor('--color-gl-panic-dark', [0.03, 0.01, 0.015, 0.94]);
  if (state.tone) { const [r, g, b] = tools.cssColor(state.tone); dark.splice(0, 3, r, g, b); }
  let phase = 0, panic = 0, calm = 0, lastT = -1;
  return overlay(THREE, {
    uBeat: { value: 0 }, uPanic: { value: 0 }, uCalm: { value: 0 }, uStrong: { value: state.strong ? 1 : 0 },
    uPower: { value: state.power ?? 1 },
    uDark: vec4u(THREE, dark),
    uVein: vec4u(THREE, tools.tokenColor('--color-gl-vein', [0.6, 0.04, 0.07, 0.85])),
  }, `uniform float uBeat, uPanic, uCalm, uStrong, uPower; uniform vec4 uDark, uVein;
void main(){
  vec2 q = (vUv - .5) * vec2(uAsp, 1.) / vec2(max(uAsp, .6), 1.);
  float d = length(q * vec2(1., 1.1));
  float n = fbm(vUv * 4. + vec2(uT * .04, 0.));
  float r0 = mix(.62, .36, uPanic) - uBeat * (.04 + .03 * uStrong) - (uPower - 1.) * .1;
  float dark = smoothstep(r0 - .22, r0 + .22, d + (n - .5) * .16);
  // 핏줄: 갈라지는 능선 무늬를 가장자리에서 안쪽으로
  vec2 p = vec2(atan(q.y, q.x) * 2.2, d * 6. - uT * .05);
  float ridge = 1. - abs(fbm(p * 1.6 + 3.1) * 2. - 1.);
  float ridge2 = 1. - abs(fbm(p * 3.4 - 1.7) * 2. - 1.);
  float veins = (pow(ridge, 18.) + pow(ridge2, 24.) * .7) * smoothstep(r0 - .02, r0 + .34, d);
  vec3 col = mix(uVein.rgb, uDark.rgb, .35 + dark * .65);
  float a = dark * uDark.a * (.55 + .35 * uPanic + .1 * uBeat);
  float v = veins * uVein.a * (.45 + .55 * uBeat) * (.5 + .5 * uPanic);
  col = mix(col, uVein.rgb * (1. + uBeat * .6), clamp(v * 1.4, 0., 1.));
  a = max(a, v);
  // 박동마다 가장자리가 붉게 번져요
  float flush = smoothstep(r0 - .3, r0 + .4, d) * uBeat * .25 * (.5 + uPanic);
  col = mix(col, uVein.rgb, flush); a = max(a, flush);
  a = min(a * uPower, max(a, .97)) * (1. - uCalm);
  gl_FragColor = vec4(col * a, a);
}`, (u, k, t, view) => {
    const dt = lastT < 0 ? 0 : Math.min(0.05, Math.max(0, t - lastT));
    lastT = t;
    const period = Math.max(0.4, state.period || 2.5);
    phase += dt / period;
    const p = phase % 1;
    // 쿵(크게) - 쿵(작게)
    u.uBeat.value = Math.exp(-(((p - 0.04) * 11) ** 2)) + 0.6 * Math.exp(-(((p - 0.22) * 11) ** 2));
    const goal = clamp((2.5 - period) / 1.9, 0, 1) * (state.pressing ? 0.5 : 1) + 0.15;
    panic += (goal - panic) * Math.min(1, dt * 2.5);
    u.uPanic.value = clamp(panic, 0, 1);
    calm = state.calmAt > 0 ? smooth(since(state.calmAt) / 1.4) : 0;
    u.uCalm.value = Math.max(calm, 1 - smooth(t / 0.8));
  });
};

/* ───────── 음성 메시지: 재생하는 동안 막대들이 말소리처럼 출렁이고, 들은 만큼 색이 차올라요 ───────── */
export const voiceBars = ({ wave, bars, state }) => (THREE, tools) => {
  const stage = paperStage(THREE, tools, 26, 0.5);
  const tone = getComputedStyle(wave).getPropertyValue('--c').trim();
  const [r, g, b] = tools.cssColor(tone || cssVar('--color-accent'), [0.4, 0.4, 0.9, 1]);
  const lit = new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
  // 아직 안 들은 막대: 말풍선 색에 목소리 색을 살짝 (CSS의 color-mix 35%와 비슷)
  const dim = colorOf(THREE, tools, '--color-surface').lerp(lit, 0.45);
  const geo = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
  const items = bars.map((bar, i) => {
    const mat = new THREE.MeshPhongMaterial({ color: dim.clone(), shininess: 60, specular: new THREE.Color(0.25, 0.25, 0.25) });
    const m = new THREE.Mesh(geo, mat);
    stage.scene.add(m);
    return { bar, m, mat, base: parseFloat(bar.style.getPropertyValue('--h')) / 100 || 0.5, seed: i * 1.7 + Math.random() };
  });
  return {
    scene: stage.scene, camera: stage.camera,
    update(t, dt, w, h, k, view) {
      const prog = clamp(since(state.at) * 1000 / state.ms, 0, 1);
      // 말소리 크기: 음절마다 오르내리고, 숨 쉬는 틈엔 잦아들어요
      const word = 0.55 + 0.45 * Math.sin(t * 7.3) * Math.sin(t * 2.1 + 1);
      const row = stage.place(view, wave.getBoundingClientRect());
      items.forEach((it, i) => {
        const rr = it.bar.getBoundingClientRect();
        const P = stage.place(view, rr);
        const x = i / (items.length - 1);
        const played = x <= prog;
        const wobble = Math.abs(Math.sin(t * 9 + it.seed) * 0.6 + Math.sin(t * 15.7 + it.seed * 2) * 0.4);
        const near = Math.exp(-(((x - prog) * 7) ** 2)); // 지금 나오는 소리 근처가 크게
        const amp = clamp(it.base * (0.6 + 0.5 * wobble * (0.5 + 0.5 * word)) + near * 0.3, 0.22, 1.2);
        if (!(P.w > 0)) return;
        it.m.scale.set(P.w * 0.8, row.h * amp, P.w * 0.8);
        it.m.position.set(P.x, row.y, 0);
        it.mat.color.copy(played ? lit : dim);
        it.mat.emissive.copy(played ? lit : dim).multiplyScalar(played ? 0.3 + near * 0.4 : 0.08);
      });
    },
    dispose() { geo.dispose(); },
  };
};
