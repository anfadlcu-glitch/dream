import test from 'node:test';
import assert from 'node:assert/strict';
import { drawBench } from '../js/reader/blocks/sports-games.js';
import { readFile } from 'node:fs/promises';

class NodeStub {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.attrs = {};
    this.events = {};
    this.classes = new Set();
    this.styles = {};
    this.style = { setProperty: (name, value) => { this.styles[name] = value; } };
    this.classList = {
      add: (name) => this.classes.add(name),
      remove: (name) => this.classes.delete(name),
      toggle: (name, on) => on ? this.classes.add(name) : this.classes.delete(name),
      contains: (name) => this.classes.has(name),
    };
    this.isConnected = true;
  }
  setAttribute(name, value) {
    this.attrs[name] = value;
    if (name === 'disabled') this.disabled = true;
    if (name === 'hidden') this.hidden = true;
  }
  addEventListener(name, fn) { this.events[name] = fn; }
  append(...nodes) { this.children.push(...nodes); }
  focus() { document.activeElement = this; }
  querySelectorAll(tag) { return this.children.flatMap((node) => [
    ...(node.tag === tag ? [node] : []), ...node.querySelectorAll(tag),
  ]); }
  click() { if (!this.disabled) this.events.click?.(); }
}

test('작전타임 벤치: 탭·타이머·움직임·키보드 초점·기존 분기를 보존', async () => {
  const previous = { Node: globalThis.Node, document: globalThis.document };
  globalThis.Node = NodeStub;
  const visibility = new Set();
  globalThis.document = {
    createElement: (tag) => new NodeStub(tag), hidden: false,
    addEventListener: (_, cb) => visibility.add(cb),
    removeEventListener: (_, cb) => visibility.delete(cb),
  };
  try {
    const base = { items: ['수건', '물병', '얼음팩'], time: 15, success: { text: '성공했다' }, fail: { text: '늦었다' } };
    const render = (opts = {}, ctx = {}) => {
      let card, dispose;
      const choices = [];
      const result = drawBench({ ...base, ...opts }, {
        text: (text) => text, append: (node) => { card = node; },
        onDispose: (fn) => { dispose = fn; },
        onChoose: (index) => choices.push(index), ...ctx,
      });
      return { card, choices, result, dispose, buttons: card.querySelectorAll('button') };
    };
    const a = render({}, { reduceMotion: true });
    const [towel, water, ice, start] = a.buttons;
    assert.equal(towel.disabled, true);
    start.click();
    water.click();
    assert.equal(water.disabled, false);
    assert.match(a.card.children.at(-1).textContent, /수건 차례/);
    towel.click();
    assert.equal(towel.classList.contains('sg-bench-handed'), true);
    assert.equal(document.activeElement, water);
    assert.match(a.card.children[1].textContent, /물 좀!/);
    water.click();
    ice.click();
    assert.deepEqual(a.choices, [0]);
    assert.equal(a.card.children.at(-1).textContent, '성공했다');
    for (const img of a.card.querySelectorAll('img')) {
      const art = await readFile(new URL(img.attrs.src), 'utf8');
      assert.match(art, /<svg.*viewBox=/);
    }

    const moving = render({ items: ['테이프', '물병', '얼음팩', '수건'], mode: 'moving' });
    const first = moving.buttons[0];
    assert.match(first.querySelectorAll('img')[0].attrs.src, /kit\.svg$/);
    moving.buttons.at(-1).click();
    assert.equal(moving.card.classList.contains('sg-moving'), true);
    moving.buttons[2].click();
    assert.equal(moving.buttons[2].disabled, true);
    assert.equal(first.disabled, false);
    moving.dispose();
    assert.equal(visibility.size, 0);

    const relaxed = render({ mode: 'moving' }, { timerOff: true });
    relaxed.buttons.at(-1).click();
    assert.equal(relaxed.card.classList.contains('sg-moving'), false);
    assert.equal(visibility.size, 0);
    relaxed.dispose();

    const timeout = render({ time: .02 });
    timeout.buttons.at(-1).click();
    await new Promise((resolve) => setTimeout(resolve, 70));
    assert.deepEqual(timeout.choices, [1]);
    assert.equal(timeout.card.children.at(-1).textContent, '늦었다');
    assert.equal(visibility.size, 0);

    const replay = render({}, { chosen: 0, instant: true });
    assert.equal(replay.result, 2);
    assert.equal(replay.card.children.at(-1).textContent, '성공했다');
    assert.deepEqual(replay.buttons, []);
  } finally {
    Object.assign(globalThis, previous);
  }
});
