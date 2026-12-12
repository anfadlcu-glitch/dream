import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('paper-prop artwork is local and both reading and editor previews load the same responsive skin', () => {
  for (const file of ['postit-curl.svg', 'journal-ribbon.svg', 'journal-cat.svg']) {
    const svg = read('assets/paper-props/' + file);
    assert.match(svg, /^<svg\b[^>]*\bwidth="[^"]+"[^>]*\bheight="[^"]+"/);
    assert.doesNotMatch(svg, /<script|<foreignObject|\b(?:href|src)="https?:/i);
  }
  for (const entry of ['read.html', 'editor.html', 'write.html']) {
    const html = read(entry);
    assert.match(html, /css\/paper-props\.css\?v=\d+/);
    assert.match(html, /gowunbatang\/face\.css/);
  }
  const screens = read('js/reader/blocks/screens.js');
  assert.match(screens, /pin: false/);
  assert.match(screens, /bakeSheet\(note, fronts\[i\], PIN_PAD, items\[i\]\.sign, false\)/);
  assert.match(read('js/reader/blocks/journal.js'), /if \(team && doodles\.length\)/);
});
