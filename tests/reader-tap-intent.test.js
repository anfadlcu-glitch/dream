import test from 'node:test';
import assert from 'node:assert/strict';
import { attachReaderTap } from '../js/reader/renderer.js';

function fixture() {
  const listeners = new Map();
  const calls = [];
  attachReaderTap({
    addEventListener(type, run, capture = false) { listeners.set(type + capture, run); },
  }, {
    awaken: () => calls.push('awaken'),
    consume: () => false,
    tap: () => calls.push('advance or skip'),
  });
  return {
    calls,
    click(target, handler = () => {}) {
      const event = { target };
      listeners.get('clicktrue')(event);
      handler();
      listeners.get('clickfalse')(event);
    },
  };
}

test('the choice click still belongs to the button once its own handler disables it', () => {
  const { click, calls } = fixture();
  let enabled = true;
  // A click on the label inside the button still sees the ancestor control.
  const choiceLabel = {
    closest: (selector) => enabled && selector.includes('button:not(:disabled)') ? {} : null,
  };
  click(choiceLabel, () => {
    enabled = false;
    calls.push('choice showed cue');
  });
  assert.deepEqual(calls, ['awaken', 'choice showed cue']);
});

test('plain text and controls that are already disabled still allow reading to continue', () => {
  const { click, calls } = fixture();
  click({ closest: () => null }); // already-locked choice or input
  click({}); // no interactive ancestor
  assert.deepEqual(calls, ['awaken', 'advance or skip', 'awaken', 'advance or skip']);
});
