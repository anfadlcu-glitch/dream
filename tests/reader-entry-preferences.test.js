import test from 'node:test';
import assert from 'node:assert/strict';
import { createStorage } from '../js/engine/storage.js';
import { hasReaderSound, soundPreference, readerNameSetup, rememberReaderNames } from '../js/reader/entry-preferences.js';
import { nameScreen, soundNotice } from '../js/reader/screens.js';

const title = (fields, meta = {}) => ({ reader: { fields }, meta });
const one = title({ 이름: { default: '유나' } });
const two = title({ 이름: { default: '민지' } });
const many = title({ 이름: { default: '나영' }, 성: { default: '김' } });
const none = title({});

test('다른 작품과 다음 화에 이름 재사용: 별도 이름이 없는 작품은 안 물어보고 기존 값은 지우지 않는다', () => {
  const data = new Map();
  const backend = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  const storage = createStorage({ backend });
  assert.deepEqual(readerNameSetup(one, storage.get('names')).askFor, ['이름']);
  assert.deepEqual(rememberReaderNames(storage, one, { 이름: '  하윤  ' }), { 이름: '하윤' });
  const newTab = createStorage({ backend });
  assert.deepEqual(readerNameSetup(two, newTab.get('names')), { lastNames: { 이름: '하윤' }, askFor: [], resolved: { 이름: '하윤' } });
  assert.deepEqual(readerNameSetup(none, newTab.get('names')).resolved, {});
  assert.deepEqual(readerNameSetup(many, newTab.get('names')).askFor, ['성']);
  rememberReaderNames(newTab, many, { 성: '이', __testUnrecognizedInput: 'other' });
  assert.deepEqual(newTab.get('names'), { 이름: '하윤', 성: '이' });
  assert.deepEqual(readerNameSetup(many, newTab.get('names'), { 이름: '지난 세이브' }).resolved, { 이름: '지난 세이브', 성: '이' });
});

test('빈칸을 선택하면 다시 묻지 않고 작품마다 원래 기본 이름을 쓴다. 이후 바꿀 수도 있다', () => {
  const storage = createStorage({ backend: null });
  assert.deepEqual(rememberReaderNames(storage, one, { 이름: '' }), { 이름: '유나' });
  assert.deepEqual(readerNameSetup(two, storage.get('names')).askFor, []);
  assert.deepEqual(readerNameSetup(two, storage.get('names')).resolved, { 이름: '민지' });
  rememberReaderNames(storage, two, { 이름: '라온' });
  assert.deepEqual(readerNameSetup(one, storage.get('names')).resolved, { 이름: '라온' });
});

test('소리 없는 작품은 고지하지 않고, 이전 효과음 ON/OFF 선택은 이미 설정한 것으로 본다', () => {
  assert.equal(hasReaderSound(none), false);
  assert.equal(hasReaderSound(title({}, { hasSound: true })), true);
  assert.equal(hasReaderSound(title({}, { backgroundSound: 'rain' })), true);
  assert.equal(hasReaderSound({ ...none, scenes: { intro: { blocks: [{ type: 'dialogue', format: { anim: 'typewriterSound' } }] } } }), true);
  assert.equal(soundPreference({ dark: true }), null);
  assert.equal(soundPreference({ sfxMuted: true }), 'muted');
  assert.equal(soundPreference({ sfxMuted: false }), 'on');
});

test('실제 입구 UI: 이름에서 새 입력칸만 표시하고, 첫 소리 설정은 무음과 소리 켜기를 모두 전달한다', () => {
  class Element {
    constructor(tag) { this.tag = tag; this.children = []; this.attrs = {}; this.events = {}; this.value = ''; this.classList = { add() {}, remove() {} }; }
    append(...children) { for (const child of children) child.parent = this; this.children.push(...children); }
    setAttribute(key, value) { this.attrs[key] = value; if (key === 'value') this.value = value; }
    addEventListener(key, cb) { this.events[key] = cb; }
    querySelector(q) { return walk(this).slice(1).find(x=>q[0]==='.' ? x.className?.split(' ').includes(q.slice(1)) : x.tag===q); }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(x => x !== this); }
    focus() {}
  }
  const walk = (x) => [x, ...x.children.flatMap(walk)];
  const savedDom = { document: globalThis.document, Node: globalThis.Node };
  globalThis.Node = Element;
  globalThis.document = { body: new Element('body'), createElement: (t) => new Element(t),
    createTextNode: (t) => Object.assign(new Element('text'), { textContent: t }), addEventListener() {}, removeEventListener() {} };
  try {
    let submitted;
    const f = nameScreen({ story: many, askFor: ['성'], lastNames: { 이름: '나영' }, onSubmit: (raw) => { submitted = raw; }, onBack() {} });
    assert.deepEqual(walk(f).filter(x => x.tag === 'input').map(x => x.attrs.name), ['성']);
    f.events.submit({ preventDefault() {} });
    assert.deepEqual(submitted, { 성: '' });

    for (const [label, expected] of [['무음으로 읽기', false], ['소리 켜고 읽기', true]]) {
      const activation = { test: true };
      let result;
      soundNotice((...args) => { result = args; });
      const button = walk(document.body).find(x => x.textContent === label);
      button.events.click(activation);
      assert.deepEqual(result, [expected, activation]);
      assert.equal(document.body.children.length, 0);
    }
  } finally {
    for (const [key, value] of Object.entries(savedDom)) if (value === undefined) delete globalThis[key]; else globalThis[key] = value;
  }
});
