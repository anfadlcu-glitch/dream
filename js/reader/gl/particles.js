// [효과: 비·눈·꽃잎…] 날리는 효과 12종을 three.js로. 입자마다 깊이(가까울수록 크고 빠르고 흐림)가 있고,
// 꽃잎·낙엽·꽃가루·하트는 종이처럼 뒤집히며 빛을 받아요. 모양은 그림 파일 없이 셰이더로 그려요.
// 작가가 고른 이모지가 있으면 그 글자를 그림으로 만들어 날려요.

const KINDS = { rain: 0, snow: 1, petals: 2, leaves: 3, hearts: 4, sparkle: 5, stars: 6, fireflies: 7, confetti: 8, drip: 9, bubbles: 10, ash: 11 };
const GLYPH = 12;
/** 기본 개수 (CSS 판의 두 배쯤. 입자가 가벼워서 더 많이 그려도 돼요) */
const COUNTS = { rain: 150, snow: 90, petals: 60, leaves: 48, hearts: 44, sparkle: 50, stars: 22, fireflies: 40, confetti: 110, drip: 30, bubbles: 40, ash: 90 };
/** 셰이더가 읽는 색 토큰 (없는 칸은 앞 색을 다시 써요) */
const COLORS = {
  rain: ['--color-gl-rain'], snow: ['--color-gl-snow', '--color-gl-snow-edge'],
  petals: ['--color-gl-petal', '--color-gl-petal-2'], leaves: ['--color-gl-leaf', '--color-gl-leaf-2', '--color-gl-leaf-3'],
  hearts: ['--color-gl-heart', '--color-gl-glint'], sparkle: ['--color-gl-sparkle'], stars: ['--color-gl-star', '--color-gl-glint'],
  fireflies: ['--color-gl-firefly'], confetti: ['--color-gl-confetti-1', '--color-gl-confetti-2', '--color-gl-confetti-3', '--color-gl-confetti-4'],
  drip: ['--color-gl-drip', '--color-gl-glint'], bubbles: ['--color-gl-bubble', '--color-gl-bubble-2', '--color-gl-glint'],
  ash: ['--color-gl-ember', '--color-gl-ash', '--color-gl-glint'],
};

export const GL_PARTICLE_KINDS = Object.freeze(Object.keys(KINDS));

const VS = `
uniform float uT, uLife, uK, uLoop, uSize, uFade; uniform vec2 uRes;
attribute vec4 aA, aB;
varying vec2 vUv; varying float vAlpha, vShade, vZ, vSide, vPick, vFlake;
vec2 rot(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
void main(){
  vUv = position.xy; vZ = aA.z; vPick = aA.y; vShade = 1.; vSide = 1.; vFlake = 0.;
  float z = aA.z, ph = aB.y * 6.2832;
  float start = aA.w * .45 * uLife, life = mix(.45, .62, aB.x) * uLife;
  float p = (uT - start) / life;
  // 계속 날리기(작품 전체 흩날림): 입자마다 시작점을 어긋나게 해서 끊김 없이 되풀이
  if (uLoop > .5) { life = mix(.45, .62, aB.x) * uLife; p = fract(uT / life + aA.w); }
  vAlpha = step(0., p) * step(p, 1.) * smoothstep(0., .06, p) * smoothstep(1., .88, p) * smoothstep(1., .93, uK) * uFade;
  p = clamp(p, 0., 1.);
  float x0 = aA.x * 2.3 - 1.15;
  vec2 c = vec2(0.); vec2 sc = vec2(10.); float ang = 0.;
#if KIND == 0
  float q = fract(p * 2.4 + aB.z);
  c = vec2(x0 + q * .45, 1.15 - q * 2.4);
  vec2 v = vec2(.45 * uRes.x, -2.4 * uRes.y);
  ang = atan(v.x, -v.y);
  sc = vec2(.6 + 1.1 * z, 16. + 30. * z);
  vAlpha *= .35 + .65 * z;
#elif KIND == 1
  c = vec2(x0 + sin(p * 6. + ph) * .06 + (aB.z - .5) * .25 * p, 1.15 - p * 2.3);
  sc = vec2(2.5 + 7. * z * z);
  vAlpha *= .55 + .45 * z;
#elif KIND == 2 || KIND == 3 || KIND == 8 || KIND == 12
  float sway = KIND == 3 ? .16 : KIND == 8 ? .06 : .11;
  c = vec2(x0 + sin(p * 5. + ph) * sway + p * .3 * (aB.w - .3), 1.15 - p * 2.3 * (.8 + .4 * aB.z));
  float spin = (aB.z > .5 ? 1. : -1.) * (1. + aB.w * 2.);
  float flip = cos(uT * (KIND == 8 ? 5. : 2.) * (1. + aB.z) + ph);
  ang = uT * spin * (KIND == 3 ? 1.2 : .8) + ph;
  float s = KIND == 3 ? 11. + 13. * z : KIND == 8 ? 6. + 6. * z : KIND == 12 ? 12. + 14. * z : 7. + 9. * z;
  sc = vec2(s * (KIND == 8 ? .6 : 1.) * max(abs(flip), .08), s);
  vShade = abs(flip); vSide = sign(flip);
#elif KIND == 4
  c = vec2(x0 + sin(p * 4. + ph) * .08, 1.15 - p * 2.2 * (.75 + .3 * aB.z));
  float turn = cos(uT * 1.6 + ph);
  ang = sin(uT * 1.3 + ph) * .35;
  float s = (9. + 12. * z) * (1. + .07 * sin(uT * 7. + ph));
  sc = vec2(s * (.35 + .65 * abs(turn)), s);
  vShade = .6 + .4 * abs(turn);
#elif KIND == 5
  c = vec2(aA.x * 2. - 1., aB.z * 1.8 - .9 + p * .12);
  float tw = sin(p * 3.1416) * (.65 + .35 * sin(uT * 9. * (1. + aB.w) + ph));
  sc = vec2((7. + 14. * z) * tw);
  ang = uT * .4 + ph;
#elif KIND == 6
  vec2 dir = normalize(vec2(-.55, -1.));
  c = vec2(aA.x * 2.2 - .6, 1.2) + vec2(dir.x * uRes.y / uRes.x, dir.y) * p * 2.6;
  vec2 v = vec2(dir.x * uRes.y, dir.y * uRes.y);
  ang = atan(v.x, -v.y);
  sc = vec2(3. + 3. * z, 34. + 50. * z);
#elif KIND == 7
  c = vec2(aA.x * 2. - 1., aB.z * 1.4 - .9) + vec2(sin(uT * .7 + ph) * .08 + sin(uT * 1.9 + ph * 2.) * .03, p * .35 + cos(uT * .9 + ph) * .05);
  sc = vec2(12. + 14. * z);
  vAlpha *= .25 + .75 * (.5 + .5 * sin(uT * 3. * (1. + aB.z) + ph));
#elif KIND == 9
  c = vec2(x0, 1.12 - pow(p, 1.7) * 2.45);
  float s = 5. + 7. * z;
  sc = vec2(s, s * (1.35 + p * .9));
#elif KIND == 10
  c = vec2(x0 + sin(p * 7. + ph) * .05, -1.15 + p * 2.3 * (.7 + .4 * aB.z));
  float s = 8. + 16. * z;
  sc = vec2(s * (1. + .05 * sin(uT * 8. + ph)), s * (1. - .05 * sin(uT * 8. + ph)));
#elif KIND == 11
  c = vec2(x0 + sin(p * 9. + ph) * .06 + (aB.w - .5) * .3 * p, -1.12 + p * 2. * (.6 + .5 * aB.z));
  vFlake = step(aA.y, .3);
  sc = vFlake > .5 ? vec2(3. + 4. * z) : vec2(6. + 8. * z);
  ang = uT * 2. * (aB.w - .5) + ph;
  vAlpha *= vFlake > .5 ? .8 : (.6 + .4 * sin(uT * 18. * (1. + aB.z) + ph)) * (1. - p * .55);
#endif
  vec2 off = rot(position.xy * sc * uSize, ang) * 2. / uRes;
  gl_Position = vec4(c + off, 0., 1.);
}`;

const FS = `
uniform vec4 uC0, uC1, uC2, uC3, uTint; uniform sampler2D uGlyph;
varying vec2 vUv; varying float vAlpha, vShade, vZ, vSide, vPick, vFlake;
vec3 tint(vec3 c){ return mix(c, uTint.rgb, uTint.a); }
void main(){
  vec2 uv = vUv; float r = length(uv); vec3 col = uC0.rgb; float a = 0.;
#if KIND == 0
  a = (1. - abs(uv.x)) * (1. - (uv.y + 1.) * .5) * uC0.a; col = tint(uC0.rgb);
#elif KIND == 1
  float blur = vZ > .82 ? .7 : .3;
  a = smoothstep(1., 1. - blur, r) * uC0.a;
  col = tint(mix(uC0.rgb, uC1.rgb, smoothstep(.35, 1., r) * uC1.a));
#elif KIND == 2
  float d = length(vec2(uv.x * 1.35, uv.y));
  a = smoothstep(1., .9, d) * smoothstep(0., .07, .5 + 1.5 * abs(uv.x) - uv.y);
  col = mix(uC0.rgb, uC1.rgb, clamp((uv.y + 1.) * .45, 0., 1.));
  col *= .72 + .28 * vShade; if (vSide < 0.) col = mix(col, uC1.rgb, .25);
#elif KIND == 3
  float m = smoothstep(1.08, 1.02, length(uv - vec2(.62, 0.))) * smoothstep(1.08, 1.02, length(uv + vec2(.62, 0.)));
  float stem = step(abs(uv.x), .05) * step(uv.y, -.8);
  a = max(m, stem);
  col = vPick < .33 ? uC0.rgb : vPick < .66 ? uC1.rgb : uC2.rgb;
  col *= 1. - .35 * smoothstep(.05, 0., abs(uv.x)) - .12 * smoothstep(.04, 0., abs(fract((uv.y - abs(uv.x) * .8) * 3.) - .5) - .45);
  col *= .68 + .32 * vShade; if (vSide < 0.) col *= .88;
#elif KIND == 4
  vec2 q = uv * 1.3; q.y += .15;
  float h = q.x * q.x + q.y * q.y - 1.; float f = h * h * h - q.x * q.x * q.y * q.y * q.y;  // pow()는 음수에서 깨져요
  a = smoothstep(.04, -.04, f);
  col = tint(uC0.rgb) * (.78 + .22 * vShade);
  col = mix(col, uC1.rgb, smoothstep(.32, 0., length(uv - vec2(-.38, .38))) * .55);
#elif KIND == 5
  float rays = smoothstep(.09, 0., abs(uv.x)) * (1. - abs(uv.y)) + smoothstep(.09, 0., abs(uv.y)) * (1. - abs(uv.x));
  a = clamp(rays + exp(-r * 4.) * .8, 0., 1.); col = tint(uC0.rgb);
#elif KIND == 6
  float head = exp(-((uv.y + .82) * (uv.y + .82) * 40. + uv.x * uv.x * 6.));
  float trail = (1. - abs(uv.x)) * smoothstep(1., -.9, uv.y) * .55;
  a = clamp(head + trail, 0., 1.); col = mix(tint(uC0.rgb), uC1.rgb, head * .6);
#elif KIND == 7
  a = clamp(exp(-r * r * 22.) + .45 * exp(-r * r * 4.), 0., 1.) * smoothstep(1., .7, r); col = tint(uC0.rgb);
#elif KIND == 8
  a = step(abs(uv.x), .96) * step(abs(uv.y), .96);
  col = uTint.a > 0. ? uTint.rgb : vPick < .25 ? uC0.rgb : vPick < .5 ? uC1.rgb : vPick < .75 ? uC2.rgb : uC3.rgb;
  col *= .6 + .4 * vShade; if (vSide < 0.) col *= .85;
#elif KIND == 9
  float yb = uv.y + .38;
  float w = yb < 0. ? sqrt(max(0., .38 - yb * yb)) : .62 * (1. - yb / 1.38);
  a = smoothstep(0., .08, w - abs(uv.x)) * step(uv.y, 1.);
  col = tint(uC0.rgb); col = mix(col, uC1.rgb, smoothstep(.2, 0., length(uv - vec2(-.22, -.25))) * .6);
#elif KIND == 10
  float rim = smoothstep(.74, .96, r) * smoothstep(1., .96, r);
  col = tint(mix(uC0.rgb, uC1.rgb, .5 + .5 * sin(atan(uv.y, uv.x) * 2. + vPick * 6.)));
  float spot = smoothstep(.24, 0., length(uv - vec2(-.38, .4)));
  a = (rim * .9 + step(r, 1.) * .08) * uC0.a; col = mix(col, uC2.rgb, spot); a = max(a, spot * .9);
#elif KIND == 11
  if (vFlake > .5) {
    a = smoothstep(1., .6, length(uv * vec2(1., 1.7))) * uC1.a; col = uC1.rgb;
  } else {
    a = clamp(exp(-r * r * 9.) * 1.2, 0., 1.); col = mix(tint(uC0.rgb), uC2.rgb, exp(-r * r * 40.) * .6);
  }
#elif KIND == 12
  vec4 g = texture2D(uGlyph, uv * .5 + .5); a = g.a; col = g.rgb;
  col *= .75 + .25 * vShade;
#endif
  a *= vAlpha;
  if (a < .004) discard;
  gl_FragColor = vec4(col * a, a);
}`;

/** look: { glyph, amount, color, ms, size, loop } — 작가가 정한 모양·양·색, 날리는 시간, 크기 배율, 계속 날리기(full: 옅게 하지 않고 그대로) */
export const particlesFx = (kind, look = {}) => (THREE, tools) => {
  const glyph = look.glyph ? GLYPH : null;
  const code = glyph ?? KINDS[kind];
  const base = COUNTS[kind] ?? 60;
  const count = Math.max(4, Math.round(base * (look.amount ?? 1) * (look.loop && !look.full ? 0.6 : 1)));
  const plane = new THREE.PlaneGeometry(2, 2);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = plane.index;
  geo.setAttribute('position', plane.getAttribute('position'));
  geo.instanceCount = count;
  const a = new Float32Array(count * 4), b = new Float32Array(count * 4);
  for (let i = 0; i < count * 4; i++) { a[i] = Math.random(); b[i] = Math.random(); }
  // 깊이는 먼 것이 많게 (가까운 큰 입자는 드물게)
  for (let i = 0; i < count; i++) a[i * 4 + 2] = Math.pow(a[i * 4 + 2], 1.6);
  geo.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4));
  geo.setAttribute('aB', new THREE.InstancedBufferAttribute(b, 4));
  const names = COLORS[kind] ?? COLORS.sparkle;
  const colors = [0, 1, 2, 3].map((i) => tools.tokenColor(names[Math.min(i, names.length - 1)], [1, 1, 1, 1]));
  const own = look.color ? tools.cssColor(look.color, null) : null;
  let texture = null;
  if (glyph) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const g = canvas.getContext('2d');
    g.font = '100px system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = look.color || getComputedStyle(document.body).getPropertyValue('--color-text') || 'gray';
    g.fillText(look.glyph, 64, 70);
    texture = tools.textureFromCanvas(canvas);
  }
  const v4 = (c) => new THREE.Vector4(c[0], c[1], c[2], c[3]);
  const uniforms = {
    uT: { value: 0 }, uK: { value: 0 }, uLoop: { value: look.loop ? 1 : 0 }, uSize: { value: look.size ?? 1 }, uFade: { value: 1 }, uLife: { value: (look.ms ?? 4000) / 1000 }, uRes: { value: new THREE.Vector2(1, 1) },
    uC0: { value: v4(colors[0]) }, uC1: { value: v4(colors[1]) }, uC2: { value: v4(colors[2]) }, uC3: { value: v4(colors[3]) },
    uTint: { value: own && !glyph ? new THREE.Vector4(own[0], own[1], own[2], 1) : new THREE.Vector4(0, 0, 0, 0) },
    uGlyph: { value: texture },
  };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    defines: { KIND: code }, uniforms, vertexShader: VS, fragmentShader: FS,
    transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false,
  }));
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  return {
    scene, camera: new THREE.Camera(),
    update(t, dt, w, h, k) {
      uniforms.uT.value = t; uniforms.uK.value = k; uniforms.uRes.value.set(w, h);
      // 계속 날릴 때는 처음 2초 동안 천천히 나타나고, 글을 가리지 않게 조금 옅게
      if (look.loop && !look.full) uniforms.uFade.value = Math.min(1, t / 2) * 0.8;
    },
    dispose() { plane.dispose(); },
  };
};
