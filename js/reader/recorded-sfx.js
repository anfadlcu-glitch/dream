// File-specific recording credits: ../../assets/audio/recordings/CREDITS.md.
export const RECORDINGS = Object.freeze({
  "clear-voice": "clear-voice.mp3",
  "click": "click.mp3",
  "court-match-end": "court-match-end.mp3",
  "court-shoe-squeak": "court-shoe-squeak.mp3",
  "court-timeout": "court-timeout.mp3",
  "court-whistle": "court-whistle.mp3",
  "creak": "earshot-creak.mp3",
  "crowd-loop": "crowd-cheer.mp3",
  "crowd-cheer": { "file": "crowd-cheer.mp3", "gain": 2 },
  "electrical-fade": "electrical-fade.mp3",
  "envelope-tear": "envelope-tear.mp3",
  "glass-scratch": "glass-scratch.mp3",
  "gunshot": "gunshot.mp3",
  "hall-impact": "hall-impact.mp3",
  "heartbeat": { file: "earshot-heartbeat.mp3", gain: 1.12 },
  "heavy-step": "heavy-step.mp3",
  "heels": "heels.mp3",
  "highfive-clap": "highfive-clap.mp3",
  "key-jingle": "key-jingle.mp3",
  "knock": "knock-1.mp3",
  "knock-2": "knock-2.mp3",
  "knock-3": "knock-3.mp3",
  "latch": "latch.mp3",
  "muffled-voice": "muffled-voice.mp3",
  "night-insects": {
    "file": "night-insects.mp3",
    "gain": 0.53
  },
  "paper-unfurl": "paper-unfurl.mp3",
  "pencil-scratch": "pencil-scratch.mp3",
  "pencil-light": "pencil-light.mp3",
  "pencil-slow": "pencil-slow.mp3",
  "pencil-firm": "pencil-firm.mp3",
  "rain": "rain.mp3",
  "thunder": "thunder.mp3",
  "rain-loop": "rain-loop.mp3",
  "receding-step": "receding-step.mp3",
  "receive-snap": "receive-snap.mp3",
  "shutter": "shutter.mp3",
  "slam": "slam.mp3",
  "sniffle": "sniffle.mp3",
  "tear-drop": "tear-drop.mp3",
  "static": {
    "file": "static.mp3",
    "gain": 0.67
  },
  "tape-peel": "tape-peel.mp3",
  "thud": "thud.mp3",
  "typing-key": {
    "file": "typing-key.mp3",
    "gain": 0.83
  },
  "vibration": "vibration.mp3",
  "volleyball-bounce": "volleyball-bounce.mp3",
  "water-drop": "water-drop.mp3",
  "wet-step": "wet-step.mp3"
});

const bytes = new Map();
const audioClips = new WeakMap();

export function hasRecording(id, audio = null) {
  return Object.hasOwn(RECORDINGS, id) && (!audio || typeof audio.decodeAudioData === 'function');
}

function entryFor(id) {
  const entry = RECORDINGS[id];
  return typeof entry === 'string' ? { file: entry } : entry;
}

export function prefetchRecording(id) {
  if (!hasRecording(id)) return null;
  const { file } = entryFor(id);
  if (!bytes.has(file)) {
    const url = new URL(`../../assets/audio/recordings/${file}`, import.meta.url);
    const request = fetch(url, { credentials: 'same-origin' }).then((res) => {
      if (!res.ok) throw new Error('효과음 파일을 불러오지 못했어요.');
      return res.arrayBuffer();
    }).catch((error) => { bytes.delete(file); throw error; });
    bytes.set(file, request);
  }
  return bytes.get(file);
}

export function loadRecording(audio, id) {
  if (!hasRecording(id, audio)) return null;
  let clips = audioClips.get(audio);
  if (!clips) { clips = new Map(); audioClips.set(audio, clips); }
  const { file } = entryFor(id);
  if (!clips.has(file)) {
    const item = { clip: null, ready: null };
    // decodeAudioData takes ownership of its argument; retain the shared copy for other contexts.
    item.ready = prefetchRecording(id).then((data) => audio.decodeAudioData(data.slice(0))).then((clip) => {
      item.clip = clip;
      return clip;
    }).catch((error) => { clips.delete(file); throw error; });
    clips.set(file, item);
  }
  const { clip, ready } = clips.get(file);
  return clip || ready;
}

export function recordingGain(id) {
  return entryFor(id)?.gain ?? 1;
}

export function playSample(audio, buffer, bus, when, length = buffer.duration, variation = null) {
  const src = audio.createBufferSource();
  src.buffer = buffer;
  if (variation) {
    src.playbackRate.value = variation.rate;
    if (src.detune) src.detune.value = variation.cents;
  }
  src.connect(bus);
  src.start(when, 0, Math.min(buffer.duration, length));
  return src;
}

/** Loop controls also work while a recording is still loading. */
export function sampledLoop(audio, id, { allowed, max, initial = 0, fade = 0.04, resume }) {
  let source, bus, ended = false, level = initial;
  const disconnect = () => {
    try { source?.disconnect(); } catch { /* already gone */ }
    try { bus?.disconnect(); } catch { /* already gone */ }
    source = bus = null;
  };
  const stop = ({ immediate = true } = {}) => {
    if (ended) return;
    ended = true;
    if (!source || !bus) return;
    try {
      const t = audio.currentTime;
      if (!immediate && allowed() && audio.state === 'running') {
        bus.gain.cancelScheduledValues(t);
        bus.gain.setTargetAtTime(0, t, 0.014);
        source.stop(t + 0.075);
        return;
      }
      source.stop(t);
    } catch { /* already gone */ }
    disconnect();
  };
  const set = (value) => {
    level = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
    if (ended) return;
    if (!allowed()) { stop(); return; }
    if (bus && audio.state === 'running') {
      const t = audio.currentTime;
      bus.gain.cancelScheduledValues(t);
      bus.gain.setTargetAtTime(max * level, t, fade);
    }
  };
  Promise.all([Promise.resolve(loadRecording(audio, id)), Promise.resolve(resume)]).then(([buffer]) => {
    if (ended || !buffer || !allowed() || audio.state !== 'running') return;
    source = audio.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.onended = disconnect;
    bus = audio.createGain();
    bus.gain.value = 0;
    source.connect(bus);
    bus.connect(audio.destination);
    source.start();
    set(level);
  }).catch(disconnect);
  return { set, setLevel: set, stop };
}
