import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { createStorage } from '../js/engine/storage.js';
import { SCREEN_FX, screenFxOptions, fxStrengthMax } from '../js/engine/screen-fx.js';
import { CINEMATIC_EFFECTS } from '../js/engine/screen-effects.js';
import { readFxTag, writeFxTag } from '../js/editor/write/fx-tag.js';
import { fxGroups } from '../js/editor/write/fx-visual.js';
import { presetStore, fitPreset, PRESET_MAX } from '../js/editor/write/control-panel.js';
import { visualBlockTitle } from '../js/editor/write/visual-blocks.js';

const first = (text) => { const p = parseStory(`# 시작\n${text}`); return [Object.values(p.story.scenes)[0].blocks[0], p.issues]; };

test('슬라이더 값(퍼센트)이 원고에 적히고 그대로 다시 읽혀요', () => {
  const tag = readFxTag('[소리: 비] [효과: 비] 비가 왔다.');
  assert.deepEqual([tag.before, tag.after], ['[소리: 비] ', '비가 왔다.']);
  const raw = writeFxTag(tag, { amount: 1.3, scale: 1.2, strength: 0.6, color: '#123456', ms: 2500 }, tag.after);
  assert.equal(raw, '[소리: 비] [효과: 비 | 양: 130% | 크기: 120% | 세기: 60% | #123456 | 2.5초] 비가 왔다.');
  const [b, issues] = first(raw.replace('[소리: 비] ', ''));
  assert.deepEqual(issues, []);
  assert.deepEqual([b.screenAmount, b.screenScale, b.screenStrength, b.screenColor, b.screenMs], [1.3, 1.2, 0.6, '#123456', 2500]);
  assert.equal(writeFxTag(tag, { amount: 1.7 }, tag.after), '[소리: 비] [효과: 비 | 많이] 비가 왔다.', '이름이 있는 값은 이름으로');
  assert.equal(writeFxTag(tag, {}, '첫 줄\n\n둘째 줄\n'), '[소리: 비] [효과: 비] 첫 줄\n둘째 줄');
});

test('모든 효과: 조절 항목마다 값을 끝까지 올리고 내려도 오류 없이 되돌아와요', () => {
  const all = [...SCREEN_FX.filter((f) => screenFxOptions(f).length).map((f) => `[효과: ${f.words[0]}]`), ...CINEMATIC_EFFECTS.map((e) => `[화면: ${e.label}]`)];
  assert.ok(all.length > 35);
  for (const head of all) {
    const tag = readFxTag(`${head} 문장`);
    assert.ok(tag, head);
    for (const end of ['min', 'max']) {
      const want = {};
      for (const c of fxGroups(tag).flatMap((g) => g.controls)) if (c.type === 'range') { assert.ok(c.base >= c.min && c.base <= c.max, `${head} ${c.key}`); want[c.key] = c[end]; }
      const again = readFxTag(writeFxTag(tag, want, '문장'));
      for (const [k, v] of Object.entries(want)) assert.equal(again.options[k] ?? 1, v, `${head} ${k} ${end}`);
      assert.deepEqual(first(writeFxTag(tag, want, '문장'))[1], [], head);
    }
  }
});

test('세기는 맞는 효과에만, 정해진 범위로만 남아요', () => {
  assert.equal(first('[효과: 지진 | 세기: 200%] 쾅')[0].screenStrength, 2);
  assert.equal(first('[효과: 번쩍 | 세기: 200%] 쾅')[0].screenStrength, 1, '덮개는 100%까지');
  assert.equal(fxStrengthMax(SCREEN_FX.find((f) => f.id === 'meteor')), 0);
  const raw = parseStory('# 시작\n문장').story;
  Object.values(raw.scenes)[0].blocks.unshift({ type: 'effect', effect: 'quake', screenStrength: 99 }, { type: 'effect', effect: 'meteor', screenStrength: 1 },
    { type: 'effect', effect: 'rain', screenStrength: 'url(x)' }, { type: 'narration', text: 'a', screenStrength: 1 });
  assert.deepEqual(Object.values(prepareStory(raw).story.scenes)[0].blocks.slice(0, 4).map((b) => b.screenStrength), [2, undefined, undefined, undefined]);
});

test('보며 고치기는 조절할 수 있는 효과에만 열려요', () => {
  assert.equal(visualBlockTitle({ type: 'narration', raw: '[효과: 꽃잎] 봄이었다.', block: {} }), '화면 효과 보며 고치기');
  assert.equal(visualBlockTitle({ type: 'effect', raw: '[화면: 문틈 빛]', block: {} }), '화면 효과 보며 고치기');
  for (const raw of ['그냥 문장', '[효과: 진동]', '[화면: 장면 다크]', '문장 속 [효과: 비]']) assert.equal(visualBlockTitle({ type: 'narration', raw, block: {} }), '', raw);
});

test('프리셋: 저장·덮어쓰기·지우기, 개수 제한, 다른 효과에는 맞는 값만', () => {
  const store = presetStore('fx', createStorage({ backend: null }));
  assert.equal(store.save('  ', {}), false);
  store.save('첫눈', { amount: 2 });
  store.save('첫눈', { amount: 3, strength: 0.5, ms: 5000 });
  assert.deepEqual(store.list(), [{ name: '첫눈', values: { amount: 3, strength: 0.5, ms: 5000 } }]);
  for (let i = 1; i < PRESET_MAX; i++) assert.equal(store.save(`p${i}`, {}), true);
  assert.equal(store.save('넘침', {}), false);
  store.remove('첫눈');
  assert.equal(store.list().length, PRESET_MAX - 1);
  const controls = fxGroups(readFxTag('[효과: 번쩍]')).flatMap((g) => g.controls);
  assert.deepEqual(fitPreset({ amount: 3, strength: 2, color: 'red;x', ms: 99999 }, controls), { color: null, strength: 1, ms: 10000 });
});

test('저장소가 막혀도 멈추지 않고 메모리에 남아요', () => {
  const store = presetStore('fx', createStorage({ backend: { getItem() { throw new Error('막힘'); }, setItem() { throw new Error('막힘'); }, removeItem() {} } }));
  assert.equal(store.save('비', { ms: 1000 }), true);
  assert.equal(store.list().length, 1);
  assert.equal(store.isPersistent(), false);
});

test('색은 모두 tokens.css에서', () => {
  const css = readFileSync('css/fx-visual.css', 'utf8'), tokens = readFileSync('css/tokens.css', 'utf8');
  for (const f of ['css/fx-visual.css', 'js/editor/write/fx-visual.js', 'js/editor/write/control-panel.js']) assert.doesNotMatch(readFileSync(f, 'utf8'), /#[0-9a-fA-F]{3,8}\b|\brgba?\(/, f);
  for (const [, name] of css.matchAll(/var\((--color-[\w-]+)/g)) assert.ok(tokens.includes(`${name}:`), name);
});
