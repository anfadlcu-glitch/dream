// @ts-check
/**
 * 추리게임 소리: 빗소리 배경음(끊김 없이 반복) + 가끔 천둥 + 단서 띠롱 + 짧은 효과음.
 *
 * - 브라우저는 사람이 화면을 한 번 누르기 전엔 소리를 못 내요. 그래서 첫 터치 때 배경음을 켜요.
 * - 배경음은 Web Audio로 반복해요. <audio loop>은 이음새마다 '뚝' 끊기는 틈이 생겨서요.
 *   MP3는 앞뒤에 아주 짧은 무음이 붙으니, 그 무음을 건너뛰는 자리(loopStart·loopEnd)를 찾아서 반복해요.
 * - 탭을 내리면(다른 앱으로 가면) 소리를 멈추고, 돌아오면 다시 켜요.
 */

/** @type {AudioContext|null} */
let ctx = null;
let on = true;
/** @type {any} */
let cfg = null;
/** @type {Record<string, Promise<AudioBuffer|null>>} */
const buffers = {};
/** @type {GainNode|null} */
let bgmGain = null;
/** @type {AudioBufferSourceNode|null} */
let bgmSource = null;
let thunderTimer = 0;
let started = false;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || /** @type {any} */ (window).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended' && on && !document.hidden) void ctx.resume();
  return ctx;
}

/** 소리 파일 읽기 (한 번만) */
function load(url) {
  if (!url) return Promise.resolve(null);
  buffers[url] ??= fetch(url)
    .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(String(res.status)))))
    .then((data) => new Promise((resolve, reject) => audio()?.decodeAudioData(data, resolve, reject)))
    .catch(() => null);
  return buffers[url];
}

/** MP3 앞뒤에 붙은 무음을 빼고 진짜 소리가 있는 구간 */
function soundSpan(buffer) {
  const data = buffer.getChannelData(0);
  const quiet = 0.0015;
  let a = 0, b = data.length - 1;
  while (a < b && Math.abs(data[a]) < quiet) a += 1;
  while (b > a && Math.abs(data[b]) < quiet) b -= 1;
  return [a / buffer.sampleRate, (b + 1) / buffer.sampleRate];
}

function playOnce(buffer, volume, { rate = 1, lowpass = 0 } = {}) {
  const ac = audio();
  if (!ac || !buffer || !on) return;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  const gain = ac.createGain();
  gain.gain.value = volume;
  let tail = /** @type {AudioNode} */ (gain);
  src.connect(gain);
  if (lowpass) {
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    gain.connect(filter);
    tail = filter;
  }
  tail.connect(ac.destination);
  src.start();
}

async function startBgm() {
  const ac = audio();
  if (!ac || !cfg?.bgm || bgmSource) return;
  const buffer = await load(cfg.bgm);
  if (!buffer || bgmSource) return;
  const [loopStart, loopEnd] = soundSpan(buffer);
  bgmGain = ac.createGain();
  bgmGain.gain.setValueAtTime(0, ac.currentTime);
  bgmGain.gain.linearRampToValueAtTime(on ? cfg.bgmVolume : 0, ac.currentTime + 2.5);
  bgmSource = ac.createBufferSource();
  bgmSource.buffer = buffer;
  bgmSource.loop = true;
  bgmSource.loopStart = loopStart;
  bgmSource.loopEnd = loopEnd;
  bgmSource.connect(bgmGain);
  bgmGain.connect(ac.destination);
  bgmSource.start(0, loopStart);
}

function scheduleThunder() {
  clearTimeout(thunderTimer);
  const t = cfg?.thunder;
  if (!t || !on) return;
  const [min, max] = t.every;
  thunderTimer = window.setTimeout(async () => {
    const buffer = await load(t.src);
    if (on && !document.hidden) {
      const near = Math.random();
      // 가까운 천둥은 크고 또렷하게, 먼 천둥은 작고 웅웅하게
      playOnce(buffer, t.volume[0] + (t.volume[1] - t.volume[0]) * near,
        { rate: 0.88 + Math.random() * 0.14, lowpass: 700 + near * 3800 });
    }
    scheduleThunder();
  }, (min + Math.random() * (max - min)) * 1000);
}

/** 사건의 소리 설정을 받고, 첫 터치를 기다림 */
export function setupSound(soundConfig) {
  cfg = soundConfig ?? null;
  if (cfg?.clue) void load(cfg.clue);
  if (cfg?.lie) void load(cfg.lie.src);
  const begin = () => {
    if (started) return;
    started = true;
    audio();
    if (on) { void startBgm(); scheduleThunder(); }
  };
  document.addEventListener('pointerdown', begin, { once: true, capture: true });
  document.addEventListener('keydown', begin, { once: true, capture: true });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else if (on) void ctx.resume();
  });
}

/** 소리 켜기/끄기 (배경음·천둥·효과음 전부) */
export function setSound(value) {
  on = value;
  const ac = audio();
  if (bgmGain && ac) {
    bgmGain.gain.cancelScheduledValues(ac.currentTime);
    bgmGain.gain.setValueAtTime(bgmGain.gain.value, ac.currentTime);
    bgmGain.gain.linearRampToValueAtTime(on ? cfg.bgmVolume : 0, ac.currentTime + 0.6);
  }
  if (on && started) { void startBgm(); scheduleThunder(); } else clearTimeout(thunderTimer);
}

export const soundIsOn = () => on;

/** 단서 획득 띠롱 (한 번 누른 동작에 단서가 여러 개 들어와도 한 번만) */
let chimePending = false;
let chimeDelay = 0;
export function chime() {
  if (!on || !cfg?.clue || chimePending) return;
  chimePending = true;
  queueMicrotask(async () => {
    chimePending = false;
    const buffer = await load(cfg.clue);
    const wait = chimeDelay;
    chimeDelay = 0;
    setTimeout(() => playOnce(buffer, cfg.clueVolume ?? 0.6), wait);
  });
}

/** 거짓말 들통! (뒤따르는 단서 띠롱은 쿵이 잦아든 뒤에) */
export function busted() {
  const lie = cfg?.lie;
  if (!on || !lie) return false;
  void load(lie.src).then((buffer) => playOnce(buffer, lie.volume ?? 0.7, { rate: lie.rate ?? 1 }));
  chimeDelay = lie.chimeAfter ?? 700;
  return true;
}

/** 짧은 합성음 (버튼 소리 등) */
export function tone(freq, dur = 0.06, type = 'triangle') {
  const ac = audio();
  if (!ac || !on) return;
  try {
    const osc = ac.createOscillator(), gain = ac.createGain();
    osc.type = /** @type {OscillatorType} */ (type);
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    gain.gain.setValueAtTime(0.05, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(gain); gain.connect(ac.destination); osc.start(); osc.stop(ac.currentTime + dur);
  } catch { /* 소리 못 내는 브라우저 */ }
}
