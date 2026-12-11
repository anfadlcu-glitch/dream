import test from 'node:test';
import assert from 'node:assert/strict';
import { drawNote, gentleNoteOpens } from '../js/reader/blocks/paper.js';
import { parseStory } from '../js/editor/parser.js';
import { prepareStory } from '../js/engine/story.js';

test('살짝 쪽지 문법은 기존 방향 퍼즐과 구별되고 진행 버튼 문구를 보존한다', () => {
  const { story: raw, issues } = parseStory('# 시작\n[접힌쪽지: 살짝] 봉투 | 저녁에 연락해.\n\n[접힌쪽지: 위] 단서 | 숨은 글.\n\n[엔딩: 끝]');
  assert.deepEqual(issues, []);
  const [note] = raw.scenes[raw.start].blocks;
  note.nextText = '쪽지 건네기';
  const { story } = prepareStory(raw);
  const [gentle, puzzle] = story.scenes[story.start].blocks;
  assert.equal(gentle.gesture, 'gentle');
  assert.equal(gentle.nextText, '쪽지 건네기');
  assert.equal(puzzle.gesture, undefined);
  assert.equal(puzzle.direction, 'up');
});

test('가벼운 쪽지는 탭과 짧은 스와이프를 받고 작은 오조작은 닫힌 상태로 돌아간다', () => {
  assert.equal(gentleNoteOpens(0, 0, 0), true);
  assert.equal(gentleNoteOpens(-20, 0, 20), true);
  assert.equal(gentleNoteOpens(0, 20, 20), true);
  assert.equal(gentleNoteOpens(14, 0, 14), false);
  assert.equal(gentleNoteOpens(0, 0, 16), false);
});

test('탭·밀기·취소·이어 읽기의 실제 핸들러가 구분되고 문구는 열기 전 스크린리더에서 숨는다', () => {
  class Element {
    constructor(tag) {
      this.tag = tag; this.children = []; this.attrs = {}; this.events = {};
      this.style = { setProperty() {} };
      this.classList = { add() {}, remove() {} };
    }
    setAttribute(k, v) { this.attrs[k] = v; if (k === 'hidden') this.hidden = true; }
    removeAttribute(k) { delete this.attrs[k]; }
    addEventListener(k, fn) { (this.events[k] ??= []).push(fn); }
    append(...els) { this.children.push(...els); }
    focus() {}
    fire(key, props = {}) { for (const run of this.events[key] ?? []) run({ clientX: 0, clientY: 0, pointerId: 1, preventDefault() {}, stopPropagation() {}, ...props }); }
  }
  const former = { Node: globalThis.Node, document: globalThis.document };
  globalThis.Node = Element;
  globalThis.document = { createElement: (tag) => new Element(tag), createTextNode: (s) => Object.assign(new Element('text'), { textContent: s }) };
  try {
    const draw = (gesture = 'gentle', chosen) => {
      let box; const calls = [];
      drawNote({ title: '접힌 쪽지', text: '연락처', direction: 'right', nextText: '쪽지 건네기', gesture }, {
        text: (s) => s, append: (el) => { box = el; }, reduceMotion: true, scroll() {}, chosen,
        onChoose: (...args) => calls.push(args),
      });
      return { stage: box.children[0], next: box.children.at(-1), calls, box };
    };
    const a = draw();
    assert.equal(a.stage.children[0].attrs['aria-hidden'], 'true');
    a.stage.fire('pointerdown');
    a.stage.fire('pointerup');
    assert.equal(a.next.hidden, false);
    assert.equal(a.next.textContent, '쪽지 건네기');
    assert.equal(a.stage.children[0].attrs['aria-hidden'], undefined);
    a.next.fire('click');
    assert.deepEqual(a.calls, [[0, { opened: true }]]);

    const b = draw();
    b.stage.fire('pointerdown');
    b.stage.fire('pointermove', { clientY: 25 });
    b.stage.fire('pointercancel');
    b.stage.fire('pointerup', { clientY: 25 });
    assert.equal(b.next.hidden, true);
    b.stage.fire('pointerdown');
    b.stage.fire('pointermove', { clientY: 24 });
    b.stage.fire('pointerup', { clientY: 24 });
    assert.equal(b.next.hidden, false);
    const old = draw('direction');
    old.stage.fire('pointerdown');
    old.stage.fire('pointerup');
    assert.equal(old.next.hidden, true);
    assert.equal(draw('gentle', 0).box.children.length, 1);
  } finally {
    for (const [k,v] of Object.entries(former)) if (v === undefined) delete globalThis[k]; else globalThis[k] = v;
  }
});
