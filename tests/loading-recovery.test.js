import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../js/platform/loading-recovery.js', import.meta.url), 'utf8');
function fixture(panelExists = true) {
  const calls = [];
  let onClick, timer;
  const panel = { hidden: true, isConnected: true, querySelector: () => ({
    addEventListener: (type, cb) => { assert.equal(type, 'click'); onClick = cb; },
  }) };
  runInNewContext(source, {
    document: { querySelector: () => panelExists ? panel : null },
    location: { reload: () => calls.push('reload') },
    setTimeout: (cb, ms) => { assert.equal(ms, 10000); timer = cb; },
  });
  return { panel, calls, trigger: () => timer?.(), retry: () => onClick?.(), hasTimer: Boolean(timer) };
}

test('slow initial load shows recovery only after ten seconds and reloads only on request', () => {
  const { panel, trigger, retry, calls } = fixture();
  assert.equal(panel.hidden, true);
  trigger();
  assert.equal(panel.hidden, false);
  assert.deepEqual(calls, []);
  retry();
  assert.deepEqual(calls, ['reload']);
});

test('normal navigation or successful rendering never shows stale recovery', () => {
  const f = fixture();
  f.panel.isConnected = false;
  f.trigger();
  assert.equal(f.panel.hidden, true);
  assert.deepEqual(f.calls, []);
  assert.equal(fixture(false).hasTimer, false);
});
