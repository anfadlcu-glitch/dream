// 디자인 토큰 검사: 색·글꼴 값은 css/tokens.css 한 곳에서만 정해요.
// 다른 CSS에 색 값(#fff, rgb(...) 등)을 직접 쓰면 이 테스트가 실패합니다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const CSS_FILES = readdirSync(new URL('../css/', import.meta.url)).filter((f) => f.endsWith('.css') && f !== 'tokens.css');
const HTML_FILES = ['index.html', 'read.html', 'editor.html', 'account.html'];
const tokens = stripComments(read('css/tokens.css'));

/** 선언의 값 부분(: 뒤)에서 색 값을 찾음. rgb()/hsl() 안이 토큰(var)으로만 이뤄졌으면 괜찮음 */
function colorLiterals(css) {
  const found = [];
  for (const [, prop, value] of stripComments(css).matchAll(/([\w-]+)\s*:\s*([^;{}]+)/g)) {
    for (const m of value.matchAll(/#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(([^()]|\([^()]*\))*\)/g)) {
      if (m[0].startsWith('#') || /\d+%?\s*[,/ ]\s*\d/.test(m[0].replace(/var\([^)]*\)/g, ''))) found.push(`${prop}: ${m[0]}`);
    }
  }
  return found;
}

for (const file of CSS_FILES) {
  test(`${file}에는 색 값을 직접 쓰지 않는다 (tokens.css의 변수만)`, () => {
    assert.deepEqual(colorLiterals(read(`css/${file}`)), []);
  });
}

test('검사기 자체 확인: 색 값을 직접 쓰면 잡아낸다', () => {
  assert.equal(colorLiterals('.a { color: #fff; }').length, 1);
  assert.equal(colorLiterals('.a { box-shadow: 0 1px 2px rgb(0 0 0 / 0.1); }').length, 1);
  assert.equal(colorLiterals('.a { color: var(--color-text); }').length, 0);
  assert.equal(colorLiterals('/* #fff */ .a { color: var(--color-text); }').length, 0);
});

test('모든 페이지가 tokens.css를 다른 CSS보다 먼저 불러온다', () => {
  for (const file of HTML_FILES) {
    const html = read(file);
    const sheets = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1]);
    const at = sheets.indexOf('css/tokens.css');
    assert.ok(at >= 0, `${file}: tokens.css 없음`);
    for (const other of ['css/reader.css', 'css/platform.css', 'css/editor.css']) {
      if (sheets.includes(other)) assert.ok(sheets.indexOf(other) > at, `${file}: ${other}가 tokens.css보다 먼저 나옴`);
    }
  }
});

test('CSS·화면 코드에서 쓰는 디자인 토큰은 모두 tokens.css에 있다 (오타 방지)', () => {
  const defined = new Set([...tokens.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
  const sources = [...CSS_FILES.map((f) => read(`css/${f}`)), tokens, read('js/reader/renderer.js'), read('js/reader/blocks/profile.js')];
  const missing = new Set();
  for (const src of sources) {
    for (const [, name] of stripComments(src).matchAll(/var\((--(?:color|font|space|radius|shadow|gradient|blur|tap|reader|mask|icon)-[\w-]*)/g)) {
      if (!defined.has(name)) missing.add(name);
    }
  }
  assert.deepEqual([...missing], []);
});

test('스타일 가이드의 기본 색이 그대로 들어 있다', () => {
  const root = tokens.slice(tokens.indexOf(':root'), tokens.indexOf('}'));
  const value = (name) => root.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim();
  assert.equal(value('--color-bg'), '#FAF8F5');
  assert.equal(value('--color-text'), '#1E2028');
  assert.equal(value('--color-surface'), '#FFFFFF');
  assert.equal(value('--color-surface-muted'), '#F1F2F6');
  assert.equal(value('--color-border'), '#E5E7EB');
  assert.equal(value('--color-primary'), '#1E2235');
  assert.equal(value('--color-system-bg'), 'rgb(139 127 255 / 0.14)');
  assert.equal(value('--line-height-body'), '1.7');
  assert.equal(value('--tap-min'), '52px');
});

// ── 글자 대비 (WCAG): 본문 7:1 이상 권장, 보조 글자도 작은 글씨 기준 4.5:1 이상 ──
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (rgb) => {
  const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const over = (fg, alpha, bg) => fg.map((v, i) => Math.round(v * alpha + bg[i] * (1 - alpha)));

test('글자 대비가 충분하다 (본문·보조 글자·선택지 버튼)', () => {
  const bg = hex('#FAF8F5');
  const text = hex('#1E2028');
  const alpha = Number(tokens.match(/--color-text-muted:\s*rgb\(30 32 40 \/ ([\d.]+)\)/)[1]);
  assert.ok(contrast(text, bg) >= 7, '본문');
  assert.ok(contrast(over(text, alpha, bg), bg) >= 4.5, `보조 글자 ${contrast(over(text, alpha, bg), bg).toFixed(2)}:1`);
  assert.ok(contrast(hex('#FAF8F5'), hex('#1E2235')) >= 7, '남색 선택지 버튼');
});
