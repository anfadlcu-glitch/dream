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
    assert.match(credits[file].sourceUrl, /^https:\/\/(?:freesound\.org|commons\.wikimedia\.org|bigsoundbank\.com)\//);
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

test('the pencil original, revised creak and heartbeat, and other selected cues keep their mappings', () => {
  assert.equal(RECORDINGS.creak, 'earshot-creak.mp3');
  assert.deepEqual(RECORDINGS.heartbeat, { file:'earshot-heartbeat.mp3', gain:1.12 });
  assert.deepEqual(
    ['pencil-scratch', 'latch', 'court-timeout', 'key-jingle', 'volleyball-bounce', 'court-shoe-squeak'].map(id => RECORDINGS[id]),
    ['pencil-scratch.mp3', 'latch.mp3', 'court-timeout.mp3', 'key-jingle.mp3', 'volleyball-bounce.mp3', 'court-shoe-squeak.mp3']
  );
  assert.equal(RECORDINGS['typing-key'].file, 'typing-key.mp3');
});

test('pencil selects all four uncut takes, varies rate and pitch, and avoids consecutive duplicates', async (t) => {
  const oldFetch = globalThis.fetch, oldContext = globalThis.AudioContext, oldRandom = Math.random;
  t.after(() => {
    globalThis.fetch = oldFetch; Math.random = oldRandom;
    if (oldContext === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = oldContext;
  });
  const draws = [0, 0, .34, 0, 0, .5, .5, .999, .999, .999, .25, .75, .999, .5, .5];
  Math.random = () => draws.shift();
  const starts = [], urls = [];
  const files = ['pencil-scratch.mp3','pencil-light.mp3','pencil-slow.mp3','pencil-firm.mp3'];
  const durations = [1.56, 2.85, 3.24, 2.99];
  globalThis.fetch = async (url) => {
    const index = files.indexOf(url.pathname.split('/').at(-1));
    assert.ok(index >= 0);
    urls.push(files[index]);
    return { ok: true, arrayBuffer: async () => Uint8Array.of(index).buffer };
  };
  globalThis.AudioContext = class {
    currentTime=1; state='running'; destination={};
    async decodeAudioData(data) { return { duration:durations[new Uint8Array(data)[0]] }; }
    createGain() { return { gain:{ value:0 }, connect(){}, disconnect(){} }; }
    createBufferSource() {
      return {
        playbackRate:{ value:1 }, detune:{ value:0 },
        connect(){}, stop(){},
        start(at, offset, duration) { starts.push({ at, offset, duration, rate:this.playbackRate.value, cents:this.detune.value }); }
      };
    }
  };
  const { unlockAudio, playEffect } = await import('../js/reader/sfx.js?pencil-variation-test');
  unlockAudio({ type:'click', isTrusted:true });
  const effect=playEffect('연필 긁기',{ repeat:3 });
  try {
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(urls, [files[0], files[1], files[2]]);
    assert.deepEqual(starts.map(x=>[x.offset,x.duration]), [[0,1.56],[0,2.85],[0,3.24]]);
    assert.ok(starts[0].rate < starts[1].rate && starts[1].rate < starts[2].rate);
    assert.ok(starts[0].cents < starts[1].cents && starts[1].cents < starts[2].cents);
    for (let i=1;i<3;i++) {
      const previous=starts[i-1];
      assert.ok(Math.abs(starts[i].at-previous.at-(previous.duration/(previous.rate * 2**(previous.cents/1200))+.15)) < .0001);
    }
    const next=playEffect('연필 긁기');
    try {
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(starts[3].duration, 2.99);
      assert.deepEqual(urls, files);
    } finally { next.stop(); }
    const again=playEffect('연필 긁기');
    try {
      assert.equal(starts[4].duration, 3.24);
      assert.deepEqual(urls, files);
    } finally { again.stop(); }
  } finally { effect.stop(); }
});
