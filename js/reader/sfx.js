/**
 * 효과음 (소리 파일 없이 브라우저가 직접 만들어 내는 소리)
 *
 * - tick(): 메신저 타이핑 "토도독" — 아주 짧은 '톡' 소리
 * - babble(글자, 목소리): 전화 대사 "알랄랄라" — 글자마다 짧은 '음절' 소리.
 *   한글은 모음(ㅏ·ㅣ·ㅜ…)에 따라 소리 높이·울림이 달라져서 진짜 말하는 것처럼 들려요.
 *
 * 인앱 브라우저·오래된 기기에서 소리를 못 내도 오류 없이 조용히 넘어가요.
 * 브라우저 규칙상 독자가 화면을 한 번 누른 뒤에만 소리가 나요.
 */

let audio = null;
let lastTick = 0;

function context() {
  if (audio) return audio;
  try {
    const Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    audio = Ctx ? new Ctx() : null;
  } catch {
    audio = null;
  }
  return audio;
}

/** 독자가 화면을 누를 때 불러 주면, 잠들어 있던 소리 장치를 깨워요 */
export function unlockAudio() {
  const a = context();
  if (a?.state === 'suspended') a.resume().catch(() => {});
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

/** 메신저 "토도독": 너무 촘촘하면 시끄러우니 45ms에 한 번까지만 */
export function tick() {
  const now = Date.now();
  if (now - lastTick < 45) return;
  lastTick = now;
  blip({ type: 'triangle', hz: 1500 + Math.random() * 500, endHz: 900, ms: 28, gain: 0.05 });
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
