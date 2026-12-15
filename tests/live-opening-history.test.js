import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';
import { drawLive } from '../js/reader/blocks/live.js';

const parse = (body) => parseStory('# 첫 방송\n\n[방송: 라디오]\n  군중 채팅: 끄기\n' + body);
const prepared = (result) => Object.values(prepareStory(result.story).story.scenes)[0].blocks[0];
const intro = '  화면: 밤하늘\n  (0초)A: 먼저 왔어요\n  (0초)B: 반가워요\n  (2초)C: 어서 와요';
test('방송 (0초)는 첫 화면에 넣을 채팅만 기록하고 양수 타이밍은 보존한다', () => {
  const result = parse(intro);
  assert.deepEqual(result.issues, []);
  assert.deepEqual(prepared(result).items, [
    {screen:'밤하늘'}, {from:'A',text:'먼저 왔어요',history:true},
    {from:'B',text:'반가워요',history:true}, {from:'C',text:'어서 와요',delay:2000}
  ]);
  for (const src of [intro+'\n  (0초)D: 너무 늦음', '  (0초)스트리머: 말', '  (1초)화면: 낮\n  (0초)D: 너무 늦음']) {
    assert.ok(parse(src).issues.some(i => i.message.includes('(0초)')));
  }
});

test('이전 채팅은 첫 렌더에 한 번, 새 채팅은 지정 시각에 한 번 보인다', async (t) => {
  class Element {
    children = [];
    className = '';
    classList = {remove() {}, add() {}};
    isConnected = true;
    scrollTop = 0;
    clientHeight = 3;
    get scrollHeight() { return this.children.length; }
    constructor(tag) { this.tag = tag; }
    append(node) { this.children.push(node); }
    setAttribute() {}
    find(cls) {
      if (this.className.split(' ').includes(cls)) return this;
      for (const child of this.children) {
        const result = child.find(cls);
        if (result) return result;
      }
    }
  }
  const prior = {Node:globalThis.Node, document:globalThis.document};
  globalThis.Node = Element;
  globalThis.document = {createElement: tag => new Element(tag)};
  const timers = [];
  t.mock.method(globalThis, 'setTimeout', (fn, ms) => { timers.push({fn,ms}); return 1; });
  try {
    let current;
    const ctx = {text: s => s, append: el => { current = el; }, wait: () => Promise.resolve()};
    const block = prepared(parse(intro));
    const messages = () => current.find('lv-chat').children.map(row => row.find('lv-text').textContent);
    const finished = drawLive(block, ctx);
    assert.equal(current.find('lv-scene').textContent, '밤하늘');
    assert.deepEqual(messages(), ['먼저 왔어요', '반가워요']);
    assert.equal(timers[0].ms, 2000);
    timers.shift().fn();
    await finished;
    assert.deepEqual(messages(), ['먼저 왔어요', '반가워요', '어서 와요']);
    drawLive(block, {...ctx,instant:true});
    assert.deepEqual(messages(), ['먼저 왔어요', '반가워요', '어서 와요']);
  } finally {
    for (const [name,value] of Object.entries(prior)) {
      if (value === undefined) delete globalThis[name];
      else globalThis[name] = value;
    }
  }
});
