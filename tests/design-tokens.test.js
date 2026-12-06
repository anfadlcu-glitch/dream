// 디자인 토큰 검사: 색·글꼴 값은 css/tokens.css 한 곳에서만 정해요.
// 다른 CSS에 색 값(#fff, rgb(...) 등)을 직접 쓰면 이 테스트가 실패합니다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const CSS_FILES = readdirSync(new URL('../css/', import.meta.url)).filter((f) => f.endsWith('.css') && f !== 'tokens.css');
const HTML_FILES = ['index.html', 'read.html', 'editor.html', 'account.html', 'work.html', 'write.html'];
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
    const sheets = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)">/g)].map((m) => m[1].split('?')[0]);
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

const block = (selector) => {
  const at = tokens.indexOf(selector);
  return tokens.slice(at, tokens.indexOf('\n}', at));
};
const valueIn = (css, name) => css.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim();

test('기본은 밝은 화면, 어두운 화면은 [data-mode=dark]에서 예전 누아르 그대로', () => {
  const root = block(':root {');
  const dark = block(":root[data-mode='dark']");
  const value = (name) => valueIn(root, name);
  assert.equal(value('--color-bg'), '#FFFFFF');
  assert.equal(value('--color-border'), 'rgb(0 0 0 / 0.10)');
  assert.equal(valueIn(dark, '--color-bg'), '#09090B');
  assert.equal(valueIn(dark, '--color-border'), 'rgb(255 255 255 / 0.10)');
  // 어두운 화면이 밝은 화면의 색 이름을 빠짐없이 덮어씀 (한쪽만 바뀌는 색이 없게)
  const names = (css) => new Set([...css.matchAll(/(--color-[\w-]+)\s*:/g)].map((m) => m[1]));
  const missing = [...names(root)].filter((n) => !names(dark).has(n) && !/^--color-(text-on-dark|character-fallback|system-text|badge-other|paper|ink|uv-|reagent)/.test(n));
  assert.deepEqual(missing.filter((n) => !valueIn(root, n)?.startsWith('var(')), []);
  assert.equal(value('--line-height-body'), '1.7');
  assert.equal(value('--tap-min'), '52px');
  for (const name of ['--radius-sm', '--radius-card', '--radius-pill']) assert.ok(parseFloat(value(name)) <= 4, name);
  // 2026-12 개편: 보기 쉽게 조금 키움 (그래도 과하게는 아님)
  assert.equal(value('--text-list-title'), '16px');
  assert.ok(parseFloat(value('--text-detail-title')) >= 20 && parseFloat(value('--text-detail-title')) < 24);
  assert.equal(value('--text-small'), '13.5px');
  assert.ok(parseFloat(value('--text-meta')) >= 12 && parseFloat(value('--text-meta')) <= 13);
});

// ── 글자 대비 (WCAG): 본문 7:1 이상 권장, 보조 글자도 작은 글씨 기준 4.5:1 이상 ──
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (rgb) => {
  const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const over = (fg, alpha, bg) => fg.map((v, i) => Math.round(v * alpha + bg[i] * (1 - alpha)));
const alphaIn = (css, name) => Number(valueIn(css, name).match(/\/ ([\d.]+)\)/)[1]);

for (const [mode, selector, ink] of [['밝은', ':root {', [0, 0, 0]], ['어두운', ":root[data-mode='dark']", [255, 255, 255]]]) {
  test(`${mode} 화면 글자 대비가 충분하다 (본문·소개·메타·버튼·강조)`, () => {
    const css = block(selector);
    const v = (n) => hex(valueIn(css, n));
    const bg = v('--color-bg');
    const card = v('--color-surface');
    assert.ok(contrast(v('--color-text'), bg) >= 7, '본문');
    for (const name of ['--color-text-soft', '--color-text-muted', '--color-text-faint']) {
      for (const base of [bg, card]) {
        const c = contrast(over(ink, alphaIn(css, name), base), base);
        assert.ok(c >= 4.5, `${name} ${c.toFixed(2)}:1`);
      }
    }
    assert.ok(contrast(v('--color-text-on-primary'), v('--color-primary')) >= 7, '꽉 찬 주요 버튼');
    assert.ok(contrast(v('--color-accent-strong'), bg) >= 4.5, '강조 글자');
    assert.ok(contrast(v('--color-system-label'), bg) >= 4.5, '시스템창 제목');
  });
}

test('기본 대화방(노랑) 말풍선 글자가 잘 읽힌다', () => {
  const root = block(':root {');
  const v = (n) => hex(valueIn(root, n));
  assert.ok(contrast(v('--color-bubble-mine-text'), v('--color-bubble-mine')) >= 7);
  assert.ok(contrast(v('--color-bubble-other-text'), v('--color-bubble-other')) >= 7);
  assert.ok(contrast(v('--color-chat-text'), v('--color-chat-area')) >= 7);
});

test('메신저 테마·배경: 모든 이름에 색이 있고, 말풍선·방 글자가 잘 읽힌다', async () => {
  const { MESSENGER_LOOK } = await import('../js/engine/story.js');
  const rule = (cls) => tokens.match(new RegExp(`\\.b-messenger\\.${cls}\\s*\\{([^}]*)\\}`))?.[1] ?? '';
  const v = (css, n) => valueIn(css, n);
  for (const t of MESSENGER_LOOK.theme) {
    const css = rule(`mt-${t}`);
    assert.ok(css, `mt-${t} 없음`);
    assert.ok(contrast(hex(v(css, '--color-bubble-mine-text')), hex(v(css, '--color-bubble-mine'))) >= 4.5, `${t} 내 말풍선`);
    assert.ok(contrast(hex(v(css, '--color-bubble-other-text')), hex(v(css, '--color-bubble-other'))) >= 4.5, `${t} 상대 말풍선`);
  }
  for (const b of MESSENGER_LOOK.bg) {
    const css = rule(`mb-${b}`);
    assert.ok(css, `mb-${b} 없음`);
    assert.ok(contrast(hex(v(css, '--color-chat-text')), hex(v(css, '--color-chat-area'))) >= 7, `${b} 방 글자`);
    assert.ok(contrast(hex(v(css, '--color-unread')), hex(v(css, '--color-chat-area'))) >= 4.5, `${b} 안 읽음 1`);
  }
  // 말풍선 색 테마는 1 색을 정하지 않음(배경이 정함). 어두운 방만 예외로 자기 배경과 함께
  for (const t of MESSENGER_LOOK.theme.filter((x) => x !== 'dark')) assert.ok(!/--color-unread/.test(rule(`mt-${t}`)), `mt-${t}는 1 색을 정하지 않아요`);
  {
    const css = rule('mt-dark');
    assert.ok(contrast(hex(v(css, '--color-unread')), hex(v(css, '--color-chat-area'))) >= 4.5);
  }
});

test('GitHub Pages 배포: 읽기·편집 미리보기에만 유튜브 프레임 허용, 나머지 CSP·상대 경로 유지', async () => {
  const { SUPABASE_URL } = await import('../js/platform/config.js');
  const { readdirSync } = await import('node:fs');
  const pages = readdirSync(new URL('../', import.meta.url)).filter((f) => f.endsWith('.html'));
  assert.ok(pages.includes('index.html'), '저장소 맨 위에 index.html');
  const policies = new Set();
  for (const page of pages) {
    const html = readFileSync(new URL(`../${page}`, import.meta.url), 'utf8');
    const csp = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
    assert.ok(csp, `${page}: CSP 없음`);
    assert.match(csp, /script-src 'self';/);
    assert.ok(csp.includes(`connect-src 'self' ${SUPABASE_URL};`), `${page}: CSP의 서버 주소가 config.js와 달라요`);
    const allowedPreview = ['read.html', 'write.html', 'editor.html'].includes(page);
    const frameRules = csp.split(';').map((rule) => rule.trim()).filter((rule) => rule.startsWith('frame-src '));
    assert.deepEqual(frameRules, allowedPreview ? ['frame-src https://www.youtube-nocookie.com'] : [], page);
    policies.add(csp.replace(' frame-src https://www.youtube-nocookie.com;', ''));
    for (const [, url] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      assert.ok(!url.startsWith('/') && !/^https?:/.test(url), `${page}: ${url}는 상대 경로가 아니에요`);
    }
  }
  assert.equal(policies.size, 1, '페이지마다 CSP가 같아야 해요');
});
