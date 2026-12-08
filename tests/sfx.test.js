import test from 'node:test';
import assert from 'node:assert/strict';
import { SOUND_EFFECTS, EXTENDED_SOUND_EFFECTS, resolveSoundEffect } from '../js/engine/sound-names.js';

const audioParam = () => ({
  value: 0,
  setValueAtTime() {},
  ramps: [],
  exponentialRampToValueAtTime(value, time) { this.ramps.push({ value, time }); },
  cancelScheduledValues() {},
  targets: [],
  setTargetAtTime(value, time, constant) { this.targets.push({ value, time, constant }); },
});

function mockAudio({ initialState = 'running' } = {}) {
  const calls = [];
  const contexts = [];
  const nodes = [];
  const createNode = (kind) => {
    const node = {
      frequency: audioParam(),
      gain: audioParam(),
      Q: audioParam(),
      connect() {},
      disconnect() { calls.push([kind, 'disconnect']); },
      start(t) { calls.push([kind, 'start', t]); },
      stop(t) { calls.push([kind, 'stop', t]); },
    };
    nodes.push({ kind, node });
    return node;
  };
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
    createBuffer(_channels, length) {
      const samples = new Float32Array(length);
      return { getChannelData: () => samples };
    }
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
  return { calls, contexts, nodes, MockAudioContext };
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

test('유리 긁기와 종이 펴기는 짧지만 다른 합성음', async (t) => {
  const { calls, nodes, MockAudioContext } = mockAudio();
  const oldContext = globalThis.AudioContext;
  globalThis.AudioContext = MockAudioContext;
  t.after(() => { globalThis.AudioContext = oldContext; });
  const { unlockAudio, playEffect, paperUnfurl } = await import('../js/reader/sfx.js?texture');
  assert.equal(resolveSoundEffect('유리 긁기'), 'glass-scratch');
  assert.equal(resolveSoundEffect('유리긁기'), 'glass-scratch');
  assert.equal(playEffect('유리 긁기'), null);
  assert.equal(paperUnfurl(), null);
  unlockAudio(trustedClick);
  playEffect('유리 긁기').stop();
  assert.deepEqual(calls.filter(([, verb]) => verb === 'start').map(([kind]) => kind), ['noise', 'noise', 'tone', 'noise', 'tone']);
  assert.ok(calls.filter(([, verb]) => verb === 'start').every(([,, at]) => at < 4.34));
  assert.ok(nodes.filter(({ kind }) => kind === 'noise').every(({ node }) => !node.loop));
  calls.length = 0;
  paperUnfurl().stop();
  assert.deepEqual(calls.filter(([, verb]) => verb === 'start').map(([kind]) => kind), ['noise', 'noise', 'noise', 'noise']);
});

test('빗소리는 첫 탭과 설정을 지키고, 끊길 때 다른 합성음은 건드리지 않음', async (t) => {
  const { calls, nodes, MockAudioContext } = mockAudio();
  const oldContext = globalThis.AudioContext;
  globalThis.AudioContext = MockAudioContext;
  t.after(() => { globalThis.AudioContext = oldContext; });
  const { unlockAudio, playEffect, startRain } = await import('../js/reader/sfx.js?rain');
  assert.equal(startRain(), null);
  unlockAudio(trustedClick);
  assert.equal(startRain({ allowed: () => false }), null);
  assert.deepEqual(calls, []);
  const rain = startRain();
  const { node } = nodes.find(({ kind }) => kind === 'noise');
  assert.ok(node.loop);
  assert.equal(node.loopStart, 0.05);
  assert.ok(node.loopEnd > 3);
  assert.ok(node.buffer.getChannelData(0).some((sample) => sample !== 0));
  assert.deepEqual(calls, [['noise', 'start', 4]]);
  const other = playEffect('click');
  calls.length = 0;
  rain.stop();
  rain.stop();
  assert.deepEqual(calls, [['noise', 'stop', 4], ['noise', 'disconnect'], ['gain', 'disconnect']]);
  other.stop();
});

test('대기 중 비가 끊기거나 무음 설정되면 나중에도 재생하지 않음', async (t) => {
  const { calls, contexts, MockAudioContext } = mockAudio({ initialState: 'suspended' });
  const oldContext = globalThis.AudioContext;
  globalThis.AudioContext = MockAudioContext;
  t.after(() => { globalThis.AudioContext = oldContext; });
  const { unlockAudio, startRain } = await import('../js/reader/sfx.js?rain-queued');
  unlockAudio(trustedClick);
  let allowed = true;
  const pendingMuted = startRain({ allowed: () => allowed });
  const pendingCut = startRain();
  assert.ok(pendingMuted && pendingCut);
  pendingCut.stop();
  allowed = false;
  contexts[0].completeResume();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(calls, [['resume']]);
  const next = startRain();
  next.stop({ immediate: false });
  assert.deepEqual(calls.slice(1), [['noise', 'start', 4], ['noise', 'stop', 4.075]]);
});


test('추가 소리를 원고에서 선택할 수 있고 기존 12종은 유지', () => {
  assert.equal(SOUND_EFFECTS.length, 12);
  assert.deepEqual(EXTENDED_SOUND_EFFECTS.map(({ label }) => label), [
    '유리 긁기', '문 너머 목소리', '문 안 목소리', '멀어지는 발소리',
    '복도 잔향', '테이프 떼기', '봉투 뜯기', '연필 긁기', '물방울', '열쇠 꾸러미', '전등 꺼짐', '풀벌레',
    '호루라기', '관중 함성', '타임아웃 휘슬', '경기 종료 휘슬', '배구공 탕 탕', '배구화 끼긱 끼긱', '훌쩍', '눈물 툭',
  ]);
  for (const { label, id } of EXTENDED_SOUND_EFFECTS) {
    assert.equal(resolveSoundEffect(label), id);
    assert.equal(resolveSoundEffect(id), id);
  }
});

test('문 앞뒤 목소리는 같은 발화 타이밍이되 문 너머에서 고역이 죽음', async (t) => {
  const { calls, nodes, MockAudioContext } = mockAudio();
  const oldContext = globalThis.AudioContext;
  globalThis.AudioContext = MockAudioContext;
  t.after(() => { globalThis.AudioContext = oldContext; });
  const { unlockAudio, playEffect } = await import('../js/reader/sfx.js?door-voice');
  unlockAudio(trustedClick);
  const starts = () => calls.filter(([kind, verb]) => kind === 'tone' && verb === 'start').map(([,, at]) => at);
  playEffect('muffled-voice').stop();
  const muffled = starts();
  assert.equal(muffled.length, 5);
  assert.equal(nodes.filter(({ node }) => node.type === 'lowpass').length, 1);
  assert.equal(nodes.filter(({ node }) => node.type === 'bandpass').length, 20);
  calls.length = 0;
  nodes.length = 0;
  playEffect('문 안 목소리').stop();
  assert.deepEqual(starts(), muffled);
  assert.equal(nodes.filter(({ node }) => node.type === 'lowpass').length, 0);
  assert.equal(nodes.filter(({ node }) => node.type === 'bandpass').length, 20);
});

test('발소리는 다섯 걸음 동안 잦아들고, 복도 충격은 감쇠하는 잔향이 남음', async (t) => {
  const { calls, nodes, MockAudioContext } = mockAudio();
  const oldContext = globalThis.AudioContext;
  globalThis.AudioContext = MockAudioContext;
  t.after(() => { globalThis.AudioContext = oldContext; });
  const { unlockAudio, playEffect } = await import('../js/reader/sfx.js?corridor');
  unlockAudio(trustedClick);
  playEffect('멀어지는 발소리').stop();
  assert.equal(calls.filter(([kind, verb]) => kind === 'tone' && verb === 'start').length, 5);
  const peaks = nodes.filter(({ kind, node }) => kind === 'gain' && node.gain.ramps.length)
    .map(({ node }) => node.gain.ramps[0].value)
    .filter((_, index) => index % 3 === 0);
  assert.equal(peaks.length, 5);
  assert.ok(peaks.every((peak, index) => index === 0 || peak < peaks[index - 1]));
  calls.length = 0;
  nodes.length = 0;
  playEffect('복도 잔향').stop();
  const echoStarts = calls.filter(([kind, verb]) => kind === 'noise' && verb === 'start').map(([,, at]) => at);
  assert.equal(echoStarts[0], 4);
  assert.ok(echoStarts.some((at) => at > 4.5));
  assert.equal(nodes.filter(({ kind, node }) => kind === 'noise' && node.loop).length, 0);
});

test('테이프, 봉투, 연필은 말소리 없이 짧고 다른 마찰 패턴을 냄', async (t) => {
  const { calls, MockAudioContext } = mockAudio();
  const oldContext = globalThis.AudioContext;
  globalThis.AudioContext = MockAudioContext;
  t.after(() => { globalThis.AudioContext = oldContext; });
  const { unlockAudio, playEffect } = await import('../js/reader/sfx.js?materials');
  unlockAudio(trustedClick);
  const patterns = new Set();
  for (const effect of ['테이프 떼기', '봉투 뜯기', '연필 긁기']) {
    calls.length = 0;
    playEffect(effect).stop();
    const starts = calls.filter(([, verb]) => verb === 'start');
    assert.ok(starts.length > 3);
    const isPencil = effect === '연필 긁기';
    assert.ok(starts.every(([kind,, at]) => kind === 'noise' && at < (isPencil ? 5.12 : 4.6)));
    if (isPencil) assert.ok(starts.at(-1)[2] > 4.62);
    patterns.add(JSON.stringify(starts));
  }
  assert.equal(patterns.size, 3);
});

test('경기장 효과음은 작가 메뉴에 노출되고 서로 다른 타격과 마찰을 합성', async (t) => {
  const { calls, nodes, MockAudioContext } = mockAudio();
  const oldContext = globalThis.AudioContext;
  globalThis.AudioContext = MockAudioContext;
  t.after(() => { globalThis.AudioContext = oldContext; });
  const { soundOptions } = await import('../js/editor/write/sound-picker.js');
  const expected = [
    ['court-whistle', '호루라기'],
    ['volleyball-bounce', '배구공 탕 탕'],
    ['court-shoe-squeak', '배구화 끼긱 끼긱'],
  ];
  for (const [id, label] of expected) {
    assert.equal(resolveSoundEffect(label), id);
    assert.ok(soundOptions(true).some((entry) => entry.id === id && entry.label === label && entry.desc));
  }
  const { unlockAudio, playEffect } = await import('../js/reader/sfx.js?court');
  assert.equal(playEffect('호루라기'), null);
  unlockAudio(trustedClick);
  const starts = (source) => calls
    .filter(([kind, verb]) => kind === source && verb === 'start')
    .map(([,, at]) => Math.round((at - 4) * 1000));
  playEffect('호루라기').stop();
  assert.deepEqual(starts('tone'), [14, 24, 119]);
  assert.ok(nodes.filter(({ kind }) => kind === 'tone').every(({ node }) => node.type === 'sine'));
  calls.length = 0;
  nodes.length = 0;
  playEffect('배구공 탕 탕').stop();
  assert.deepEqual(starts('noise'), [0, 67, 340, 407]);
  calls.length = 0;
  nodes.length = 0;
  playEffect('배구화 끼긱 끼긱').stop();
  assert.deepEqual(starts('tone'), [9, 281]);
  assert.deepEqual(starts('noise'), [0, 33, 272, 305]);
  assert.ok(nodes.filter(({ kind }) => kind === 'tone').every(({ node }) => node.type === 'triangle'));
});

test('타임아웃은 짧은 단발, 경기 종료는 길고 짧은 두 발', async (t) => {
  const { calls, MockAudioContext } = mockAudio();
  const oldContext = globalThis.AudioContext;
  globalThis.AudioContext = MockAudioContext;
  t.after(() => { globalThis.AudioContext = oldContext; });
  const { unlockAudio, playEffect } = await import('../js/reader/sfx.js?court-whistles');
  unlockAudio(trustedClick);
  const times = (kind, verb) => calls.filter(([source, action]) => source === kind && action === verb)
    .map(([,, at]) => Math.round((at - 4) * 1000));
  assert.equal(resolveSoundEffect('타임아웃 휘슬'), 'court-timeout');
  assert.equal(resolveSoundEffect('경기 종료 휘슬'), 'court-match-end');
  playEffect('타임아웃 휘슬').stop();
  assert.deepEqual(times('noise', 'start'), [0]);
  assert.ok(Math.max(...times('tone', 'stop')) < 160);
  calls.length = 0;
  playEffect('경기 종료 휘슬').stop();
  assert.deepEqual(times('noise', 'start'), [0, 570]);
  assert.ok(times('tone', 'stop').some((at) => at >= 410 && at <= 450));
  assert.ok(Math.max(...times('tone', 'stop')) < 840);
});

test('리시브 타격과 하이파이브는 한 번씩 서로 다른 짧은 효과를 냄', async (t) => {
  const { calls, MockAudioContext } = mockAudio();
  const oldContext = globalThis.AudioContext;
  globalThis.AudioContext = MockAudioContext;
  t.after(() => { globalThis.AudioContext = oldContext; });
  const { unlockAudio, playEffect } = await import('../js/reader/sfx.js?court-hit');
  assert.equal(playEffect('receive-snap'), null);
  unlockAudio(trustedClick);
  const hits = () => calls.filter(([, action]) => action === 'start')
    .map(([kind,, at]) => [kind, Math.round((at - 4) * 1000)]);
  playEffect('receive-snap').stop();
  assert.deepEqual(hits(), [['tone', 0], ['noise', 0], ['noise', 16]]);
  calls.length = 0;
  playEffect('highfive-clap').stop();
  assert.deepEqual(hits(), [['noise', 0], ['noise', 13], ['noise', 40]]);
});

test('응원 배경은 무음에서 비율대로 커지고 한 번만 정리됨', async (t) => {
  const { calls, nodes, MockAudioContext } = mockAudio();
  const oldContext = globalThis.AudioContext;
  globalThis.AudioContext = MockAudioContext;
  t.after(() => { globalThis.AudioContext = oldContext; });
  const { unlockAudio, startCheerCrowd } = await import('../js/reader/sfx.js?crowd');
  assert.equal(startCheerCrowd(), null);
  unlockAudio(trustedClick);
  assert.equal(startCheerCrowd({ allowed: () => false }), null);
  const crowd = startCheerCrowd();
  const source = nodes.find(({ kind }) => kind === 'noise').node;
  const bus = nodes.find(({ kind }) => kind === 'gain').node;
  assert.ok(source.loop && source.loopEnd > 3);
  assert.equal(bus.gain.value, 0);
  for (const ratio of [-1, 0.25, 0.5, 1, 2, NaN]) crowd.setLevel(ratio);
  const [start, min, first, middle, max, clampedMax, invalid] = bus.gain.targets.map(({ value }) => value);
  assert.equal(start, 0);
  assert.equal(min, 0);
  assert.ok(0 < first && first < middle && middle < max && max <= 0.4);
  assert.equal(clampedMax, max);
  assert.equal(invalid, 0);
  crowd.stop();
  crowd.stop();
  crowd.setLevel(1);
  assert.deepEqual(calls.filter(([, action]) => action === 'stop'), [['noise', 'stop', 4.065]]);
  assert.equal(bus.gain.targets.at(-1).value, 0);
  source.onended();
  assert.deepEqual(calls.slice(-2), [['noise', 'disconnect'], ['gain', 'disconnect']]);
});

test('응원 화면 이탈 또는 설정 변경 시 대기 중인 오디오를 재생하지 않음', async (t) => {
  const { calls, contexts, MockAudioContext } = mockAudio({ initialState: 'suspended' });
  const oldContext = globalThis.AudioContext;
  globalThis.AudioContext = MockAudioContext;
  t.after(() => { globalThis.AudioContext = oldContext; });
  const { unlockAudio, startCheerCrowd } = await import('../js/reader/sfx.js?crowd-suspend');
  unlockAudio(trustedClick);
  let allowed = true;
  const muted = startCheerCrowd({ allowed: () => allowed });
  const stopped = startCheerCrowd();
  muted.setLevel(0.9);
  stopped.setLevel(1);
  stopped.stop();
  allowed = false;
  contexts[0].completeResume();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(calls, [['resume']]);
  allowed = true;
  const active = startCheerCrowd({ allowed: () => allowed });
  active.setLevel(0.7);
  allowed = false;
  active.setLevel(0.8);
  assert.deepEqual(calls.slice(1), [['noise', 'start', 4], ['noise', 'stop', 4], ['noise', 'disconnect'], ['gain', 'disconnect']]);
});

test('소리 타자는 탭 이후 매 글자에 짧고 서로 다른 자체 키 소리를 재생', async (t) => {
  const { calls, nodes, MockAudioContext } = mockAudio();
  const previous = globalThis.AudioContext;
  globalThis.AudioContext = MockAudioContext;
  t.after(() => { globalThis.AudioContext = previous; });
  const { unlockAudio, proseTypingTick } = await import('../js/reader/sfx.js?prose-key');
  proseTypingTick();
  assert.deepEqual(calls, []);
  unlockAudio(trustedClick);
  for (let i = 0; i < 5; i++) proseTypingTick();
  const shots = nodes.filter(({ kind }) => kind === 'noise').map(({ node }) => node.buffer);
  assert.equal(shots.length, 5);
  assert.equal(shots[0], shots[4]);
  assert.notDeepEqual(shots[0].getChannelData(0), shots[1].getChannelData(0));
  const key = shots[0].getChannelData(0);
  assert.equal(key.length, 108);
  assert.equal(Math.abs(key[0]), 0);
  assert.equal(Math.abs(key.at(-1)), 0);
  assert.ok(Math.max(...key.map(Math.abs)) > 0.08 && Math.max(...key.map(Math.abs)) < 0.4);
  assert.equal(calls.filter(([, kind]) => kind === 'start').length, 5);
});

test('두근 화면 연출과 지문 안의 두근에 녹음 큐를 기본으로 주되 작가가 지정한 소리를 우선한다', async () => {
  const { blockSound } = await import('../js/reader/sfx.js');
  assert.equal(blockSound({ type: 'effect', effect: 'heartbeat' }), 'heartbeat');
  assert.equal(blockSound({ type: 'narration', text: '숨을 삼켰다.', screenFx: 'heartbeat' }), 'heartbeat');
  assert.equal(blockSound({ type: 'effect', effect: 'heartbeat', sfx: 'heartbeat', sfxRepeat: 2 }), 'heartbeat');
  assert.equal(blockSound({ type: 'effect', effect: 'heartbeat', sfx: 'latch' }), 'latch');
  assert.equal(blockSound({ type: 'effect', effect: 'shake' }), null);
  assert.equal(blockSound(null), null);
});
