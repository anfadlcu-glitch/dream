import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { RECORDINGS } from '../js/reader/recorded-sfx.js?v=real1';
import { SOUND_EFFECTS, EXTENDED_SOUND_EFFECTS, SYNTH_ONLY_SOUNDS } from '../js/engine/sound-names.js';

const assets = new URL('../assets/audio/recordings/', import.meta.url);

test('every selectable sound and auxiliary recording has a file and audited CC0 provenance', async () => {
  const credits = JSON.parse(await readFile(new URL('SOURCES.json', assets), 'utf8'));
  for (const id of [...SOUND_EFFECTS, ...EXTENDED_SOUND_EFFECTS].map(({ id }) => id).filter((id) => !SYNTH_ONLY_SOUNDS.includes(id))
    .concat(['shutter', 'receive-snap', 'highfive-clap', 'paper-unfurl', 'typing-key', 'rain-loop', 'crowd-loop'])) {
    assert.ok(RECORDINGS[id], id);
  }
  for (const [id, entry] of Object.entries(RECORDINGS)) {
    const file = typeof entry === 'string' ? entry : entry.file;
    assert.match(file, /^[a-z-][a-z0-9-]*\.mp3$/);
    assert.equal(credits[file]?.license, 'CC0-1.0', id);
    assert.match(credits[file].sourceUrl, /^https:\/\/(?:freesound\.org|commons\.wikimedia\.org|bigsoundbank\.com|kenney\.nl)\//);
    if (file.startsWith('earshot-')) {
      assert.match(credits[file].generator, /^https:\/\/github\.com\/Leonxlnx\/earshot\/tree\/[0-9a-f]{40}$/);
      assert.equal(credits[file].seed, 0);
      assert.ok(credits[file].design);
    }
    const data = await readFile(new URL(file, assets));
    assert.equal(createHash('sha256').update(data).digest('hex'), credits[file].sha256, id);
    assert.ok(data.byteLength > 500 && data.byteLength < 150_000, id);
  }
});

test('훌쩍과 눈물 착지는 합성 대신 자체 호스팅 CC0 녹음을 우선한다', () => {
  assert.equal(RECORDINGS.sniffle, 'sniffle.mp3');
  assert.equal(RECORDINGS['tear-drop'], 'tear-drop.mp3');
  assert.deepEqual(SYNTH_ONLY_SOUNDS, []);
});

test('recordings respect gesture, repeat, mute, and cancellation before decoding completes', async () => {
  const starts = [], stops = [];
  const priorFetch = globalThis.fetch, priorContext = globalThis.AudioContext;
  let unblock;
  const delayed = new Promise((resolve) => { unblock = resolve; });
  const requested = [];
  globalThis.fetch = async (url) => {
    requested.push(String(url));
    if (String(url).endsWith('earshot-creak.mp3')) await delayed;
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(24) };
  };
  globalThis.AudioContext = class {
    currentTime = 1; state = 'running'; destination = {};
    async decodeAudioData() { return { duration: 0.35 }; }
    createGain() { return { gain: { value: 0 }, connect(){}, disconnect(){} }; }
    createBufferSource() {
      return { connect(){}, start(...args) { starts.push(args); }, stop() { stops.push(true); } };
    }
  };
  const flush = () => new Promise((resolve) => setImmediate(resolve));
  try {
    const { unlockAudio, playEffect } = await import('../js/reader/sfx.js?real-audio-test');
    assert.equal(playEffect('철컥'), null);
    assert.equal(requested.length, 0);
    unlockAudio({ type: 'pointerup', isTrusted: true });
    assert.equal(playEffect('철컥', { allowed: () => false }), null);
    const latch = playEffect('철컥', { repeat: 3 });
    await flush();
    assert.deepEqual(starts.map(([t]) => t), [1, 1.5, 2]);
    assert.equal(requested.length, 1);
    const after = playEffect('철컥');
    assert.equal(requested.length, 1);
    after.stop();
    latch.stop();
    assert.equal(stops.length, 4);
    const creak = playEffect('끼이익');
    creak.stop();
    unblock();
    await flush();
    assert.equal(starts.length, 4);
  } finally {
    globalThis.fetch = priorFetch;
    if (priorContext === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = priorContext;
  }
});

test('failed recording falls back to synthesis only if the cue is still allowed', async (t) => {
  const oldFetch = globalThis.fetch, oldContext = globalThis.AudioContext;
  t.after(() => {
    globalThis.fetch = oldFetch;
    if (oldContext === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = oldContext;
  });
  let failClick, failLatch;
  globalThis.fetch = (url) => new Promise((_, reject) => {
    if (String(url).endsWith('/click.mp3')) failClick = reject;
    else failLatch = reject;
  });
  let synthStarts = 0;
  const param = () => ({ setValueAtTime(){}, exponentialRampToValueAtTime(){}, value:0 });
  const node = () => ({
    frequency:param(), Q:param(), gain:param(), playbackRate:param(),
    connect(){}, disconnect(){}, start(){ synthStarts++; }, stop(){}
  });
  globalThis.AudioContext = class {
    currentTime = 1; state = 'running'; sampleRate = 100; destination = {};
    decodeAudioData() { throw Error('no asset to decode'); }
    createGain() { return node(); }
    createOscillator() { return node(); }
    createBiquadFilter() { return node(); }
    createBufferSource() { return node(); }
    createBuffer(_, length) { return { getChannelData: () => new Float32Array(length) }; }
  };
  const { unlockAudio, playEffect } = await import('../js/reader/sfx.js?fallback-audit');
  unlockAudio({ type:'click', isTrusted:true });
  let muted = false;
  const click = playEffect('click'), latch = playEffect('slam', { allowed: () => !muted });
  try {
    failClick(Error('network'));
    await new Promise((resolve) => setImmediate(resolve));
    assert.ok(synthStarts > 0);
    const beforeMute = synthStarts;
    muted = true;
    failLatch(Error('network'));
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(synthStarts, beforeMute);
  } finally { click.stop(); latch.stop(); }
});

test('pencil strokes have breathing room and vary speed, pitch and recording offset', async () => {
  const { pencilStrokes } = await import('../js/reader/sfx.js');
  const [a,b,c] = pencilStrokes(false, () => 0);
  const [z] = pencilStrokes(true, () => .999);
  assert.deepEqual([a.at,b.at,c.at],[0,.31,.62]);
  assert.equal(a.rate,.88);
  assert.equal(a.detune,-95);
  assert.ok(z.rate>a.rate && z.detune>a.detune && z.offset>a.offset);
  assert.equal(pencilStrokes(true).length,1);
  assert.ok(b.at > a.duration / (a.rate * 2 ** (a.detune / 1200)));
});
