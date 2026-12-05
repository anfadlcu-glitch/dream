import test from 'node:test';
import assert from 'node:assert/strict';
import { applyCutFocus, clearCuts, drawCut } from '../js/reader/blocks/cut.js';

class TestNode {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.attributes = {};
    this.classes = new Set();
    this.classList = { add: (name) => this.classes.add(name), remove: (name) => this.classes.delete(name) };
    this.style = { setProperty: () => {} };
  }

  set className(value) { this.classes = new Set(value.split(/\s+/).filter(Boolean)); }
  setAttribute(key, value) { this.attributes[key] = value; }
  append(node) { this.children.push(node); node.parent = this; }
  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((node) => node !== this);
    this.parent = null;
  }
}

test('시각 컷은 독서 흐름을 막지 않고, 쌓이지 않으며, 날짜는 애니메이션 없이도 읽을 수 있다', () => {
  const formerDocument = globalThis.document;
  const formerNode = globalThis.Node;
  globalThis.document = { createElement: (tag) => new TestNode(tag) };
  globalThis.Node = TestNode;
  const stage = new TestNode('main');
  const log = new TestNode('div');
  const append = (node) => { log.append(node); applyCutFocus(stage, node); };
  const ctx = { stage, text: (text) => text, append };
  try {
    drawCut({ style: 'door' }, ctx);
    assert.equal(stage.children.length, 1);
    assert.equal(stage.children[0].attributes['aria-hidden'], 'true');
    assert.equal(stage.children[0].children.length, 2);
    drawCut({ style: 'quiet' }, ctx);
    assert.equal(stage.children.length, 1);
    assert.ok(stage.children[0].classes.has('cut-quiet'));
    clearCuts(stage);
    assert.equal(stage.children.length, 0);

    drawCut({ style: 'date', text: '사고 당일 23:40' }, { ...ctx, reduceMotion: true });
    drawCut({ style: 'date', text: '사고 당일 23:40' }, { ...ctx, instant: true });
    assert.equal(stage.children.length, 0);
    assert.deepEqual(log.children.map((node) => node.textContent), ['사고 당일 23:40', '사고 당일 23:40']);

    drawCut({ style: 'focus' }, ctx);
    const focused = new TestNode('p');
    const later = new TestNode('p');
    append(focused);
    append(later);
    assert.ok(focused.classes.has('cut-focus-line'));
    assert.ok(!later.classes.has('cut-focus-line'));
    clearCuts(stage);
    assert.ok(!focused.classes.has('cut-focus-line'));
  } finally {
    clearCuts(stage);
    globalThis.document = formerDocument;
    globalThis.Node = formerNode;
  }
});
