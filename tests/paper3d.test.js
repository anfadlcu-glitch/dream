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

test('종이 소품 작품은 three.js를 미리 불러와요 (3단계 소품까지)', () => {
  for (const type of ['note', 'crumple', 'jigsaw', 'ink', 'redact', 'poster', 'compare', 'letter', 'receipt', 'photo', 'calendar', 'document']) assert.ok(isGlBlock({ type }), type);
  for (const style of ['flip', 'glass', 'impress', undefined]) assert.ok(isGlBlock({ type: 'tactile', style }), String(style));
  assert.ok(isGlBlock({ type: 'deposit', style: 'book' }));
  assert.ok(!isGlBlock({ type: 'deposit', style: 'app' })); // 폰 은행 앱 알림은 종이가 아니에요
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
  assert.equal((paper.match(/if \(!gl\)/g) ?? []).length, 3);
  assert.ok(tactile.includes("if (!gl) card.classList.remove('p3')"));
  assert.ok(horror.includes("if (!gl) box.classList.remove('p3')"));
  for (const style of ['flip', 'impress', 'glass']) assert.ok(tactile.includes(`style === '${style}' && paper3dOk(ctx)`), style);
  // 글은 DOM에 그대로 (화면 읽기·복사), 3D 그림에는 aria가 없어요
  assert.ok(!/innerHTML/.test(read('js/reader/gl/paper3d.js')));
});

test('3D 종이 색은 모두 토큰에서: paper3d.js·paper3d-b.js·paper3d-c.js에는 색 글자가 없고, 새 토큰이 있다', () => {
  const src = read('js/reader/gl/paper3d.js') + read('js/reader/gl/paper3d-b.js') + read('js/reader/gl/paper3d-c.js') + read('js/reader/gl/props3d.js')
    + ['letter', 'receipt', 'photo', 'calendar', 'document'].map((n) => read(`js/reader/blocks/${n}.js`)).join('');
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

test('3단계 소품: 눌린 글씨·김 닦기·비밀 잉크·검열 삭제·벽보·기록 비교·통장 정리도 3D가 맡고, 안 되면 원래 DOM 그대로', () => {
  const b = read('js/reader/gl/paper3d-b.js');
  for (const fn of ['impressSheet', 'glassPane', 'inkSheet', 'redactSheet', 'compareRoll', 'passbookPrint', 'bakeLayer', 'bakeDents', 'paintWet']) assert.ok(b.includes(`export const ${fn}`) || b.includes(`export function ${fn}`), fn);
  assert.ok(!/innerHTML/.test(b));
  const uses = {
    'js/reader/blocks/tactile.js': ['impressSheet(', 'glassPane(', 'bakeDents(', 'bakeLayer('],
    'js/reader/blocks/paper.js': ['inkSheet('],
    'js/reader/blocks/horror.js': ['redactSheet('],
    'js/reader/blocks/screens.js': ['slapPoster(', 'bakeLayer(', "data-p3-skip"],
    'js/reader/blocks/compare.js': ['compareRoll('],
    'js/reader/blocks/deposit.js': ['passbookPrint(', 'glBook?.print('],
  };
  for (const [file, needles] of Object.entries(uses)) {
    const src = read(file);
    for (const n of needles) assert.ok(src.includes(n), `${file}: ${n}`);
    assert.ok(src.includes('paper3dOk(ctx)'), file);
  }
  // 3D로 그리는 동안 DOM은 투명하게, 넘겨받을 때만 서서히
  const css = read('css/reader.css') + read('css/tactile.css');
  for (const cls of ['.tc-impress.p3', '.tc-glass.p3', '.b-ink.p3', '.b-redact.p3', '.b-poster.p3', '.b-compare.p3', '.b-deposit.p3', '.p3-layer', '.b-poster.p3-img', '.tc-glass.p3-img']) assert.ok(css.includes(cls), cls);
});

test('기록 비교 두루마리: 경계 앞은 평평하고, 뒤는 둥글게 감겨 경계 근처(반지름 안)에만 머물러요', async () => {
  const { rollPoint } = await import('../js/reader/gl/paper3d-b.js');
  assert.deepEqual(rollPoint(-5, 9), [-5, 0]);
  for (let d = 0.5; d < 200; d += 3.7) {
    const [dx, z] = rollPoint(d, 9);
    assert.ok(Math.abs(dx) <= 9.0001 && z >= -1e-9 && z <= 18.0001, String(d));
  }
  // 반 바퀴 감기면 꼭대기 (높이 = 지름 쯤)
  assert.ok(rollPoint(Math.PI * 9, 9)[1] > 16);
});

test('4단계 소품: 편지·영수증·티켓·사진·달력·문서도 3D가 맡고, 안 되면 원래 DOM 그대로', () => {
  const c = read('js/reader/gl/paper3d-c.js');
  for (const fn of ['foldSheet', 'receiptPrint', 'ticketDrop', 'photoDrop', 'calendarTear', 'folderCover', 'playTimed']) assert.ok(c.includes(`export const ${fn}`) || c.includes(`export function ${fn}`), fn);
  assert.ok(!/innerHTML/.test(c));
  const uses = {
    'js/reader/blocks/letter.js': ['foldSheet(', 'bakeShade(', "'p3-shade'"],
    'js/reader/blocks/receipt.js': ['receiptPrint(', 'ticketDrop(', 'bakeShade('],
    'js/reader/blocks/photo.js': ['photoDrop('],
    'js/reader/blocks/calendar.js': ['calendarTear(', 'previousPage('],
    'js/reader/blocks/document.js': ['turnLeaf(', 'folderCover('],
  };
  for (const [file, needles] of Object.entries(uses)) {
    const src = read(file);
    for (const n of needles) assert.ok(src.includes(n), `${file}: ${n}`);
    assert.ok(src.includes('paper3dOk(ctx)') && src.includes('release3d('), file);
  }
  const css = read('css/reader.css');
  for (const cls of ['.b-letter.p3 .l-paper', '.b-photo.p3 .ph-frame', '.b-receipt.p3', '.b-calendar.p3', '.b-document.p3', '.l-paper.p3-shade::after', '.rc-receipt.p3-shade::after']) assert.ok(css.includes(cls), cls);
});

test('달력 어제 장: 날짜·요일은 하루 앞, D-day는 하루 더, 모르는 모양은 빈칸', async () => {
  const { previousPage } = await import('../js/reader/gl/paper3d-c.js');
  assert.deepEqual(previousPage({ date: '6월 12일', weekday: '수', text: 'D-100' }), { date: '6월 11일', weekday: '화', text: 'D-101' });
  assert.deepEqual(previousPage({ date: '6월 1일', weekday: '일' }), { date: '', weekday: '토', text: '' });
  assert.deepEqual(previousPage({ date: '오늘' }), { date: '어제', weekday: '', text: '' });
  assert.equal(previousPage({ date: '2026년 3월 9일' }).date, '2026년 3월 8일');
  assert.equal(previousPage({ date: '개학 날', text: '비 옴' }).date, '');
});

test('접히는 종이: 접힌 칸은 접힌 선에서 반지름만큼 둥글게 꺾이고, 다 펴면 평평, 겉 칸부터 펴져요', async () => {
  const { foldPoint, unfoldAngles, printProgress } = await import('../js/reader/gl/paper3d-c.js');
  assert.deepEqual(foldPoint(30, 0, 2), [30, 0]);
  // 완전히 접히면 접힌 선 뒤로 돌아가 지름(2r) 높이에 겹쳐 놓여요
  const [along, up] = foldPoint(30, Math.PI, 2);
  assert.ok(along < 0 && Math.abs(up - 4) < 1e-9);
  const [a0, b0] = unfoldAngles([1 / 6, -1 / 6], 0, 0.1);
  assert.ok(Math.abs(a0 - Math.PI) < 1e-9 && Math.abs(b0 - Math.PI) < 1e-9);
  const [a1, b1] = unfoldAngles([1 / 6, -1 / 6], 0.3, 0.1);
  assert.ok(a1 < b1); // 위 칸이 먼저
  const [a2, b2] = unfoldAngles([1 / 6, -1 / 6], 5, 0.1);
  assert.ok(Math.abs(a2 - 0.1) < 1e-9 && Math.abs(b2 - 0.1) < 1e-9);
  // 영수증 출력은 0에서 1까지 줄어들지 않고 올라가요
  let last = 0;
  for (let t = 0; t <= 1.6; t += 0.01) { const p = printProgress(t, 1.5); assert.ok(p >= last - 1e-9 && p <= 1); last = p; }
  assert.equal(printProgress(2, 1.5), 1);
});

test('5단계: 주사위·다이얼 자물쇠·손전등도 3D가 맡고, 안 되면 원래 DOM 그대로 (캐비닛은 그대로)', () => {
  const g = read('js/reader/gl/props3d.js');
  for (const fn of ['diceRoll', 'bakeDie', 'dialLock', 'flashWall', 'roundedBox']) assert.ok(g.includes(`export const ${fn}`) || g.includes(`export function ${fn}`), fn);
  const dice = read('js/reader/blocks/dice.js'), input = read('js/reader/blocks/input.js'), horror = read('js/reader/blocks/horror.js');
  assert.ok(dice.includes('diceRoll(') && dice.includes('bakeDie(') && dice.includes('paper3dOk(ctx)'));
  assert.ok(input.includes('dialLock(') && input.includes('block.dial && digits && paper3dOk(ctx)') && input.includes('spun[i] += d'));
  assert.ok(horror.includes('flashWall(') && horror.includes("if (block.cabinet) return drawCabinet(block, ctx);"));
  for (const block of [{ type: 'dice' }, { type: 'flashlight' }, { type: 'input', style: 'lock', dial: true }]) assert.ok(isGlBlock(block), block.type);
  assert.ok(!isGlBlock({ type: 'input', style: 'lock' })); // 키패드 자물쇠는 그대로
  const css = read('css/reader.css');
  for (const cls of ['.die.dz-3d', '.b-lock.p3 .lk-wheel', '.b-flash.p3 .fl-dark']) assert.ok(css.includes(cls), cls);
});

test('주사위: 마주 보는 면의 합은 7, 튀는 높이는 0에서 끝나고, 정한 면이 위(카메라 쪽)로 와요', async () => {
  const { DIE_FACES, PIPS, bounceHeight } = await import('../js/reader/gl/props3d.js');
  for (let i = 0; i < 6; i += 2) assert.equal(DIE_FACES[i] + DIE_FACES[i + 1], 7);
  for (let n = 1; n <= 6; n++) assert.equal(PIPS[n].length, n);
  assert.equal(bounceHeight(1), 0);
  for (let u = 0; u < 1; u += 0.01) assert.ok(bounceHeight(u) >= 0 && bounceHeight(u) <= 1);
});
