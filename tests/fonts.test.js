// 글꼴 규칙: 사이트에 넣는 글꼴 파일은 SIL OFL 무료 글꼴만 (SUITE · Gowun Dodum · 메신저 손글씨 Nanum Pen Script)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const ALLOWED = ['SUITE Variable', 'Gowun Dodum', 'Nanum Pen Script'];
const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const dirs = readdirSync(new URL('css/fonts/', root));

test('글꼴 폴더마다 SIL OFL 1.1 라이선스가 있고, @font-face 이름은 허용된 것뿐', () => {
  for (const d of dirs) {
    const license = read(`css/fonts/${d}/LICENSE`);
    assert.match(license, /SIL Open Font License,?\s+Version 1\.1/i, `${d} 라이선스`);
    const css = readdirSync(new URL(`css/fonts/${d}/`, root)).filter((f) => f.endsWith('.css')).map((f) => read(`css/fonts/${d}/${f}`)).join('\n');
    for (const [, name] of css.matchAll(/font-family:\s*'([^']+)'/g)) assert.ok(ALLOWED.includes(name), `${d}: ${name}은 허용 목록에 없어요`);
  }
});

test('다른 CSS·HTML은 그 밖의 글꼴 파일을 불러오지 않는다 (@font-face·외부 글꼴 주소 없음)', () => {
  for (const f of ['tokens.css', 'reader.css', 'platform.css', 'editor.css', 'write.css']) {
    const css = read(`css/${f}`);
    assert.ok(!/@font-face|@import|fonts\.googleapis|cdn\./.test(css), f);
  }
  for (const h of readdirSync(new URL('./', root)).filter((f) => f.endsWith('.html'))) {
    for (const [, href] of read(h).matchAll(/href="(css\/fonts\/[^"]+)"/g)) {
      assert.ok(existsSync(new URL(href, root)), `${h}: ${href}`);
    }
    assert.ok(!/fonts\.googleapis|cdn\.jsdelivr/.test(read(h)), h);
  }
});

test('글꼴 변수의 첫 글꼴은 허용된 것 (뒤는 파일 못 받았을 때의 휴대폰 기본 글꼴)', () => {
  const tokens = read('css/tokens.css');
  for (const v of ['--font-sans', '--font-round', '--font-hand', '--font-mono']) {
    const first = tokens.match(new RegExp(`${v}:\\s*'([^']+)'`))?.[1];
    assert.ok(ALLOWED.includes(first), `${v}: ${first}`);
  }
  assert.ok(!/--font-serif/.test(tokens), '명조 변수는 없어졌어요');
});
