import test from 'node:test';
import assert from 'node:assert/strict';
import { createCutLog } from '../js/reader/one-cut.js';

class ElementStub {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.listeners = new Map();
    this.classList = { contains: (name) => String(this.className ?? '').split(' ').includes(name) };
  }

  get childElementCount() { return this.children.length; }

  setAttribute(key, value) { this[key] = value; }
  addEventListener(event, callback) { this.listeners.set(event, callback); }
  isWithin(parent) { return this.parent === parent || this.parent?.isWithin(parent); }
  contains(node) { return node === this || Boolean(node?.isWithin(this)); }
  focus() { document.activeElement = this; }

  insertBefore(node, before) {
    if (node.parent) node.parent.children.splice(node.parent.children.indexOf(node), 1);
    const index = before ? this.children.indexOf(before) : this.children.length;
    this.children.splice(index, 0, node);
    node.parent = this;
  }

  append(...nodes) { for (const node of nodes) this.insertBefore(node, null); }
  prepend(...nodes) { const before = this.children[0]; for (const node of nodes) this.insertBefore(node, before); }
}

test('한 컷 기록은 화면 요소를 그대로 접고 복원하며 과거 응답이 활성 컷을 훔치지 않는다', () => {
  const documentBefore = globalThis.document;
  const nodeBefore = globalThis.Node;
  globalThis.document = { createElement: (tag) => new ElementStub(tag), activeElement: null };
  globalThis.Node = ElementStub;
  try {
    const log = new ElementStub('div');
    const cut = createCutLog(log);
    const title = new ElementStub('h2');
    title.className = 'scene-title';
    cut.append(title, cut.newUnit());
    const unitA = cut.newUnit();
    const lineA = new ElementStub('p');
    cut.append(lineA, unitA);
    cut.setMode(true);
    assert.equal(cut.disclosure.hidden, true, '장면 제목만 지난 기록이면 토글을 보이지 않는다');
    assert.deepEqual(log.children, [lineA]);

    const lineB = new ElementStub('p');
    const controlB = new ElementStub('button');
    const unitB = cut.newUnit();
    cut.append(lineB, unitB);
    cut.append(controlB, unitB);
    assert.deepEqual(log.children, [lineB, controlB]);
    assert.equal(cut.disclosure.hidden, false);

    const lateA = new ElementStub('p');
    cut.append(lateA, unitA);
    assert.deepEqual(log.children, [lineB, controlB]);
    const past = cut.disclosure.children[1];
    assert.deepEqual(past.children, [title, lineA, lateA]);

    cut.disclosure.open = true;
    assert.equal(cut.reviewing(), true);
    const next = new ElementStub('p');
    cut.append(next, cut.newUnit());
    assert.equal(cut.reviewing(), false);
    assert.deepEqual(log.children, [next]);

    cut.setMode(false);
    assert.equal(cut.disclosure.hidden, true);
    assert.deepEqual(log.children, [title, lineA, lateA, lineB, controlB, next]);
  } finally {
    globalThis.document = documentBefore;
    globalThis.Node = nodeBefore;
  }
});
