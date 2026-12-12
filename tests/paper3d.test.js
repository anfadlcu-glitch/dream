// 종이 소품 3D (js/reader/gl/paper3d.js): 조각 모양이 맞물리는지, 못 그리면 원래 CSS 소품으로 남는지
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { jigsawShapes, paper3dOk } from '../js/reader/gl/paper3d.js';
import { isGlBlock } from '../js/reader/gl/fx.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const area = (pts) => pts.reduce((sum, [x, y], i) => {
  const [nx, ny] = pts[(i + 1) % pts.length];
  return sum + x * ny - nx * y;
}, 0) / 2;

test('찢어진 네 조각은 반시계 방향 다각형이고, 합치면 빈틈없이 종이 한 장(넓이 1)이 된다', () => {
  for (let run = 0; run < 20; run++) {
    const shapes = jigsawShapes();
    assert.equal(shapes.length, 4);
    const areas = shapes.map(area);
    for (const a of areas) assert.ok(a > 0.15 && a < 0.35, `조각 넓이 ${a}`);
    assert.ok(Math.abs(areas.reduce((s, a) => s + a, 0) - 1) < 1e-9);
    // 네 조각 모두 가운데 한 점에서 만나요
    for (const pts of shapes) assert.ok(pts.some(([x, y]) => x === 0.5 && y === 0.5));
    for (const pts of shapes) for (const [x, y] of pts) assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1);
  }
});

test('three.js가 없거나 움직임 줄이기·바로 보여 주기면 3D 종이를 쓰지 않는다', () => {
  assert.equal(paper3dOk({}), false); // node에는 three.js가 안 불려 있어요
  assert.equal(paper3dOk({ instant: true }), false);
});

test('종이 소품 작품은 three.js를 미리 불러오고, 김 닦기·눌린 글씨는 아직 그대로', () => {
  for (const type of ['note', 'crumple', 'jigsaw']) assert.ok(isGlBlock({ type }), type);
  assert.ok(isGlBlock({ type: 'tactile', style: 'flip' }));
  assert.ok(isGlBlock({ type: 'tactile' })); // 모양을 안 정하면 뒤집기
  assert.ok(!isGlBlock({ type: 'tactile', style: 'glass' }));
  assert.ok(!isGlBlock({ type: 'tactile', style: 'impress' }));
  assert.ok(!isGlBlock({ type: 'ink' }));
});

test('네 소품은 3D가 될 때만 겹쳐 그리고, 멈추면(onEnd) 원래 DOM 소품으로 되돌린다', () => {
  const paper = read('js/reader/blocks/paper.js');
  const tactile = read('js/reader/blocks/tactile.js');
  const horror = read('js/reader/blocks/horror.js');
  for (const [name, src, scene] of [['note', paper, 'foldedNote('], ['crumple', paper, 'crumpleSheet('], ['flip', tactile, 'flipCard('], ['jigsaw', horror, 'jigsawPieces(']]) {
    assert.ok(src.includes(scene), name);
    assert.ok(src.includes('paper3dOk(ctx)'), name);
    assert.ok(/play3d\(/.test(src), name);
  }
  // 3D가 안 되면 (gl == null) p3 클래스를 바로 지워 원래 CSS 소품이 보여요
  assert.equal((paper.match(/if \(!gl\)/g) ?? []).length, 2);
  assert.ok(tactile.includes("if (!gl) card.classList.remove('p3')"));
  assert.ok(horror.includes("if (!gl) box.classList.remove('p3')"));
  // 뒤집기만 3D: 김 닦기·눌린 글씨는 그대로
  assert.ok(tactile.includes("style === 'flip' && paper3dOk(ctx)"));
  // 글은 DOM에 그대로 (화면 읽기·복사), 3D 그림에는 aria가 없어요
  assert.ok(!/innerHTML/.test(read('js/reader/gl/paper3d.js')));
});

test('3D 종이 색은 모두 토큰에서: paper3d.js에는 색 글자가 없고, 새 토큰이 있다', () => {
  const src = read('js/reader/gl/paper3d.js');
  assert.ok(!/#[0-9a-fA-F]{3,8}\b|\brgba?\(/.test(src));
  const tokens = read('css/tokens.css');
  for (const name of src.match(/--color-[a-z0-9-]+/g)) assert.ok(tokens.includes(`${name}:`), name);
  const css = read('css/reader.css') + read('css/tactile.css');
  for (const cls of ['.b-note.p3', '.b-crumple.p3', '.b-jigsaw.p3', '.tc-flip.p3', '.p3-shade', 'var(--p3-shade)']) assert.ok(css.includes(cls), cls);
});

test('runtime: 멈춘 소품은 다시 그리지 않고(still), 다 편 종이의 그늘을 구울 수 있다(bakeGl)', () => {
  const src = read('js/reader/gl/runtime.js');
  assert.ok(src.includes('act.fx.still?.()'));
  assert.ok(src.includes('export function bakeGl('));
  assert.ok(src.includes('readRenderTargetPixels'));
  assert.ok(src.includes('act.box.clipRect?.()'));
});

test('2단계 소품: 포스트잇·MVP 수첩은 내려앉고, 매니저 노트·일지·사진첩은 3D로 장을 넘긴다', () => {
  for (const type of ['postit', 'managerNote', 'journal', 'mvpnote', 'album']) assert.ok(isGlBlock({ type }), type);
  const screens = read('js/reader/blocks/screens.js');
  assert.ok(screens.includes('landSheets({ items })') && screens.includes("note.classList.add('p3-img')") && screens.includes('bakeSheet('));
  assert.ok(read('js/reader/blocks/sports-note.js').includes('landSheets('));
  const court = read('js/reader/blocks/court.js');
  assert.ok(court.includes("kind === 'note' && !all && paper3dOk(ctx)") && court.includes('reverse: delta < 0'));
  assert.ok(read('js/reader/blocks/journal.js').includes('turnLeaf({ el: today'));
  const album = read('js/reader/blocks/album.js');
  assert.ok(album.includes('turnLeaf({ el: book') && album.includes('img.decode') && album.includes('rigid: fromCover'));
  // 처음부터 DOM 그림을 숨겨요 (원래 모습이 보였다 사라지지 않게), 3D를 못 틀면 되돌려요
  for (const file of ['screens', 'sports-note', 'tactile', 'horror', 'paper']) {
    const src = read(`js/reader/blocks/${file}.js`);
    assert.ok(src.includes('hold3d(') && /release3d\(|unhold\(\)/.test(src), file);
  }
  // 숨길 때는 서서히 사라지지 않고, 넘겨받을 때만 서서히 나타나요
  const css = read('css/reader.css') + read('css/tactile.css') + read('css/sports-note.css');
  assert.ok(!/\.p3 [^{]*\{[^}]*opacity: 0;[^}]*transition: opacity/.test(css));
});

test('장 넘기기: 종이가 원통처럼 말리고, 다 넘기면 경첩 반대편에 정확히 뒤집혀 놓여요', async () => {
  const { curlAt, curlPoint, sheetPose } = await import('../js/reader/gl/paper3d.js');
  const L = 2, B = 3;
  // 펼친 상태: 어느 점도 움직이지 않아요
  const k0 = curlAt(0, L, B);
  for (const [a, b] of [[1, -1.5], [0.9, 1.4], [-1, 0]]) assert.deepEqual(curlPoint(a, b, k0, L).map((v) => +v.toFixed(6)), [a, b, 0]);
  // 다 넘김: 경첩(a = -1) 기준으로 좌우가 뒤집혀 평평하게
  const k1 = curlAt(1, L, B);
  const [a1, b1, z1] = curlPoint(1, 0.5, k1, L);
  assert.ok(Math.abs(a1 + 3) < 1e-6 && Math.abs(b1 - 0.5) < 1e-6 && Math.abs(z1) < 1e-6);
  // 가운데쯤: 아래 모서리가 먼저 들려요 (말리는 선이 비스듬해요)
  const km = curlAt(0.3, L, B);
  assert.ok(curlPoint(1, -1.5, km, L)[2] > curlPoint(1, 1.5, km, L)[2]);
  // 휜 길이는 그대로 (종이는 늘어나지 않아요): 이웃 점 사이 거리
  const p = (a) => curlPoint(a, 0, curlAt(0.5, L, B), L);
  let len = 0;
  for (let i = 0; i < 400; i++) { const u = p(-1 + i / 200), v = p(-1 + (i + 1) / 200); len += Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]); }
  assert.ok(Math.abs(len - L) < 0.02, String(len));
  // 딱딱한 표지는 휘지 않고 돌기만
  const kr = curlAt(0.5, L, B, { rigid: true });
  assert.ok(Math.abs(curlPoint(1, 0, kr, L)[2] - 2) < 1e-6);
  // 포스트잇: 처음엔 떠 있고, 끝나면 붙어서 압정이 꽂혀 있어요
  const start = sheetPose('postit', 0, 1), end = sheetPose('postit', 3, 1);
  assert.ok(start.zTop > 0.3 && !start.pinOn && end.zTop === 0 && end.pinOn && end.pinZ === 0 && end.done);
  assert.ok(sheetPose('sheet', 3, 1).zTop === 0);
});
