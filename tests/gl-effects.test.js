// three.js 화면 연출: 어떤 연출을 WebGL로 그리는지, 작품에 있을 때만 불러오는지, 못 그리면 CSS로 남는지
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { GL_SCREEN, GL_CUTS, GL_PARTICLES, GL_LAYERS, GL_WITH_CSS, isGlBlock } from '../js/reader/gl/fx.js';
import { SCREEN_FX } from '../js/engine/screen-fx.js';
import { storyWantsGl, glReady, playGl } from '../js/reader/gl/runtime.js';
import { CINEMATIC_EFFECTS } from '../js/engine/screen-effects.js';
import { CUT_PRESETS } from '../js/engine/cut-presets.js';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';

test('three.js 연출은 모두 원고 문법이 있는 연출이다', () => {
  const screens = new Set(CINEMATIC_EFFECTS.map(({ id }) => id));
  const cuts = new Set(CUT_PRESETS.map(({ id }) => id));
  for (const id of Object.keys(GL_SCREEN)) assert.ok(screens.has(id), id);
  for (const id of Object.keys(GL_CUTS)) assert.ok(cuts.has(id), id);
});

test('[전환: 불탐] [전환: 책장] [화면: 빗물 유리창] [화면: 빛과 먼지]가 그대로 리더 블록이 된다', () => {
  const parsed = parseStory('# 1화\n[전환: 불탐] 편지는 재가 되었다.\n\n[전환: 책장] 다음 날 아침.\n\n[화면: 빗물 유리창] 비가 그치지 않았다.\n\n[화면: 빛과 먼지] 문이 열렸다.');
  assert.deepEqual(parsed.issues, []);
  const { story } = prepareStory(parsed.story);
  const blocks = story.scenes[story.start].blocks;
  assert.deepEqual(blocks.filter((b) => b.type === 'cut').map((b) => b.style), ['burn', 'page']);
  assert.deepEqual(blocks.filter((b) => b.screenFx).map((b) => b.screenFx), ['rain-glass', 'dust-light']);
  assert.ok(storyWantsGl(story, isGlBlock));
});

test('three.js 연출이 없는 작품은 three.js를 불러오지 않는다', () => {
  const { story } = prepareStory(parseStory('# 1화\n[전환: 정적] 조용했다.\n\n[효과: 번쩍] 번개.\n\n[효과: 지진] 흔들렸다.').story);
  assert.equal(storyWantsGl(story, isGlBlock), false);
});

test('three.js를 못 불러온 상태(WebGL 없음 등)에서는 아무것도 그리지 않고 CSS 연출에 맡긴다', () => {
  assert.equal(glReady(), false);
  assert.equal(playGl(GL_CUTS.burn(), 1000), null);
});

test('three.js 파일은 저장소 안에 있고(외부 서버 X) 라이선스가 함께 있다', () => {
  const file = new URL('../js/vendor/three/three-0.170.0.module.min.js', import.meta.url);
  assert.ok(existsSync(file));
  assert.ok(statSync(file).size < 800_000);
  assert.match(readFileSync(new URL('../js/vendor/three/LICENSE', import.meta.url), 'utf8'), /MIT License/);
  assert.match(readFileSync(new URL('../js/reader/gl/runtime.js', import.meta.url), 'utf8'), /import\(THREE_URL\)/);
});

test('날리는 효과 12종은 모두 three.js 입자로 그리고, 작품에 있으면 미리 불러온다', () => {
  const particles = SCREEN_FX.filter(({ kind }) => kind === 'particle').map(({ id }) => id);
  assert.equal(particles.length, 12);
  assert.deepEqual(Object.keys(GL_PARTICLES).sort(), [...particles].sort());
  const { story } = prepareStory(parseStory('# 1화\n[효과: 꽃잎 | 🍁 | 많이] 단풍이 쏟아졌다.').story);
  assert.ok(storyWantsGl(story, isGlBlock));
});

test('입자 셰이더에 음수에서 깨지는 pow(음수)를 쓰지 않는다 (하트 모양)', () => {
  const src = readFileSync(new URL('../js/reader/gl/particles.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /pow\(q\.x/);
});

test('작품 전체 흩날림: 종류·크기·밀도를 확인해서 저장하고, 이상한 값은 고치거나 지운다', async () => {
  const { cleanAmbient, AMBIENT_KINDS, AMBIENT_SIZES, AMBIENT_AMOUNTS } = await import('../js/engine/ambient.js');
  assert.equal(AMBIENT_KINDS.length, 12);
  assert.deepEqual(cleanAmbient({ kind: 'petals', size: AMBIENT_SIZES.크게, amount: AMBIENT_AMOUNTS.많이 }), { kind: 'petals', size: 1.5, amount: 1.7 });
  assert.deepEqual(cleanAmbient({ kind: 'snow', size: 99, amount: -1 }), { kind: 'snow', size: 2, amount: 0.3 });
  assert.deepEqual(cleanAmbient({ kind: 'snow' }), { kind: 'snow', size: 1, amount: 1 });
  assert.equal(cleanAmbient({ kind: 'flash' }), null); // 덮개 효과는 계속 날릴 수 없음
  assert.equal(cleanAmbient('petals'), null);
  const story = (meta) => prepareStory({ ...parseStory('# 1화\n시작.').story, meta: { title: 't', ...meta } }).story;
  assert.deepEqual(story({ ambient: { kind: 'leaves', size: 0.6, amount: 0.5 } }).meta.ambient, { kind: 'leaves', size: 0.6, amount: 0.5 });
  assert.equal('ambient' in story({ ambient: { kind: 'nope' } }).meta, false);
});

test('작품 전체 흩날림은 미리보기 칸·연출 끄기·모두 보기에서 쉬고, 나가면 멈춘다', () => {
  const src = readFileSync(new URL('../js/reader/renderer.js', import.meta.url), 'utf8');
  assert.match(src, /ambientFx\?\.sync\(!destroyed && !scroller && !settings\.reduceMotion && !settings\.readAll/);
  assert.match(src, /destroyed = true;\n\s*ambientFx\?\.stop\(\);/);
});

test('[효과: 꽃잎 | 크게] — 한 번만 나오는 입자도 크기를 정할 수 있다', () => {
  const parsed = parseStory('# 1화\n[효과: 꽃잎 | 크게 | 많이] 꽃잎이 날렸다.\n\n[효과: 눈 | 크기: 아주 크게]\n\n[효과: 번쩍 | 크게] 번쩍.');
  const { story } = prepareStory(parsed.story);
  const [petals, snow] = story.scenes[story.start].blocks;
  assert.equal(petals.screenScale, 1.5);
  assert.equal(petals.screenAmount, 1.7);
  assert.equal(snow.screenScale, 2);
  // 번쩍(덮개)은 크기를 받지 않아요 → 경고
  assert.ok(parsed.issues.some((i) => /크게/.test(i.message ?? i.text ?? JSON.stringify(i))));
});

test('3단계: 눈뜨기·문틈·화면 효과 6종·유리깨짐·스포트라이트·[피]도 three.js로 그린다', () => {
  assert.deepEqual(Object.keys(GL_CUTS).sort(), ['burn', 'door', 'eyelids', 'page']);
  for (const { id } of CINEMATIC_EFFECTS) assert.ok(GL_SCREEN[id], id);
  assert.deepEqual(Object.keys(GL_LAYERS).sort(), ['bloom', 'crack', 'flicker', 'ink', 'siren', 'spotlight']);
  assert.ok(isGlBlock({ type: 'narration', fx: 'blood', text: '도망쳐' }));
  assert.ok(isGlBlock({ type: 'effect', effect: 'crack' }));
  // CCTV는 테두리·시각 글자를 CSS로 같이 보여 줘요
  assert.ok(GL_WITH_CSS.has('cctv-skip'));
});

test('three.js는 WebGL2가 있어야 쓴다 (없으면 CSS 연출)', () => {
  const src = readFileSync(new URL('../js/reader/gl/runtime.js', import.meta.url), 'utf8');
  assert.match(src, /supported = Boolean\(probe\.getContext\('webgl2'\)\)/);
});

test('편집기 미리보기 칸에서도 three.js 연출을 그 칸 안에만 그린다', () => {
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  assert.match(read('js/reader/gl/runtime.js'), /export function playGl\(make, ms, box = null, strength = 1\)/);
  assert.match(read('js/reader/gl/runtime.js'), /setScissorTest\(true\)/);
  assert.match(read('js/reader/cinematic.js'), /playGl\(GL_SCREEN\[effect\.id\]\(\{ color \}\), glMs, scroller, strength\)/);
  assert.match(read('js/reader/blocks/cut.js'), /playGl\(GL_CUTS\[style\]\(\), glMs, scroller\)/);
  assert.match(read('js/reader/blocks/effect.js'), /ms, glBox, Math\.min\(1, strength\)\)/);
  assert.doesNotMatch(read('js/reader/renderer.js'), /if \(!scroller && !settings\.reduceMotion && !glWarm/);
});

test('3단계 연출은 진짜 3D 물체(문짝·경광등·형광등·조명기·유리 조각)로 그리고, 3D가 보이도록 조금 더 길게 튼다', async () => {
  const src = readFileSync(new URL('../js/reader/gl/effects3.js', import.meta.url), 'utf8');
  for (const part of ['BoxGeometry', 'ConeGeometry', 'CylinderGeometry', 'LineSegments', 'PerspectiveCamera', 'MeshStandardMaterial']) assert.ok(src.includes(part), part);
  assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b|\brgb\(/, '색은 토큰에서만');
  const { GL_MS } = await import('../js/reader/gl/fx.js');
  assert.equal(GL_MS.door, 2000);
  for (const ms of Object.values(GL_MS)) assert.ok(ms <= 2600);
  const tokens = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');
  for (const name of [...src.matchAll(/'(--color-gl-[a-z0-9-]+)'/g)].map((m) => m[1])) assert.ok(tokens.includes(`${name}:`), name);
});

test('[피] 핏물은 글자마다 정해진 모양이라, three.js 피가 사라진 뒤 남는 CSS 핏물과 똑같다', async () => {
  const { bloodDripLook } = await import('../js/reader/blocks/narration.js');
  const looks = Array.from({ length: 40 }, (_, i) => bloodDripLook(i + 1));
  assert.deepEqual(looks, Array.from({ length: 40 }, (_, i) => bloodDripLook(i + 1)), '다시 읽어도 같은 모양');
  const drips = looks.filter(Boolean);
  assert.ok(drips.length >= 10 && drips.length <= 30, `핏물은 글자 일부에만 (${drips.length})`);
  for (const look of drips) for (const name of ['--drip-x', '--drip', '--drip-w', '--drip-dur']) assert.ok(look[name], name);
  const gl = readFileSync(new URL('../js/reader/gl/effects2.js', import.meta.url), 'utf8');
  for (const name of ['--drip-x', '--drip-w', "'--drip'", '--drip-dur']) assert.ok(gl.includes(name), `three.js도 ${name}를 읽어요`);
  const css = readFileSync(new URL('../css/reader.css', import.meta.url), 'utf8');
  assert.match(css, /\.fx-blood \{[^}]*filter: url\(#fx-blood-rough\)/);
  assert.doesNotMatch(css, /--color-fx-blood-glow/);
});

test('화면 효과 1묶음: 먹물은 덮개로, 물결·노이즈·되감기는 보이는 본문을 그림으로 떠서 휘고, 못 뜨면 원래 CSS', async () => {
  const { GL_WARP } = await import('../js/reader/gl/fx.js');
  assert.deepEqual(Object.keys(GL_WARP).sort(), ['dizzy', 'rewind', 'ripple', 'static']);
  for (const effect of ['ink', 'ripple', 'static', 'rewind']) {
    assert.ok(SCREEN_FX.some((fx) => fx.id === effect), effect);
    assert.ok(isGlBlock({ type: 'effect', effect }), effect);
    assert.ok(isGlBlock({ type: 'narration', screenFx: effect }), effect);
  }
  assert.ok(!isGlBlock({ type: 'effect', effect: 'quake' }), '지진은 그대로 CSS');
  const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const effect = read('js/reader/blocks/effect.js');
  assert.match(effect, /const snap = snapPage\(ctx\.stage, glBox\);/);
  assert.match(effect, /const gl = snap \? playGl\(GL_WARP\[block\.effect\]\(snap, \{ strength \}\), ms, snap\.box\) : null;/);
  assert.ok(effect.indexOf('GL_WARP[block.effect]') < effect.indexOf('if (STAGE[block.effect])'), 'three.js가 안 되면 아래 CSS로 이어져요');
  const src = read('js/reader/gl/effects4.js');
  assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b|\brgba?\(/, '색은 토큰에서만');
  assert.match(src, /getImageData\(0, 0, 1, 1\)/, '그림이 더럽혀졌으면(다른 곳 사진) 원래 CSS');
  assert.match(src, /querySelectorAll\('\.topbar'\)/, '제목 줄은 덮지 않아요');
  const tokens = read('css/tokens.css');
  for (const name of [...src.matchAll(/'(--color-gl-[a-z0-9-]+)'/g)].map((m) => m[1])) assert.ok(tokens.includes(`${name}:`), name);
  // 긴 본문은 보이는 칸만 그리고, 장면 제목 양옆 줄표 같은 글자 ::before/::after도 그려요
  const paper = read('js/reader/gl/paper3d.js');
  assert.match(paper, /const view = opts\.view \?\? null;/);
  assert.match(paper, /if \(opts\.pseudo\) paintPseudo\(g, root, rect, out\);/);
});

test('화면 효과 2묶음: 사이렌·깜빡임·눈부심은 빛 덮개로, 어지러움은 본문을 떠서 겹쳐 보이게. 깜빡임 박자는 원래 CSS와 같다', async () => {
  for (const effect of ['siren', 'flicker', 'bloom', 'dizzy']) assert.ok(isGlBlock({ type: 'effect', effect }), effect);
  const { flickerDark } = await import('../js/reader/gl/effects4.js');
  assert.equal(flickerDark(0.05), 0);
  assert.equal(flickerDark(0.12), 0.85);
  assert.equal(flickerDark(0.56), 0.9);
  assert.equal(flickerDark(0.7), 0.95);
  assert.equal(flickerDark(0.9), 0);
  const css = readFileSync(new URL('../css/reader.css', import.meta.url), 'utf8');
  assert.match(css, /@keyframes flicker \{ 0% \{ opacity: 0; \} 10% \{ opacity: 0\.85; \} 14% \{ opacity: 0; \}/, 'CSS 박자와 맞춰 둬요');
  const src = readFileSync(new URL('../js/reader/gl/effects4.js', import.meta.url), 'utf8');
  // 사이렌은 번쩍이지 않고 부드럽게 훑어요 (빠른 깜빡임 없음)
  assert.doesNotMatch(src.slice(src.indexOf('export const sirenSweep'), src.indexOf('export const tubeFlicker')), /(?<!smooth)step\(|floor\(uT/);
});

test('장면 전환 [전환: 시야]·[전환: 잔상]도 보이는 본문을 떠서 three.js로, 못 뜨면 원래 CSS', async () => {
  const { GL_CUT_SNAP, GL_MS } = await import('../js/reader/gl/fx.js');
  assert.deepEqual(Object.keys(GL_CUT_SNAP).sort(), ['adapt', 'dissolve']);
  for (const id of Object.keys(GL_CUT_SNAP)) {
    assert.ok(CUT_PRESETS.some((cut) => cut.id === id), id);
    assert.ok(isGlBlock({ type: 'cut', style: id }), id);
    assert.ok(GL_MS[id] > 1000 && GL_MS[id] <= 2600, id);
  }
  assert.ok(!isGlBlock({ type: 'cut', style: 'quiet' }), '정적은 그대로 CSS');
  const cut = readFileSync(new URL('../js/reader/blocks/cut.js', import.meta.url), 'utf8');
  assert.match(cut, /const snap = !text && GL_CUT_SNAP\[style\] \? snapPage\(ctx\.stage, scroller\) : null;/);
  assert.match(cut, /snap \? playGl\(GL_CUT_SNAP\[style\]\(snap\), glMs, snap\.box\) : null;/);
  assert.ok(cut.indexOf('if (gl) {') < cut.indexOf('const layer = layerFor(style, ctx);'), '안 되면 CSS 막으로');
});

test('추리 보드 실은 three.js 털실: 카드를 끌면 실이 따라오고, 놓은 카드에 감겨요. 못 쓰면 원래 빨간 선', async () => {
  assert.ok(isGlBlock({ type: 'deduce' }), '추리 카드가 있는 작품은 three.js를 미리 불러요');
  const src = readFileSync(new URL('../js/reader/gl/yarn3d.js', import.meta.url), 'utf8');
  assert.match(src, /export function yarnBoard\(THREE, wall/);
  assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b|\brgba?\(/, '색은 토큰에서만');
  const tokens = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');
  for (const name of [...src.matchAll(/'(--color-[a-z0-9-]+)'/g)].map((m) => m[1])) assert.ok(tokens.includes(`${name}:`), name);
  for (const api of ['drag(', 'link(', 'detach(', 'dropAll(', 'gold(', 'dispose(']) assert.ok(src.includes(api), api);
  const board = readFileSync(new URL('../js/reader/board.js', import.meta.url), 'utf8');
  assert.match(board, /if \(\(connect \|\| deductions\.length\) && glSupported\(\)\) warmGl\(\)/, 'WebGL이 없으면 SVG 선 그대로');
  assert.match(board, /bd-pin-hit/, '폰에서는 압정을 잡으면 바로 끌어요');
  assert.match(board, /setTimeout\([^)]*280\)|, 280\)/, '카드 가운데는 꾹 눌러야 (그냥 쓸면 스크롤)');
  assert.match(board, /elementFromPoint/, '손을 뗀 곳의 카드에 묶어요');
  const css = readFileSync(new URL('../css/reader.css', import.meta.url), 'utf8');
  assert.match(css, /\.bd-wall\.yarn3d \.bd-strings \{ ?display: ?none/);
});

test('추리 보드 배경: 어두운 펠트 보드 + 흐릿한 종이 조각. 누를 수 없고, 같은 작품은 같은 배치', () => {
  const src = readFileSync(new URL('../js/reader/board-decor.js', import.meta.url), 'utf8');
  assert.match(src, /'aria-hidden': 'true'/);
  assert.doesNotMatch(src, /Math\.random/, '열 때마다 바뀌지 않게 씨앗으로');
  assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b|\brgba?\(/);
  const board = readFileSync(new URL('../js/reader/board.js', import.meta.url), 'utf8');
  assert.match(board, /wall\.append\(boardDecor\(/);
  const css = readFileSync(new URL('../css/reader.css', import.meta.url), 'utf8');
  assert.match(css, /\.bd-decor \{ position: absolute; inset: 0; z-index: 0; pointer-events: none;/);
  const tokens = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');
  for (const name of new Set([...css.slice(css.indexOf('/* 추리 보드 배경')).matchAll(/var\((--color-[a-z0-9-]+)\)/g)].map((m) => m[1]))) assert.ok(tokens.includes(`${name}:`), name);
});

test('3D 6단계: 카운트다운 넘김 숫자판 · 젖은 시야 눈물막 · 과호흡 시야 · 음성 막대. 못 쓰면 원래 CSS', () => {
  for (const type of ['countdown', 'teary', 'breath', 'voice']) assert.ok(isGlBlock({ type }), type);
  const src = readFileSync(new URL('../js/reader/gl/props3d-b.js', import.meta.url), 'utf8');
  for (const name of ['flipClock', 'tearFilm', 'panicTunnel', 'voiceBars']) assert.match(src, new RegExp(`export const ${name} =`), name);
  assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b|\brgba?\(/, '색은 토큰에서만');
  const tokens = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');
  for (const name of new Set([...src.matchAll(/'(--(?:color|teary)-[a-z0-9-]+)'/g)].map((m) => m[1]))) assert.ok(tokens.includes(`${name}:`), name);
  const read = (f) => readFileSync(new URL(`../js/reader/blocks/${f}`, import.meta.url), 'utf8');
  // 3D가 안 뜨면 원래 모습으로 되돌려요
  assert.match(read('countdown.js'), /if \(!play3d\(flipClock\(.*\), release\)\) release\(\);/);
  assert.match(read('teary.js'), /if \(gl\) veil\.classList\.add\('ty-gl'\);/);
  assert.match(read('horror.js'), /if \(gl\) vignette\.classList\.add\('br-gl'\);/);
  assert.match(read('voice.js'), /if \(!gl\) bars\.classList\.remove\('vc-3d'\);/);
  // 3D가 끝나면(지울 때) 같이 정리
  assert.match(read('teary.js'), /gl\?\.remove\(\);/);
  assert.match(read('horror.js'), /gl\?\.remove\(\);\n    vignette\.remove\(\);/);
  const css = readFileSync(new URL('../css/reader.css', import.meta.url), 'utf8');
  for (const rule of ['.b-countdown.cd-3d .cd-digits', '.ty-veil.ty-gl', '.br-vignette.br-gl', '.vc-wave.vc-3d span']) assert.ok(css.includes(rule), rule);
});

test('3D 7단계: 운명 뽑기 카드 · 노래 턴테이블 · 알림 배너 통통. 못 쓰면 원래 CSS', () => {
  for (const type of ['random', 'music']) assert.ok(isGlBlock({ type }), type);
  const src = readFileSync(new URL('../js/reader/gl/props3d-c.js', import.meta.url), 'utf8');
  for (const name of ['fateCards', 'turntable']) assert.match(src, new RegExp(`export const ${name} =`), name);
  assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b|\brgba?\(/, '색은 토큰에서만');
  const tokens = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');
  for (const name of new Set([...src.matchAll(/'(--color-[a-z0-9-]+)'/g)].map((m) => m[1]))) assert.ok(tokens.includes(`${name}:`), name);
  const read = (f) => readFileSync(new URL(`../js/reader/blocks/${f}`, import.meta.url), 'utf8');
  // 3D가 안 뜨면 원래 모습, 결과로 넘어가기 전에 3D를 지워요
  assert.match(read('random.js'), /if \(!gl\) release3d\(box\);/);
  assert.match(read('random.js'), /gl\?\.remove\(\); ctx\.onChoose\(index\);/);
  assert.match(read('music.js'), /if \(!gl\) box\.classList\.remove\('mu-3d'\);/);
  // 바로 보기·움직임 줄이기에선 알림이 튀지 않아요
  assert.match(read('notify.js'), /const still = ctx\.instant \|\| ctx\.reduceMotion;/);
  const css = readFileSync(new URL('../css/reader.css', import.meta.url), 'utf8');
  for (const rule of ['.b-random.p3 .rd-card', '.b-music.mu-3d .mu-deck', '.b-music.mu-3d .mu-disc', '@keyframes n-ring', '.b-notify.n-pop .n-card']) assert.ok(css.includes(rule), rule);
});

test('넘김 점수판: 쇠파이프 받침대 + 이름판 + 링에 걸린 숫자 카드 (자리마다 한 장, 바뀐 자리만 넘어감)', () => {
  const src = readFileSync(new URL('../js/reader/blocks/court.js', import.meta.url), 'utf8');
  assert.match(src, /function flipBoard\(names, values/);
  assert.match(src, /const scoreDigits = /);
  // 세 가지 점수판(넘기기·목표·자동) 모두 같은 판을 써요
  assert.equal((src.match(/flipBoard\(/g) ?? []).length, 4);
  assert.doesNotMatch(src, /scoreLeaf/);
  const css = readFileSync(new URL('../css/sports-games.css', import.meta.url), 'utf8');
  for (const rule of ['.fb-head', '.fb-grille', '.fb-rail', '.fb-slot::before', '.fb-turn', '@keyframes fb-turn']) assert.ok(css.includes(rule), rule);
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.fb-turn \{ display: none/);
  const tokens = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');
  for (const name of new Set([...css.matchAll(/var\((--color-flipboard-[a-z0-9-]+)\)/g)].map((m) => m[1]))) assert.ok(tokens.includes(`${name}:`), name);
});

test('운석: [효과: 운석 | 크게] → 글에 구멍 (글이 끝날 때까지 남음), 크기 4단계, 못 쓰면 CSS 빛줄기', async () => {
  const { parseStory } = await import('../js/editor/parser.js');
  const { prepareStory } = await import('../js/engine/story.js');
  const blocks = (src) => Object.values(prepareStory(parseStory(`# 1\n${src}`).story).story.scenes)[0].blocks;
  const [a] = blocks('[효과: 운석 | 크게] 쾅.');
  assert.equal(a.screenFx, 'meteor');
  assert.equal(a.screenScale, 1.5);
  assert.equal(blocks('[효과: 운석] 쾅.')[0].screenScale, undefined);
  assert.equal(blocks('[효과: 운석 | 아주 크게]')[0].screenScale, 2);
  assert.ok(isGlBlock({ type: 'narration', screenFx: 'meteor' }));
  const src = readFileSync(new URL('../js/reader/gl/meteor3d.js', import.meta.url), 'utf8');
  const dom = readFileSync(new URL('../js/reader/blocks/meteor.js', import.meta.url), 'utf8');
  for (const s of [src, dom]) assert.doesNotMatch(s, /#[0-9a-fA-F]{3,8}\b|\brgba?\(/, '색은 토큰에서만');
  const tokens = readFileSync(new URL('../css/tokens.css', import.meta.url), 'utf8');
  for (const name of new Set([...`${src}${dom}`.matchAll(/'(--color-[a-z0-9-]+)'/g)].map((m) => m[1]))) assert.ok(tokens.includes(`${name}:`), name);
  // 구멍은 본문(stage)에 붙어서 같이 스크롤 · 누르기는 통과 · 단추는 구멍 위
  assert.match(dom, /stage\.append\(hole\)/);
  const css = readFileSync(new URL('../css/reader.css', import.meta.url), 'utf8');
  assert.match(css, /\.mt-hole \{[^}]*pointer-events: none/);
  assert.ok(css.includes('.mt-host :is(button, a, input, textarea, select)'));
  // three.js가 안 되면 CSS 빛줄기, 탭으로 넘겨도 구멍은 돌이 닿을 때
  assert.match(dom, /if \(!gl\) \{/);
  assert.match(dom, /setTimeout\(done, gl \? FLY_MS \+ 2000 : FLY_MS\)/);
});
