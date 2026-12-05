import test from 'node:test';
import assert from 'node:assert/strict';
import { SOUND_EFFECTS, resolveSoundEffect } from '../js/engine/sound-names.js';

const audioParam = () => ({
  value: 0,
  setValueAtTime() {},
  exponentialRampToValueAtTime() {},
});

function mockAudio({ initialState = 'running' } = {}) {
  const calls = [];
  const contexts = [];
  const createNode = (kind) => ({
    frequency: audioParam(),
    gain: audioParam(),
    Q: audioParam(),
    connect() {},
    disconnect() { calls.push([kind, 'disconnect']); },
    start(t) { calls.push([kind, 'start', t]); },
    stop(t) { calls.push([kind, 'stop', t]); },
  });
  class MockAudioContext {
    constructor() {
      contexts.push(this);
      this.state = initialState;
    }
    currentTime = 4;
    sampleRate = 4000;
    destination = {};
    createGain() { return createNode('gain'); }
    createOscillator() { return createNode('tone'); }
    createBiquadFilter() { return createNode('filter'); }
    createBufferSource() { return createNode('noise'); }
    createBuffer(_channels, length) { return { getChannelData: () => new Float32Array(length) }; }
    resume() {
      calls.push(['resume']);
      return new Promise((resolve) => {
        this.completeResume = () => {
          this.state = 'running';
          resolve();
        };
      });
    }
  }
  return { calls, contexts, MockAudioContext };
}

const trustedClick = { isTrusted: true, type: 'click' };

test('12종 팔레트와 이전 4종의 별칭을 정규화', () => {
  assert.equal(SOUND_EFFECTS.length, 12);
  assert.equal(new Set(SOUND_EFFECTS.map(({ id }) => id)).size, 12);
  assert.equal(new Set(SOUND_EFFECTS.map(({ label }) => label)).size, 12);
  for (const { id, label } of SOUND_EFFECTS) {
    assert.equal(resolveSoundEffect(label), id);
    assert.equal(resolveSoundEffect(id), id);
  }
  for (const [name, id] of [['발소리', 'heavy-step'], ['footstep', 'heavy-step'], ['셔터', 'shutter'], ['심장', 'heartbeat']]) {
    assert.equal(resolveSoundEffect(name), id);
  }
  assert.equal(resolveSoundEffect('constructor'), null);
  assert.equal(resolveSoundEffect('  KNOCK  '), 'knock');
});

test('신뢰된 탭 전, 가짜 클릭, 터치 pointerdown, 음소거에서는 재생 안 함', async (t) => {
  const { calls, contexts, MockAudioContext } = mockAudio();
  const oldContext = globalThis.AudioContext;
  globalThis.AudioContext = MockAudioContext;
  t.after(() => { globalThis.AudioContext = oldContext; });
  const sfx = await import('../js/reader/sfx.js?gesture');
  assert.equal(sfx.playEffect('knock'), null);
  sfx.tick();
  sfx.babble('가', 200);
  sfx.rustle();
  assert.equal(sfx.radio(), null);
  assert.equal(sfx.unlockAudio({ isTrusted: false, type: 'click' }), null);
  assert.equal(sfx.unlockAudio({ isTrusted: true, type: 'pointerdown', pointerType: 'touch' }), null);
  assert.equal(contexts.length, 0);
  assert.deepEqual(calls, []);
  assert.ok(sfx.unlockAudio(trustedClick));
  assert.equal(sfx.playEffect('노크', { allowed: () => false }), null);
  assert.equal(sfx.playEffect('없는 효과'), null);
  assert.deepEqual(calls, []);
  for (const { id } of [...SOUND_EFFECTS, { id: 'shutter' }]) {
    calls.length = 0;
    const playback = sfx.playEffect(id);
    assert.ok(playback, id);
    assert.ok(calls.some(([, kind]) => kind === 'start'), id);
    playback.stop();
    assert.ok(calls.some(([, kind]) => kind === 'disconnect'), id);
  }
});

test('노크는 기본 450ms, 시각 연출 모드에서 500ms 간격', async (t) => {
  const { calls, MockAudioContext } = mockAudio();
  const oldContext = globalThis.AudioContext;
  globalThis.AudioContext = MockAudioContext;
  t.after(() => { globalThis.AudioContext = oldContext; });
  const { unlockAudio, playEffect } = await import('../js/reader/sfx.js?spacing');
  unlockAudio(trustedClick);
  const hits = () => [...new Set(calls.filter(([_, action]) => action === 'start').map(([,, t]) => Math.round((t - 4) * 1000)))];
  playEffect('knock').stop();
  assert.deepEqual(hits(), [0, 450, 900]);
  calls.length = 0;
  playEffect('노크', { spacing: 0.5 }).stop();
  assert.deepEqual(hits(), [0, 500, 1000]);
});

test('모바일 resume 도중 허용 상태 변경이나 장면 이탈을 다시 확인', async (t) => {
  const { calls, contexts, MockAudioContext } = mockAudio({ initialState: 'suspended' });
  const oldContext = globalThis.AudioContext;
  globalThis.AudioContext = MockAudioContext;
  t.after(() => { globalThis.AudioContext = oldContext; });
  const { unlockAudio, playEffect } = await import('../js/reader/sfx.js?resume');
  unlockAudio({ isTrusted: true, type: 'pointerup', pointerType: 'touch' });
  unlockAudio(trustedClick);
  let audible = true;
  const muted = playEffect('shutter', { allowed: () => audible });
  assert.ok(muted);
  playEffect('knock').stop();
  const active = playEffect('click');
  assert.ok(active);
  assert.deepEqual(calls, [['resume']]);
  audible = false;
  contexts[0].completeResume();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls.filter(([_, action]) => action === 'start').length, 2);
  active.stop();
});

test('작가 미리듣기는 직접 클릭에서만 허용하고 이전 미리듣기를 중지', async (t) => {
  const { calls, MockAudioContext } = mockAudio();
  const oldContext = globalThis.AudioContext;
  globalThis.AudioContext = MockAudioContext;
  t.after(() => { globalThis.AudioContext = oldContext; });
  const { previewEffect } = await import('../js/reader/sfx.js?preview');
  assert.equal(previewEffect('노크', { isTrusted: false, type: 'click' }), null);
  const first = previewEffect('노크', trustedClick);
  assert.ok(first);
  assert.ok(!calls.some(([, kind]) => kind === 'disconnect'));
  const second = previewEffect('딸깍', trustedClick);
  assert.ok(second);
  assert.ok(calls.some(([, kind]) => kind === 'disconnect'));
  second.stop();
});
