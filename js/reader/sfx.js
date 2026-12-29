import { resolveSoundEffect } from '../engine/sound-names.js?v=gun1';
import { hasRecording, prefetchRecording, loadRecording, recordingGain, playSample, sampledLoop } from './recorded-sfx.js?v=gun1';
export { SOUND_EFFECTS, EXTENDED_SOUND_EFFECTS, resolveSoundEffect } from '../engine/sound-names.js?v=gun1';

/**
 * 효과음: 로컬 녹음 파일을 우선 재생하고, 파일 없는 기존 연출과 캐릭터 음성은 합성해요.
 *
 * - tick(): 메신저 타이핑 "토도독" — 아주 짧은 '톡' 소리
 * - babble(글자, 목소리): 전화 대사 "알랄랄라" — 글자마다 짧은 '음절' 소리.
 *   한글은 모음(ㅏ·ㅣ·ㅜ…)에 따라 소리 높이·울림이 달라져서 진짜 말하는 것처럼 들려요.
 *
 * 인앱 브라우저·오래된 기기에서 소리를 못 내도 오류 없이 조용히 넘어가요.
 * 브라우저 규칙상 독자가 화면을 한 번 누른 뒤에만 소리가 나요.
 */

let audio = null;
let lastTick = -Infinity;
let unlocked = false;
let resuming = null;
let tickRecordingBus = null;
let proseKeyBuffers = null;
let proseKeyIndex = 0;

const IMPLICIT_SOUNDS = {
  call: ['vibration'], messenger: ['typing-key'], phone: ['typing-key'], desktop: ['click'],
  tally: ['court-whistle'], scoreboard: ['court-whistle'], referee: ['court-timeout', 'court-match-end'],
  receive: ['receive-snap'], highfive: ['highfive-clap'], cheer: ['crowd-loop'],
  tune: ['static'], crumple: ['paper-unfurl'], ambient: ['rain-loop'],
};

// Explicit author sounds take priority; the heartbeat screen effect has a
// built-in recorded cue, whether inserted standalone or attached to prose.
export function blockSound(block) {
  if (typeof block?.sfx === 'string') return block.sfx;
  return (block?.type === 'effect' && block.effect === 'heartbeat') ||
    (block?.type === 'narration' && block.screenFx === 'heartbeat') ? 'heartbeat' : null;
}

const PENCIL_TAKES = ['pencil-scratch', 'pencil-light', 'pencil-slow', 'pencil-firm'];
let lastPencilTake = null;
function nextPencilTake() {
  const choices = PENCIL_TAKES.filter((take) => take !== lastPencilTake);
  lastPencilTake = choices[Math.floor(Math.random() * choices.length)];
  return lastPencilTake;
}

/** Read ahead silently: no AudioContext and no audio until the reader taps. */
export function prefetchSceneSounds(scene) {
  const ids = new Set();
  for (const block of scene?.blocks ?? []) {
    if (block.type === 'journal' && block.tears > 0) ids.add('tear-drop');
    const cue = blockSound(block);
    if (cue) ids.add(resolveSoundEffect(cue));
    for (const id of IMPLICIT_SOUNDS[block.type] ?? []) ids.add(id);
  }
  if (ids.has('knock')) { ids.add('knock-2'); ids.add('knock-3'); }
  if (ids.has('pencil-scratch')) PENCIL_TAKES.slice(1).forEach(id => ids.add(id));
  for (const id of [...ids].filter((id) => hasRecording(id)).slice(0, 15)) {
    if (audio && hasRecording(id, audio)) {
      const clip = loadRecording(audio, id);
      if (clip && typeof clip.then === 'function') void clip.catch(() => {});
    } else void prefetchRecording(id)?.catch(() => {});
  }
}

function context() {
  if (!unlocked) return null;
  if (audio) return audio;
  try {
    const Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    audio = Ctx ? new Ctx() : null;
  } catch {
    audio = null;
  }
  return audio;
}

/** 실제 클릭/탭의 이벤트 핸들러 안에서만 오디오 장치를 깨워요. */
export function unlockAudio(event) {
  if (event?.isTrusted !== true || !['click', 'pointerup', 'pointerdown', 'touchend', 'submit'].includes(event.type)) return null;
  if (event.type === 'submit' && globalThis.navigator?.userActivation?.isActive !== true) return null;
  // 터치는 pointerdown 시 아직 브라우저의 사용자 활성화가 없을 수 있어요.
  if (event.type === 'pointerdown' && event.pointerType !== 'mouse') return null;
  unlocked = true;
  const a = context();
  if (!a) return null;
  if (a.state !== 'running' && a.state !== 'closed' && !resuming) {
    try {
      resuming = Promise.resolve(a.resume()).catch(() => {}).finally(() => { resuming = null; });
    } catch { /* 오디오가 제한된 환경 */ }
  }
  return a;
}

/** 짧은 소리 하나: 높이(hz)에서 시작해 끝 높이로 미끄러지며 사라짐 */
function blip({ type = 'sine', hz, endHz = hz, ms, gain, filterHz = null }) {
  const a = context();
  if (!a || a.state !== 'running') return;
  try {
    const t = a.currentTime;
    const end = t + ms / 1000;
    const osc = a.createOscillator();
    const vol = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endHz), end);
    vol.gain.setValueAtTime(0.0001, t);
    vol.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    vol.gain.exponentialRampToValueAtTime(0.0001, end);
    let last = osc;
    if (filterHz) {
      const filter = a.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterHz, t);
      filter.Q.value = 6;
      osc.connect(filter);
      last = filter;
    }
    last.connect(vol);
    vol.connect(a.destination);
    osc.start(t);
    osc.stop(end + 0.02);
  } catch { /* 소리를 못 내는 기기 */ }
}

export function storyVnRejectBeep() {
  blip({ type:'triangle', hz:175, endHz:116, ms:132, gain:0.045 });
}

/** 폴더폰 키패드 '삑' (숫자는 실제 전화 다이얼 두 음, 나머지 키는 짧은 한 음) */
const DTMF = { 1: [697, 1209], 2: [697, 1336], 3: [697, 1477], 4: [770, 1209], 5: [770, 1336], 6: [770, 1477],
  7: [852, 1209], 8: [852, 1336], 9: [852, 1477], '*': [941, 1209], 0: [941, 1336], '#': [941, 1477] };
export function keyBeep(key) {
  const pair = DTMF[/** @type {keyof typeof DTMF} */ (key)];
  if (pair) for (const hz of pair) blip({ type: 'sine', hz, ms: 110, gain: 0.05 });
  else blip({ type: 'square', hz: 1320, ms: 35, gain: 0.018, filterHz: 2600 });
}

/** 메신저 "토도독": 너무 촘촘하면 시끄러우니 45ms에 한 번까지만 */
export function tick({ fallbackIfLoading = false } = {}) {
  if (audio?.state !== 'running') return;
  const now = Date.now();
  if (now - lastTick < 45) return;
  lastTick = now;
  if (hasRecording('typing-key', audio)) {
    const clip = loadRecording(audio, 'typing-key');
    if (!clip || typeof clip.then === 'function') {
      void clip?.catch(() => {});
      if (fallbackIfLoading) blip({ type: 'triangle', hz: 1700, endHz: 900, ms: 23, gain: 0.032 });
      return;
    }
    try {
      if (!tickRecordingBus) {
        tickRecordingBus = audio.createGain();
        tickRecordingBus.gain.value = 0.13 * recordingGain('typing-key');
        tickRecordingBus.connect(audio.destination);
      }
      playSample(audio, clip, tickRecordingBus, audio.currentTime, 0.065);
    } catch { /* the device may have suspended audio mid-tap */ }
    return;
  }
  blip({ type: 'triangle', hz: 1500 + Math.random() * 500, endHz: 900, ms: 28, gain: 0.05 });
}

// Original keycap transients for prose. No network fetch and no shared
// 45 ms messenger throttle: each printed character gets its own brief impact.
function makeProseKey(a, pitch, seed) {
  const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * 0.027), a.sampleRate);
  const samples = buffer.getChannelData(0);
  let low = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / a.sampleRate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = (seed / 0x100000000) * 2 - 1;
    low += 0.38 * (noise - low);
    const body = (0.72 * Math.sin(2 * Math.PI * pitch * t) +
      0.28 * Math.sin(2 * Math.PI * pitch * 2.12 * t)) * Math.exp(-t / 0.0043);
    const impact = low * Math.exp(-t / 0.0025);
    const releaseAt = t - 0.011;
    const release = releaseAt < 0 ? 0 : low * Math.min(1, releaseAt / 0.0005) * Math.exp(-releaseAt / 0.0018);
    const edge = Math.min(1, t / 0.0007, (samples.length - 1 - i) / (a.sampleRate * 0.003));
    samples[i] = edge * (0.145 * body + 0.24 * impact + 0.075 * release);
  }
  return buffer;
}

export function proseTypingTick() {
  const a = audio;
  if (!unlocked || a?.state !== 'running') return;
  try {
    proseKeyBuffers ??= [660, 710, 630, 750].map((pitch, i) => makeProseKey(a, pitch, 0x6472 + i * 29));
    const source = a.createBufferSource();
    source.buffer = proseKeyBuffers[proseKeyIndex++ % proseKeyBuffers.length];
    source.connect(a.destination);
    source.onended = () => { try { source.disconnect(); } catch { /* already gone */ } };
    source.start();
  } catch { /* audio can be suspended by the device mid-line */ }
}

// An original, low-pass desk texture, independent of message typing or microphone state.
export function playDeskCallTransient(kind) {
  const a = audio;
  if (!unlocked || a?.state !== 'running') return null;
  const sources = [];
  let bus;
  let stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    for (const source of sources) { try { source.stop(); } catch { /* ended */ } }
    try { bus?.disconnect(); } catch { /* disconnected */ }
  }
  try {
    const filter = a.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = kind === 'mouse' ? 2300 : 1750;
    bus = a.createGain();
    bus.gain.value = kind === 'mouse' ? 0.30 : 0.24;
    bus.connect(filter).connect(a.destination);
    const keys = kind === 'mouse' ? 2 : 3 + Math.floor(Math.random() * 5);
    let start = a.currentTime;
    for (let i = 0; i < keys; i++) {
      const source = a.createBufferSource();
      source.buffer = makeProseKey(a, (kind === 'mouse' ? 1020 : 600) + Math.random() * 280, 0x6472 + i * 103);
      source.connect(bus);
      sources.push(source);
      if (i === keys - 1) source.onended = () => { stop(); filter.disconnect(); };
      source.start(start);
      start += kind === 'mouse' ? 0.095 : 0.045 + Math.random() * 0.075;
    }
    return { stop };
  } catch { stop(); return null; }
}

// 한글 모음 번호(0~20) → [소리 높이 배율, 울림(필터)] : ㅏ는 밝게, ㅜ·ㅗ는 둥글게, ㅣ는 높게
const VOWELS = [
  [1.0, 1900], [1.0, 1800], [1.05, 1700], [1.05, 1700], [0.95, 1300], [1.05, 1700], [0.95, 1300], [1.05, 1700],
  [0.88, 900], [0.95, 1300], [1.0, 1700], [1.05, 1800], [0.9, 950], [0.85, 800], [0.95, 1200], [1.05, 1700],
  [1.1, 2100], [0.85, 800], [0.98, 1400], [1.05, 1900], [1.18, 2400],
];

/**
 * 전화 "알랄랄라": 글자 하나 → 짧은 음절 소리
 * @param {string} char 글자
 * @param {number} pitch 말하는 사람 목소리 높이(hz)
 */
export function babble(char, pitch) {
  const code = char.codePointAt(0);
  let ratio;
  let filterHz;
  if (code >= 0xac00 && code <= 0xd7a3) {
    [ratio, filterHz] = VOWELS[Math.floor(((code - 0xac00) % 588) / 28)];
  } else if (/[a-z0-9]/i.test(char)) {
    [ratio, filterHz] = VOWELS[code % VOWELS.length];
  } else {
    return; // 띄어쓰기·문장부호는 쉼
  }
  const hz = pitch * ratio * (0.96 + Math.random() * 0.08);
  blip({ type: 'square', hz, endHz: hz * 0.9, ms: 62, gain: 0.07, filterHz });
}

/** 인물마다 고정된 목소리 높이 (이름이 같으면 늘 같은 목소리) */
export function voicePitch(id) {
  let h = 0;
  for (const ch of String(id ?? '')) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return 200 + (h % 160); // 200~360hz
}

/**
 * 종이 "바스락": 짧은 잡음을 좁은 소리 대역으로 걸러서 (접힌 쪽지·구겨진 종이)
 * @param {number} [ms] 길이
 */
export function rustle(ms = 140) {
  const a = context();
  if (!a || a.state !== 'running') return;
  if (hasRecording('paper-unfurl', a)) {
    const clip = loadRecording(a, 'paper-unfurl');
    if (!clip || typeof clip.then === 'function') { void clip?.catch(() => {}); return; }
    try {
      const bus = a.createGain();
      const length = Math.min(clip.duration, Math.max(0.07, ms / 1000));
      const at = a.currentTime;
      bus.gain.setValueAtTime(0.30, at);
      bus.gain.linearRampToValueAtTime(0, at + length);
      bus.connect(a.destination);
      playSample(a, clip, bus, at, length).onended = () => bus.disconnect();
    } catch { /* audio can be unavailable mid-gesture */ }
    return;
  }
  try {
    const t = a.currentTime;
    const length = Math.floor(a.sampleRate * (ms / 1000));
    const buffer = a.createBuffer(1, length, a.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      // 바스락거리는 느낌: 잡음을 띄엄띄엄 세게
      data[i] = (Math.random() * 2 - 1) * (Math.random() < 0.3 ? 1 : 0.25) * (1 - i / length);
    }
    const src = a.createBufferSource();
    src.buffer = buffer;
    const band = a.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 2600 + Math.random() * 1400;
    band.Q.value = 0.9;
    const vol = a.createGain();
    vol.gain.value = 0.16;
    src.connect(band);
    band.connect(vol);
    vol.connect(a.destination);
    src.start(t);
  } catch { /* 소리를 못 내는 기기 */ }
}

/**
 * 라디오 잡음 "치지직": 계속 흐르는 잡음. 주파수에 가까워질수록 작아짐
 * @returns {{ set: (level: number) => void, stop: () => void } | null}  level 0(조용) ~ 1(시끄러움)
 */
export function radio() {
  const a = context();
  if (!a || a.state !== 'running') return null;
  if (hasRecording('static', a)) {
    return sampledLoop(a, 'static', { allowed: () => a.state === 'running', max: 0.34, fade: 0.05 });
  }
  try {
    const length = a.sampleRate * 2;
    const buffer = a.createBuffer(1, length, a.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (Math.random() < 0.08 ? 1 : 0.45); // 가끔 '틱' 튀는 잡음
    const src = a.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const band = a.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1800;
    band.Q.value = 0.6;
    const vol = a.createGain();
    vol.gain.value = 0.0001;
    src.connect(band);
    band.connect(vol);
    vol.connect(a.destination);
    src.start();
    let stopped = false;
    return {
      set(level) {
        if (stopped) return;
        const v = Math.max(0.0001, Math.min(1, level) * 0.09);
        vol.gain.setTargetAtTime(v, a.currentTime, 0.05);
      },
      stop() {
        if (stopped) return;
        stopped = true;
        try {
          vol.gain.setTargetAtTime(0.0001, a.currentTime, 0.08);
          src.stop(a.currentTime + 0.4);
        } catch { /* 이미 멈춤 */ }
      },
    };
  } catch {
    return null;
  }
}

const FLOOR = 0.0001;

// 작은 트랜지언트도 클릭 없이 시작/종료할 수 있도록 각 층의 진폭에 짧은 곡선을 적용.
function envelope(a, bus, t, length, peak, attack = 0.008) {
  const vol = a.createGain();
  vol.gain.setValueAtTime(FLOOR, t);
  vol.gain.exponentialRampToValueAtTime(peak, t + Math.min(attack, length / 2));
  vol.gain.exponentialRampToValueAtTime(FLOOR, t + length);
  vol.connect(bus);
  return vol;
}

function tone(a, bus, t, length, peak, pitch, type = 'sine', attack) {
  const src = a.createOscillator();
  src.type = type;
  src.frequency.setValueAtTime(pitch[0], t);
  for (let i = 1; i < pitch.length; i++) {
    src.frequency.exponentialRampToValueAtTime(pitch[i], t + length * i / (pitch.length - 1));
  }
  src.connect(envelope(a, bus, t, length, peak, attack));
  src.start(t);
  src.stop(t + length + 0.012);
}

const noiseBuffers = new WeakMap();

function noise(a, bus, t, length, peak, hz, { q = 0.9, type = 'bandpass', tailHz = hz, attack } = {}) {
  let buffer = noiseBuffers.get(a);
  if (!buffer) {
    buffer = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noiseBuffers.set(a, buffer);
  }
  const src = a.createBufferSource();
  src.buffer = buffer;
  const filter = a.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(hz, t);
  filter.frequency.exponentialRampToValueAtTime(tailHz, t + length);
  src.connect(filter);
  filter.connect(envelope(a, bus, t, length, peak, attack));
  src.start(t, Math.random() * 0.8, length);
}

// 모음의 공명 대역으로 말의 리듬만 만들어요. 뒤쪽과 앞쪽 모두 같은 리듬이에요.
function voiceTexture(a, bus, t, behindDoor) {
  let out = bus;
  if (behindDoor) {
    const door = a.createBiquadFilter();
    door.type = 'lowpass';
    door.frequency.setValueAtTime(570, t);
    door.Q.value = 0.68;
    door.connect(bus);
    out = door;
  }
  const syllables = [
    [0.008, 0.16, 111, 126, 470, 1420, 2240, 0.82],
    [0.192, 0.142, 119, 117, 350, 980, 2130, 1],
    [0.365, 0.195, 112, 103, 675, 1210, 2530, 0.9],
    [0.647, 0.094, 108, 113, 330, 1960, 2670, 0.79],
    [0.78, 0.234, 101, 84, 490, 1000, 2220, 0.72],
  ];
  for (const [offset, length, pitch, tail, f1, f2, f3, strength] of syllables) {
    const start = t + offset;
    const voice = a.createOscillator();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(pitch, start);
    voice.frequency.exponentialRampToValueAtTime((pitch + tail) / 2 * 1.035, start + length * 0.35);
    voice.frequency.exponentialRampToValueAtTime(tail, start + length);
    for (const [frequency, gain, q] of [[f1, 0.12, 3.8], [f2, 0.076, 4.8], [f3, 0.05, 5.5]]) {
      const band = a.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.setValueAtTime(frequency, start);
      band.Q.value = q;
      voice.connect(band);
      band.connect(envelope(a, out, start, length, gain * strength, length * 0.22));
    }
    voice.start(start);
    voice.stop(start + length + 0.013);
    noise(a, out, start, length * 0.53, 0.056 * strength, 2150 + offset * 640, { tailHz: 1770, attack: 0.018 });
  }
}

function recedingSteps(a, bus, t) {
  for (const [offset, strength, cutoff] of [
    [0, 1, 1700], [0.285, 0.68, 1340], [0.58, 0.43, 950], [0.889, 0.26, 645], [1.211, 0.13, 450],
  ]) {
    const step = t + offset;
    tone(a, bus, step, 0.19, 0.21 * strength, [117, 55]);
    noise(a, bus, step, 0.12, 0.31 * strength, cutoff, { type: 'lowpass', tailHz: cutoff * 0.52, attack: 0.008 });
    noise(a, bus, step + 0.031, 0.09, 0.072 * strength, cutoff * 0.67, { q: 1.15, tailHz: cutoff * 0.43 });
  }
}

function hallwayTail(a, bus, t, spacing) {
  synthesize(a, bus, 'slam', t, spacing);
  // 짧고 가깝게 돌아오는 벽 반사음 뒤에, 서로 겹치며 낮아지는 잔향.
  const echoes = [
    [0.071, 0.123, 1670], [0.119, 0.081, 1270], [0.184, 0.064, 1060],
    [0.246, 0.043, 850], [0.335, 0.03, 780], [0.447, 0.019, 680], [0.569, 0.012, 560],
  ];
  echoes.forEach(([offset, strength, ceiling], i) => {
    const time = t + offset;
    noise(a, bus, time, 0.15 + i * 0.018, strength, ceiling, {
      type: 'lowpass', tailHz: ceiling * 0.55, attack: 0.006 + i * 0.003,
    });
    if (i < 4) tone(a, bus, time, 0.175, strength * 0.5, [90 - i * 4, 52], 'sine', 0.012);
  });
  noise(a, bus, t + 0.13, 1.05, 0.038, 560, { type: 'lowpass', tailHz: 260, attack: 0.18 });
}

function synthesize(a, bus, id, t, spacing) {
  const hit = (time, strength = 1) => {
    tone(a, bus, time, 0.21, 0.23 * strength, [162, 73]);
    tone(a, bus, time, 0.11, 0.065 * strength, [259, 153], 'triangle');
    noise(a, bus, time, 0.065, 0.22 * strength, 520, { tailHz: 330, attack: 0.003 });
  };
  switch (id) {
    case 'gunshot':
      noise(a, bus, t, .09, .42, 2400, { type: 'lowpass', tailHz: 700, attack: .001 });
      noise(a, bus, t + .02, .9, .22, 420, { type: 'lowpass', tailHz: 110, attack: .004 });
      break;
    case 'thunder':
      noise(a, bus, t, .36, .32, 1050, { type: 'lowpass', tailHz: 350, attack: .012 });
      noise(a, bus, t + .045, 2.35, .36, 240, { type: 'lowpass', tailHz: 86, attack: .09 });
      noise(a, bus, t + .31, 1.49, .14, 420, { type: 'lowpass', tailHz: 121, attack: .22 });
      break;
    case 'rain':
      noise(a, bus, t, 2.4, .12, 2850, { q: .5, tailHz: 1850, attack: .24 });
      noise(a, bus, t + .06, 2.3, .09, 1050, { q: .6, tailHz: 780, attack: .27 });
      break;
    case 'knock':
      [1, 0.81, 0.92].forEach((strength, i) => hit(t + i * spacing, strength));
      break;
    case 'heels':
      [0, 0.25, 0.51, 0.77].forEach((offset, i) => {
        const step = t + offset;
        tone(a, bus, step, 0.045, 0.085, [i % 2 ? 1470 : 1830, 980], 'triangle', 0.002);
        noise(a, bus, step + 0.011, 0.048, 0.32, 3200, { q: 1.6, tailHz: 1800, attack: 0.002 });
      });
      break;
    case 'heavy-step':
      [0, 0.43].forEach((offset) => {
        const step = t + offset;
        tone(a, bus, step, 0.24, 0.23, [121, 55]);
        noise(a, bus, step + 0.012, 0.21, 0.34, 590, { type: 'lowpass', tailHz: 280, attack: 0.018 });
      });
      break;
    // 훌쩍: 코로 짧게 두 번 들이쉬는 숨. 녹음 없이 잡음만 걸러 만들어요.
    case 'sniffle':
      [[0, 0.2, 0.3], [0.3, 0.32, 0.24]].forEach(([offset, length, peak]) => {
        noise(a, bus, t + offset, length, peak, 1100, { q: 1.4, tailHz: 2600, attack: 0.06 });
        noise(a, bus, t + offset, length * 0.8, peak * 0.35, 420, { type: 'lowpass', tailHz: 300, attack: 0.05 });
      });
      break;
    // 눈물 툭: 종이에 물방울이 떨어지는 아주 작은 소리
    case 'passbook-print':
      // 통장 프린터: 도트 헤드가 빠르게 두드리는 소리 두 줄 + 끝에 통장이 밀려 나오는 소리 (브라우저 합성)
      for (let i = 0; i < 34; i++) {
        const at = t + 0.08 + i * 0.024 + (i >= 17 ? 0.12 : 0);
        noise(a, bus, at, 0.016, 0.11 + (i % 3) * 0.02, 2600 + (i % 5) * 140, { q: 3, tailHz: 2200, attack: 0.001 });
      }
      tone(a, bus, t + 0.02, 0.06, 0.05, [180, 120], 'triangle');
      noise(a, bus, t + 1.08, 0.32, 0.16, 900, { q: 0.7, tailHz: 1600, attack: 0.03 });
      break;
    case 'tear-drop':
      tone(a, bus, t, 0.09, 0.07, [980, 520]);
      noise(a, bus, t, 0.05, 0.16, 1500, { type: 'lowpass', tailHz: 600, attack: 0.002 });
      break;
    case 'wet-step':
      [0, 0.31, 0.65].forEach((offset) => {
        const step = t + offset;
        noise(a, bus, step, 0.18, 0.37, 970, { q: 1.8, tailHz: 360, attack: 0.027 });
        noise(a, bus, step + 0.044, 0.105, 0.18, 2800, { q: 2.2, tailHz: 950, attack: 0.022 });
        tone(a, bus, step + 0.02, 0.11, 0.051, [133, 72]);
      });
      break;
    case 'creak':
      tone(a, bus, t, 0.82, 0.09, [117, 174, 152, 262, 218, 361, 329], 'sawtooth', 0.14);
      tone(a, bus, t + 0.07, 0.72, 0.045, [176, 160, 253, 217, 389, 351, 462], 'triangle', 0.16);
      noise(a, bus, t, 0.83, 0.33, 640, { q: 4, tailHz: 1700, attack: 0.16 });
      break;
    case 'thud':
      tone(a, bus, t, 0.39, 0.31, [103, 43], 'sine');
      noise(a, bus, t, 0.13, 0.17, 410, { type: 'lowpass', tailHz: 170, attack: 0.004 });
      break;
    case 'slam':
      tone(a, bus, t, 0.32, 0.27, [175, 54]);
      noise(a, bus, t, 0.18, 0.43, 2130, { q: 0.65, tailHz: 615, attack: 0.002 });
      tone(a, bus, t + 0.018, 0.23, 0.068, [502, 227], 'triangle', 0.003);
      break;
    case 'shutter':
      noise(a, bus, t, 0.55, 0.38, 410, { q: 3, tailHz: 240, attack: 0.11 });
      for (let i = 0; i < 6; i++) {
        tone(a, bus, t + i * 0.077, 0.09, 0.039, [185 - i * 11, 72], 'triangle', 0.01);
      }
      synthesize(a, bus, 'thud', t + 0.52, spacing);
      break;
    case 'heartbeat':
      [0, 0.55, 1.1].forEach((offset) => {
        tone(a, bus, t + offset, 0.15, 0.28, [85, 48], 'sine', 0.018);
        tone(a, bus, t + offset + 0.13, 0.14, 0.16, [71, 38], 'sine', 0.015);
        tone(a, bus, t + offset + 0.008, 0.086, 0.051, [152, 83], 'triangle');
      });
      break;
    case 'latch':
      noise(a, bus, t, 0.051, 0.24, 1930, { q: 2.0, tailHz: 1050, attack: 0.003 });
      noise(a, bus, t + 0.058, 0.093, 0.28, 2850, { q: 2.3, tailHz: 1370, attack: 0.002 });
      tone(a, bus, t + 0.061, 0.096, 0.08, [917, 357], 'triangle', 0.003);
      break;
    case 'click':
      tone(a, bus, t, 0.032, 0.075, [1780, 940], 'triangle', 0.002);
      noise(a, bus, t, 0.041, 0.27, 3430, { tailHz: 1800, attack: 0.002 });
      break;
    case 'static':
      [0, 0.11, 0.173, 0.25].forEach((offset, i) => {
        noise(a, bus, t + offset, i === 3 ? 0.21 : 0.085, 0.29, 1700 + i * 400, { tailHz: 910, attack: 0.004 });
      });
      break;
    case 'crowd-cheer':
      // Fallback for older audio engines without recorded-sample decoding.
      noise(a, bus, t, 1.65, 0.18, 470, { q: 0.55, tailHz: 260, attack: 0.13 });
      noise(a, bus, t + 0.12, 1.25, 0.13, 940, { q: 0.8, tailHz: 520, attack: 0.15 });
      break;
    case 'court-whistle':
      // 숨이 붙는 소리, 약간 다른 두 공명 주파수, 체육관에서 돌아오는 짧은 울림.
      noise(a, bus, t, 0.13, 0.076, 2700, { q: 1.1, tailHz: 3500, attack: 0.029 });
      tone(a, bus, t + 0.014, 0.25, 0.077, [2000, 2330, 2290, 2360, 2210], 'sine', 0.03);
      tone(a, bus, t + 0.024, 0.23, 0.037, [2490, 2460, 2500, 2380], 'sine', 0.037);
      tone(a, bus, t + 0.119, 0.23, 0.019, [2300, 2130], 'sine', 0.043);
      break;
    case 'court-timeout':
      // 경기 종료 신호와 헷갈리지 않게 쉼이나 잔향 없이 짧고 또렷한 삑 한 번.
      noise(a, bus, t, 0.058, 0.078, 2930, { q: 1.15, tailHz: 3500, attack: 0.012 });
      tone(a, bus, t + 0.004, 0.14, 0.086, [2200, 2580, 2510], 'sine', 0.013);
      tone(a, bus, t + 0.006, 0.128, 0.022, [2870, 2850, 2760], 'sine', 0.015);
      break;
    case 'court-match-end':
      // 길게 한 번 불고 잠시 쉬었다 짧게 한 번 더. 끝 음이 체육관에 작게 남아요.
      for (const [offset, length, strength] of [[0, 0.41, 1], [0.57, 0.19, 0.86]]) {
        const at = t + offset;
        noise(a, bus, at, 0.09, 0.075 * strength, 2340, { q: 1.1, tailHz: 3000, attack: 0.024 });
        tone(a, bus, at + 0.011, length, 0.082 * strength, [1850, 2190, 2240, 2150, 1990], 'sine', 0.042);
        tone(a, bus, at + 0.019, length * 0.91, 0.033 * strength, [2480, 2440, 2500, 2300], 'sine', 0.036);
        tone(a, bus, at + 0.091, length * 0.76, 0.014 * strength, [2180, 2050], 'sine', 0.047);
      }
      break;
    case 'receive-snap':
      // 공이 팔에 닿는 짧은 탁: 낮은 공명과 맨 앞의 순간적인 마찰.
      tone(a, bus, t, 0.086, 0.24, [236, 111], 'sine', 0.003);
      noise(a, bus, t, 0.044, 0.24, 1550, { q: 1.25, tailHz: 590, attack: 0.0025 });
      noise(a, bus, t + 0.016, 0.072, 0.052, 980, { type: 'lowpass', tailHz: 430 });
      break;
    case 'highfive-clap':
      // 두 손바닥이 맞닿는 밝은 짝. 둔한 공의 울림 없이 잔향만 가볍게.
      noise(a, bus, t, 0.027, 0.36, 3000, { q: 0.7, tailHz: 1830, attack: 0.0018 });
      noise(a, bus, t + 0.013, 0.053, 0.23, 1250, { q: 0.85, tailHz: 650, attack: 0.003 });
      noise(a, bus, t + 0.040, 0.064, 0.081, 1940, { q: 0.9, tailHz: 810, attack: 0.009 });
      break;
    case 'volleyball-bounce':
      // 공의 속 빈 울림과 마룻바닥에 닿는 파열음. 두 번째 충격은 더 작고 낮아요.
      for (const [offset, strength, timbre] of [[0, 1, 1], [0.34, 0.76, 0.91]]) {
        const at = t + offset;
        tone(a, bus, at, 0.13, 0.24 * strength, [239 * timbre, 173 * timbre], 'sine', 0.004);
        tone(a, bus, at + 0.004, 0.091, 0.066 * strength, [466 * timbre, 325 * timbre], 'triangle', 0.004);
        noise(a, bus, at, 0.075, 0.29 * strength, 2240 * timbre, { q: 1.2, tailHz: 590, attack: 0.002 });
        noise(a, bus, at + 0.067, 0.133, 0.058 * strength, 840, { type: 'lowpass', tailHz: 380, attack: 0.017 });
      }
      break;
    case 'court-shoe-squeak':
      // 체중이 실릴 때 고무가 걸리는 마찰 뒤에 높이가 떨리며 미끄러져요.
      for (const [offset, strength, scale] of [[0, 1, 1], [0.272, 0.82, 1.13]]) {
        const at = t + offset;
        noise(a, bus, at, 0.116, 0.20 * strength, 1240 * scale, { q: 2.15, tailHz: 630, attack: 0.012 });
        tone(a, bus, at + 0.009, 0.125, 0.078 * strength, [840, 1120, 890, 1370, 1040, 680].map((hz) => hz * scale), 'triangle', 0.018);
        noise(a, bus, at + 0.033, 0.083, 0.08 * strength, 3200 * scale, { q: 3, tailHz: 1480, attack: 0.011 });
      }
      break;
    case 'night-insects':
      // 서로 다른 높이에서 엇갈리는 짧은 울음. 음량은 발소리보다 낮게.
      for (const [offset, pitch, strength, pulses] of [
        [0.04, 3560, 1, 3], [0.40, 4530, 0.53, 2], [0.67, 3605, 0.86, 3],
        [1.01, 4390, 0.57, 3], [1.34, 3540, 0.76, 4], [1.81, 4430, 0.46, 2],
      ]) {
        for (let i = 0; i < pulses; i++) {
          const at = t + offset + i * 0.047;
          const peak = 0.048 * strength * (i === 0 ? 0.78 : 1);
          tone(a, bus, at, 0.041, peak, [pitch * 0.98, pitch * 1.014, pitch], 'sine', 0.009);
          noise(a, bus, at, 0.039, peak * 0.38, pitch * 1.16, { q: 3.8, tailHz: pitch, attack: 0.008 });
        }
      }
      break;
    case 'water-drop':
      [0, 0.37, 0.79].forEach((offset, i) => {
        const start = t + offset;
        tone(a, bus, start, 0.16, 0.12 - i * 0.018, [550 + i * 37, 990, 627, 480], 'sine', 0.004);
        noise(a, bus, start + 0.014, 0.079, 0.13 - i * 0.02, 1470, { q: 2.3, tailHz: 520, attack: 0.005 });
        tone(a, bus, start + 0.074, 0.13, 0.027, [376, 292], 'sine', 0.02);
      });
      break;
    case 'key-jingle':
      [0, 0.052, 0.093, 0.172, 0.217].forEach((offset, i) => {
        const start = t + offset;
        noise(a, bus, start, 0.046, 0.19 - i * 0.019, 2900 + i * 180, { q: 1.8, tailHz: 1700, attack: 0.002 });
        tone(a, bus, start, 0.12, 0.052 - i * 0.006, [1240 + i * 203, 1180 + i * 203], 'sine', 0.002);
        tone(a, bus, start, 0.068, 0.029, [2350 - i * 126, 2040 - i * 126], 'triangle', 0.002);
      });
      break;
    case 'electrical-fade':
      tone(a, bus, t, 0.61, 0.13, [100, 99, 98, 86, 61], 'triangle', 0.063);
      noise(a, bus, t + 0.065, 0.45, 0.15, 1510, { q: 1.9, tailHz: 345, attack: 0.067 });
      noise(a, bus, t + 0.48, 0.08, 0.20, 2580, { q: 1.25, tailHz: 720, attack: 0.002 });
      break;
    case 'glass-scratch':
      // 유리 표면에서 손톱이 잠깐 붙었다 미끄러지는 마찰음과 얇은 공명.
      noise(a, bus, t, 0.22, 0.18, 2450, { q: 4.5, tailHz: 3650, attack: 0.031 });
      noise(a, bus, t + 0.07, 0.14, 0.095, 4700, { q: 2.4, tailHz: 2350, attack: 0.013 });
      tone(a, bus, t + 0.035, 0.17, 0.025, [1790, 2060, 1920, 2380, 2070, 1520], 'sine', 0.046);
      noise(a, bus, t + 0.205, 0.125, 0.17, 3210, { q: 4, tailHz: 1370, attack: 0.012 });
      tone(a, bus, t + 0.225, 0.089, 0.016, [1940, 1670, 1930, 1330], 'sine', 0.019);
      break;
    case 'muffled-voice':
    case 'clear-voice':
      voiceTexture(a, bus, t, id === 'muffled-voice');
      break;
    case 'receding-step':
      recedingSteps(a, bus, t);
      break;
    case 'hall-impact':
      hallwayTail(a, bus, t, spacing);
      break;
    case 'tape-peel':
      // 가장자리에서 한 번 튄 뒤 접착면이 당겨지며 마른 파열음이 촘촘해져요.
      noise(a, bus, t, 0.075, 0.14, 2150, { q: 1.35, tailHz: 990, attack: 0.009 });
      noise(a, bus, t + 0.05, 0.4, 0.118, 1430, { q: 1.2, tailHz: 4200, attack: 0.075 });
      [0.066, 0.124, 0.173, 0.208, 0.241, 0.271, 0.302, 0.33, 0.349].forEach((offset, i) => {
        noise(a, bus, t + offset, 0.018 + (i % 3) * 0.006, 0.077 + i * 0.008, 1700 + i * 196, { q: 1.85, attack: 0.002 });
      });
      noise(a, bus, t + 0.375, 0.062, 0.107, 2870, { tailHz: 1220, attack: 0.003 });
      break;
    case 'envelope-tear':
      // 종이 결이 서로 다른 구간을 찢으며 방향과 세기가 변하고 끝에서 봉투가 부스럭거려요.
      [
        [0, 0.083, 0.096, 1540, 1290], [0.028, 0.147, 0.23, 2300, 1130],
        [0.117, 0.096, 0.156, 1570, 970], [0.192, 0.116, 0.23, 3050, 1520],
        [0.284, 0.071, 0.16, 2290, 1040], [0.331, 0.195, 0.114, 1690, 820],
      ].forEach(([offset, length, gain, cutoff, tail]) => {
        noise(a, bus, t + offset, length, gain, cutoff, { q: 0.8, tailHz: tail, attack: 0.004 + offset * 0.03 });
      });
      break;
    case 'pencil-scratch':
      // 연필심이 끝에서 가볍게 걸리고 멎는 짧은 필기 획 세 번.
      [[0, 0.114, 0.12], [0.166, 0.185, 0.145], [0.409, 0.115, 0.104]].forEach(([offset, length, gain], i) => {
        const at = t + offset;
        noise(a, bus, at, length, gain, 1780 - i * 163, { q: 1.5, tailHz: 2600 - i * 270, attack: 0.022 });
        noise(a, bus, at + length * 0.66, length * 0.39, gain * 0.58, 3100 - i * 280, { q: 2, tailHz: 1620, attack: 0.006 });
      });
      break;
    case 'paper-unfurl':
      // 눌려 있던 주름이 연달아 풀린 다음, 종이가 한 번 길게 스침.
      noise(a, bus, t, 0.044, 0.25, 1950, { q: 1.3, tailHz: 960, attack: 0.002 });
      noise(a, bus, t + 0.036, 0.077, 0.17, 2750, { q: 1.2, tailHz: 1520, attack: 0.003 });
      noise(a, bus, t + 0.09, 0.063, 0.13, 1980, { q: 0.85, tailHz: 1100, attack: 0.003 });
      noise(a, bus, t + 0.108, 0.27, 0.13, 3100, { q: 0.8, tailHz: 1050, attack: 0.036 });
      break;
    case 'vibration':
      [0, 0.29].forEach((offset) => {
        tone(a, bus, t + offset, 0.22, 0.15, [101, 141, 126, 77], 'triangle', 0.043);
        tone(a, bus, t + offset, 0.21, 0.058, [203, 278, 254, 157], 'square', 0.034);
        noise(a, bus, t + offset, 0.23, 0.15, 254, { q: 4, attack: 0.04 });
      });
      break;
  }
}

// Seconds from the start of a full clip to the next repeat, including a short breath.
const REPEAT_GAP = new Map(Object.entries({
  click:.29, latch:.38, thud:.59, slam:.56, shutter:1.13, heartbeat:1.59,
  heels:1.03, 'heavy-step':.87, 'wet-step':1.05, creak:1.06, static:.66, vibration:.72,
  'glass-scratch':.55, 'water-drop':1.20, 'key-jingle':.53, 'electrical-fade':.84, 'night-insects':2.14,
  'tape-peel':.66, 'envelope-tear':.74, 'pencil-scratch':.74, 'paper-unfurl':.56,
  'crowd-cheer':1.8, 'court-whistle':.55, 'court-timeout':.33, 'court-match-end':1.0,
  'volleyball-bounce':.75, 'court-shoe-squeak':.64, 'receive-snap':.30, 'highfive-clap':.31,
  gunshot:1.35, sniffle:.95, 'tear-drop':.5, 'passbook-print':1.6,
}));
export function effectCycle(id, spacing = .45) {
  return id === 'knock' ? 2 * spacing + .39 : REPEAT_GAP.get(id) ?? 2.45;
}

/**
 * 사용자 활성화 이후만 재생. allowed는 재생 직전에도 확인해요.
 * 노크 기본 간격은 0.45초, 글자 연출과 맞출 때는 0.5초로 지정.
 * @param {string} name
 * @param {{ spacing?: number, repeat?: number, allowed?: () => boolean, immediate?: boolean }} [options]
 * @returns {{ stop: () => void } | null}
 */
export function playEffect(name, { spacing = 0.45, repeat = 1, allowed = () => true, immediate = false } = {}) {
  const id = resolveSoundEffect(name);
  if (!id || !allowed() || !unlocked || !audio) return null;
  const a = audio;
  let bus;
  const sources = [];
  let stopped = false;
  let cleanup;
  const count = [2, 3].includes(repeat) ? repeat : 1;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    clearTimeout(cleanup);
    for (const source of sources) { try { source.stop(); } catch { /* already ended */ } }
    try { bus?.disconnect(); } catch { /* 이미 분리됨 */ }
  };
  const play = (recorded = null) => {
    if (stopped || !allowed() || a.state !== 'running') return;
    try {
      bus = a.createGain();
      // 갑작스런 소리도 모바일 이어폰에서 지나치게 크지 않게 제한.
      bus.gain.value = recorded ? 0.58 * recordingGain(id) : 0.48;
      bus.connect(a.destination);
      const beat = Number.isFinite(spacing) ? Math.max(0.2, Math.min(1, spacing)) : 0.45;
      const start = a.currentTime;
      if (recorded && id === 'pencil-scratch') {
        const takes = Array.isArray(recorded) ? recorded : [recorded];
        let end = start;
        takes.forEach((take, i) => {
          const at = end + (i ? .15 : 0);
          const rate = .9 + .13 * Math.random();
          const cents = -55 + 110 * Math.random();
          const source = playSample(a, take, bus, at, take.duration, { rate, cents });
          sources.push(source);
          end = at + take.duration / (rate * 2 ** ((source.detune ? cents : 0) / 1200));
        });
        cleanup = setTimeout(stop, (end - start) * 1000 + 90);
      } else if (recorded) {
        const knock = id === 'knock';
        const clips = Array.isArray(recorded) ? recorded : [recorded];
        const duration = Math.max(...clips.map((clip) => clip.duration));
        const hitLength = knock ? Math.min(beat, duration) : duration;
        const clipLength = hitLength + (knock ? 2 * beat : 0);
        const gap = clipLength + 0.15;
        for (let i = 0; i < count; i++) {
          for (let hit = 0; hit < (knock ? 3 : 1); hit++) {
            sources.push(playSample(a, clips[hit % clips.length], bus, start + i * gap + hit * beat, hitLength));
          }
        }
        cleanup = setTimeout(stop, (clipLength + (count - 1) * gap) * 1000 + 90);
      } else {
        const gap = effectCycle(id, beat);
        for (let i = 0; i < count; i++) synthesize(a, bus, id, start + i * gap, beat);
        cleanup = setTimeout(stop, 2500 + (count - 1) * gap * 1000);
      }
    } catch { stop(); }
  };
  const prepare = () => {
    if (stopped || !allowed()) return;
    if (id === 'pencil-scratch' && hasRecording(id, a)) {
      const takes = Array.from({ length: count }, () => {
        const take = nextPencilTake();
        const clip = loadRecording(a, take);
        // If a new asset is missing, keep the original cue available.
        return typeof clip?.then === 'function' && take !== id
          ? Promise.resolve(clip).catch(() => loadRecording(a, id)) : clip;
      });
      if (takes.some((clip) => typeof clip?.then === 'function')) void Promise.all(takes).then(play).catch(() => play());
      else play(takes);
      return;
    }
    const clip = loadRecording(a, id);
    if (clip && id === 'knock') {
      const clips = [clip, loadRecording(a, 'knock-2') || clip, loadRecording(a, 'knock-3') || clip];
      if (clips.some((item) => typeof item.then === 'function')) void Promise.all(clips).then(play).catch(stop);
      else play(clips);
    } else if (clip && typeof clip.then === 'function') {
      if (immediate) {
        // A UI click should never arrive late or double when decoding finishes.
        void clip.catch(() => {});
        play();
      } else void clip.then(play).catch(() => (id === 'rain' || id === 'thunder') ? play() : stop());
    }
    else play(clip);
  };
  if (a.state === 'running') prepare();
  else if (resuming) void resuming.then(prepare);
  else return null;
  return { stop };
}

/** 미리듣기 버튼의 실제 클릭을 이용. 재생 중이던 미리듣기는 끊어요. */
let preview = null;
export function previewEffect(name, event, repeat = 1) {
  if (!unlockAudio(event)) return null;
  preview?.stop();
  preview = playEffect(name, { repeat });
  return preview;
}

/** 종이 펴기 동작을 완료한 순간의 주름 소리. */
export function paperUnfurl() {
  return playEffect('paper-unfurl');
}

const rainBuffers = new WeakMap();

// 싸한 물보라에 불규칙하게 작은 빗방울이 포개져요. 끝과 처음을 섞어서 반복 이음새를 감춤.
function rainTexture(a) {
  let texture = rainBuffers.get(a);
  if (texture) return texture;
  const rate = a.sampleRate;
  const fade = Math.max(1, Math.floor(rate * 0.05));
  const length = Math.floor(rate * 3.71) + fade;
  const buffer = a.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  let body = 0;
  let low = 0;
  let drop = 0;
  let previous = 0;
  const pass = 1 - Math.exp(-2 * Math.PI * 2900 / rate);
  const bass = 1 - Math.exp(-2 * Math.PI * 220 / rate);
  const decay = Math.exp(-1 / (rate * 0.018));
  for (let i = 0; i < length; i++) {
    const grain = Math.random() * 2 - 1;
    body += pass * (grain - body);
    low += bass * (body - low);
    if (Math.random() < 29 / rate) drop = 0.055 + Math.random() * 0.18;
    drop *= decay;
    const flicker = (grain - previous) * drop;
    previous = grain;
    data[i] = (body - low * 0.77) * 0.34 + flicker * 0.43;
  }
  for (let i = 0; i < fade; i++) {
    const end = length - fade + i;
    const weight = i / fade;
    data[end] = data[end] * (1 - weight) + data[i] * weight;
  }
  texture = { buffer, loopStart: fade / rate, loopEnd: length / rate };
  rainBuffers.set(a, texture);
  return texture;
}

/**
 * 약한 빗소리 배경. 독자 한 명당 호출자가 핸들 하나만 유지해요.
 * 기본 stop()은 예약된 재생까지 취소하며, 배경만 즉시 잘라요.
 * @param {{ allowed?: () => boolean }} [options]
 * @returns {{ stop: (options?: { immediate?: boolean }) => void } | null}
 */
export function startRain({ allowed = () => true } = {}) {
  if (!allowed() || !unlocked || !audio) return null;
  const a = audio;
  if (hasRecording('rain-loop', a)) return sampledLoop(a, 'rain-loop', { allowed, max: 0.22, initial: 1, fade: 0.055, resume: resuming });
  let source;
  let bus;
  let stopped = false;
  const disconnect = () => {
    try { source?.disconnect(); } catch { /* 이미 분리됨 */ }
    try { bus?.disconnect(); } catch { /* 이미 분리됨 */ }
    source = null;
    bus = null;
  };
  const stop = ({ immediate = true } = {}) => {
    if (stopped) return;
    stopped = true;
    if (!source || !bus) return;
    try {
      const t = a.currentTime;
      if (!immediate && a.state === 'running') {
        bus.gain.cancelScheduledValues(t);
        bus.gain.setTargetAtTime(FLOOR, t, 0.014);
        source.stop(t + 0.075);
        return;
      }
      source.stop(t);
    } catch { /* 정지 상태에서 분리는 아래에서 처리 */ }
    disconnect();
  };
  const play = () => {
    if (stopped || !allowed() || a.state !== 'running') return;
    try {
      const t = a.currentTime;
      const { buffer, loopStart, loopEnd } = rainTexture(a);
      source = a.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = loopStart;
      source.loopEnd = loopEnd;
      source.onended = disconnect;
      bus = a.createGain();
      bus.gain.setValueAtTime(FLOOR, t);
      bus.gain.exponentialRampToValueAtTime(0.31, t + 0.17);
      source.connect(bus);
      bus.connect(a.destination);
      source.start(t, loopStart);
    } catch { disconnect(); }
  };
  if (a.state === 'running') play();
  else if (resuming) void resuming.then(play);
  else return null;
  return { stop };
}

const crowdBuffers = new WeakMap();

// 섞인 관중의 모음처럼 들리는 공명대와 제각기 솟는 짧은 환호. 음성 샘플을 쓰지 않아요.
function crowdTexture(a) {
  let texture = crowdBuffers.get(a);
  if (texture) return texture;
  const rate = a.sampleRate;
  const overlap = Math.max(1, Math.floor(rate * 0.065));
  const length = Math.floor(rate * 3.73) + overlap;
  const buffer = a.createBuffer(1, length, rate);
  const samples = buffer.getChannelData(0);
  const step = 2 * Math.PI / rate;
  const lowStep = 1 - Math.exp(-step * 295);
  const midStep = 1 - Math.exp(-step * 1030);
  const highStep = 1 - Math.exp(-step * 2530);
  let low = 0, mid = 0, high = 0;
  let phase = 0, phase2 = 0, phase3 = 0;
  const blend = (at, frequency, offset) => 0.5 + 0.5 * Math.sin(at * 2 * Math.PI * frequency + offset);
  for (let i = 0; i < length; i++) {
    const at = i / rate;
    const grain = Math.random() * 2 - 1;
    low += lowStep * (grain - low);
    mid += midStep * (grain - mid);
    high += highStep * (grain - high);
    const a1 = blend(at, 1.51, 0.9);
    const a2 = blend(at, 1.85, 4.1);
    const a3 = blend(at, 2.12, 2.2);
    phase += step * (224 + 44 * a1);
    phase2 += step * (277 + 67 * a2);
    phase3 += step * (336 + 51 * a3);
    const distant = (mid - low) * 0.52 + (high - mid) * 0.46;
    const cheers = (Math.sin(phase) + 0.34 * Math.sin(2 * phase)) * a1 ** 4 * 0.034
      + (Math.sin(phase2) + 0.26 * Math.sin(3 * phase2)) * a2 ** 5 * 0.03
      + Math.sin(phase3) * a3 ** 6 * 0.021;
    samples[i] = (distant * (0.77 + 0.16 * a1 + 0.13 * a2) + cheers) * 0.80;
  }
  for (let i = 0; i < overlap; i++) {
    const at = length - overlap + i;
    const mix = i / overlap;
    samples[at] = samples[at] * (1 - mix) + samples[i] * mix;
  }
  texture = { buffer, loopStart: overlap / rate, loopEnd: length / rate };
  crowdBuffers.set(a, texture);
  return texture;
}

/**
 * 장면 하나의 관중 소리. 처음에는 무음이고 응원 미터에 따라 커져요.
 * @param {{ allowed?: () => boolean }} [options]
 * @returns {{ setLevel: (ratio: number) => void, stop: () => void } | null}
 */
export function startCheerCrowd({ allowed = () => true } = {}) {
  if (!allowed() || !unlocked || !audio) return null;
  const a = audio;
  if (hasRecording('crowd-loop', a)) return sampledLoop(a, 'crowd-loop', { allowed, max: 0.38, resume: resuming });
  let source = null;
  let bus = null;
  let stopped = false;
  let level = 0;
  const disconnect = () => {
    try { source?.disconnect(); } catch { /* 이미 분리됨 */ }
    try { bus?.disconnect(); } catch { /* 이미 분리됨 */ }
    source = null;
    bus = null;
  };
  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (!source || !bus) return;
    const at = a.currentTime;
    try {
      if (allowed() && a.state === 'running') {
        bus.gain.cancelScheduledValues(at);
        bus.gain.setTargetAtTime(0, at, 0.010);
        source.stop(at + 0.065);
        return;
      }
      source.stop(at);
    } catch { /* 정지 상태에서 분리는 아래에서 처리 */ }
    disconnect();
  };
  const applyLevel = () => {
    if (stopped) return;
    if (!allowed()) { stop(); return; }
    if (!bus || a.state !== 'running') return;
    const at = a.currentTime;
    bus.gain.cancelScheduledValues(at);
    bus.gain.setTargetAtTime(0.37 * level, at, 0.039);
  };
  const setLevel = (ratio) => {
    level = Number.isFinite(ratio) ? Math.max(0, Math.min(1, ratio)) : 0;
    applyLevel();
  };
  const play = () => {
    if (stopped || !allowed() || a.state !== 'running') return;
    try {
      const { buffer, loopStart, loopEnd } = crowdTexture(a);
      source = a.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = loopStart;
      source.loopEnd = loopEnd;
      source.onended = disconnect;
      bus = a.createGain();
      bus.gain.value = 0;
      source.connect(bus);
      bus.connect(a.destination);
      source.start(a.currentTime, loopStart);
      applyLevel();
    } catch { disconnect(); }
  };
  if (a.state === 'running') play();
  else if (resuming) void resuming.then(play);
  else return null;
  return { setLevel, stop };
}

/** A short, original two-tone cue for fictional incoming phone messages. */
export function phoneMessagePing() {
  const a = context();
  if (!a || a.state !== 'running') return;
  const t = a.currentTime;
  tone(a,a.destination,t,.095,.028,680,'sine',.008);
  tone(a,a.destination,t+.049,.135,.022,940,'sine',.009);
}
