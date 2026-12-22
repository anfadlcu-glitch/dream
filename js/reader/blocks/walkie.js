import { walkieSkin } from '../gl/walkie-skin.js?v=fxs2';
import { el } from '../dom.js';
import { WALKIE_CHANNELS, WALKIE_HOLD, walkieChannel, walkieFragment } from '../../engine/walkie.js';

const pad = n => String(n).padStart(2, '0');
const DETENT = 12;
let serial = 0;
const angleFor = channel => (channel - 1) * 24 - 28;

// Use only a local Korean voice, when installed. Captions never depend on audio.
function localSpeech() {
  let current = null;
  const synth = globalThis.speechSynthesis;
  const stop = () => {
    if (current) synth?.cancel();
    current = null;
  };
  return {
    stop,
    speak(text, volume) {
      if (!text || !synth || !globalThis.SpeechSynthesisUtterance) return;
      try {
        const voice = synth.getVoices().find(v => v.localService && /^ko(?:-|$)/i.test(v.lang));
        if (!voice) return;
        stop();
        const utterance = new SpeechSynthesisUtterance(text);
        current = utterance;
        utterance.voice = voice;
        utterance.lang = 'ko-KR';
        utterance.volume = volume;
        utterance.rate = .9;
        utterance.pitch = .83;
        utterance.onend = utterance.onerror = () => { if (current === utterance) current = null; };
        synth.speak(utterance);
      } catch { current = null; }
    },
  };
}

export function drawWalkie(block, ctx) {
  const hintId = `walkie-dial-help-${++serial}`;
  const target = walkieChannel(block.target) ?? 4;
  const message = ctx.text(block.line || '……');
  const fragment = walkieFragment(message);
  const prior = ctx.instant || ctx.chosen !== undefined;
  const digits = el('span', { class: 'walkie-channel', 'aria-hidden': 'true' });
  const dial = el('span', { class: 'walkie-wheel', 'aria-hidden': 'true' });
  const range = el('input', { class: 'walkie-range', type: 'range', min: '1', max: String(WALKIE_CHANNELS), step: '1',
    value: '1', 'aria-label': '무전기 채널', 'aria-describedby': prior ? null : hintId, disabled: prior });
  const step = (label, dir) => el('button', { class: 'walkie-step', type: 'button', text: dir < 0 ? '−' : '+', 'aria-label': label, disabled: prior });
  const prev = step('이전 채널', -1);
  const nextChannel = step('다음 채널', 1);
  const words = el('span', { class: 'walkie-caption-text' });
  const caption = el('p', { class: 'walkie-caption', role: 'status', 'aria-live': 'polite' }, words);
  const dialArea = el('div', { class: 'walkie-dial' }, dial, range);
  const receiver = el('div', { class: 'walkie-body' },
    el('div', { class: 'walkie-antenna', 'aria-hidden': 'true' }),
    el('header', { class: 'walkie-top' }, el('span', { text: 'FIELD TRANSCEIVER' }), el('span', { text: '16 CH' })),
    el('div', { class: 'walkie-face' },
      el('div', { class: 'walkie-screen' }, el('span', { text: 'CH', 'aria-hidden': 'true' }), digits, el('i', { class: 'walkie-lamp', 'aria-label': '수신 표시등', role: 'img' })),
      el('div', { class: 'walkie-grille', 'aria-hidden': 'true' })),
    el('div', { class: 'walkie-controls' }, prev, dialArea, nextChannel),
    prior ? null : el('p', { class: 'walkie-dial-help', id: hintId, text: '다이얼을 좌우로 밀어 돌리기' }));
  const continueButton = el('button', { type: 'button', class: 'btn primary walkie-next', text: '계속 읽기', hidden: true });
  const box = el('section', { class: 'b-walkie', 'aria-label': '휴대용 무전기' }, receiver, caption, continueButton);
  let channel = prior ? target : 1;
  let touched = false;
  let drag = null;
  let skin = null;
  let visualAngle = angleFor(channel);
  let locked = prior;
  let signal = -1;
  let lockTimer = 0, idleTimer = 0, fragmentTimer = 0, voiceTimer = 0;
  let noise = null;
  let audioAllowed = false;
  const showNoise = !prior && !ctx.reduceMotion;
  let noiseBeat = 0;
  const markNoise = () => {
    if (showNoise) box.dataset.interference = (++noiseBeat % 2) ? 'a' : 'b';
  };
  const voice = prior ? null : localSpeech();

  const stop = () => { noise?.stop(); voice?.stop(); audioAllowed = false; };
  function paint() {
    digits.textContent = pad(channel);
    range.value = String(channel);
    range.setAttribute('aria-valuetext', `채널 ${pad(channel)}`);
    visualAngle = angleFor(channel);
    dial.style.setProperty('--walkie-angle', `${visualAngle}deg`);
    skin?.paint();
    box.classList.toggle('walkie-locked', locked);
    box.classList.toggle('walkie-near', !locked && signal > 0);
    const line = locked ? message
      : !touched ? '목소리가 들리는 채널을 찾으세요.'
      : signal === 2 ? '신호가 잡혔다. 잠시 그대로 두세요.'
      : signal === 1 && fragment ? `… ${fragment} …` : '치직…';
    // Do not re-announce the same caption at each detent.
    if (words.textContent !== line) words.textContent = line;
  }

  function lock() {
    if (locked || !box.isConnected || channel !== target) return;
    locked = true;
    delete box.dataset.interference;
    if (showNoise) box.classList.add('walkie-received');
    clearTimeout(fragmentTimer);
    noise?.set(0);
    voice?.stop();
    if (audioAllowed && ctx.sound?.() && !document.hidden) {
      voice?.speak(message, .65);
      voiceTimer = setTimeout(() => noise?.stop(), 420);
    } else noise?.stop();
    const moveFocus = receiver.contains(document.activeElement);
    range.disabled = prev.disabled = nextChannel.disabled = true;
    continueButton.hidden = false;
    paint();
    if (moveFocus) continueButton.focus({ preventScroll: true });
    ctx.scroll?.();
  }

  function armLock() {
    clearTimeout(lockTimer);
    if (channel === target && !drag?.moved) lockTimer = setTimeout(lock, WALKIE_HOLD);
  }

  function tune(v, event) {
    if (locked) return;
    const next = Math.min(WALKIE_CHANNELS, Math.max(1, v));
    const fresh = !touched;
    if (fresh || next !== channel) markNoise();
    channel = next;
    const previousSignal = signal;
    touched = true;
    const distance = Math.abs(channel - target);
    signal = distance === 0 ? 2 : distance <= 2 ? 1 : 0;
    if (event?.isTrusted) audioAllowed = Boolean(ctx.sound?.()) && !document.hidden;
    if (audioAllowed && !noise?.active) noise = ctx.startRadio?.();
    noise?.set(signal === 2 ? .23 : signal === 1 ? .45 : .7);
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => noise?.stop(), 1800);
    if (previousSignal !== signal || fresh) {
      clearTimeout(lockTimer);
      clearTimeout(fragmentTimer);
      voice?.stop();
      if (signal === 2) armLock();
      if (signal === 1 && fragment && audioAllowed) {
        fragmentTimer = setTimeout(() => {
          if (!locked && signal === 1 && !document.hidden && ctx.sound?.()) voice?.speak(fragment, .43);
        }, 140);
      }
    }
    paint();
  }

  if (!prior) {
    prev.addEventListener('click', e => tune(channel - 1, e));
    nextChannel.addEventListener('click', e => tune(channel + 1, e));
    range.addEventListener('input', e => tune(Number(range.value), e));
    // Pointer controls are relative, like a thumbwheel. Preserve the native
    // range's focus, arrow keys and accessibility as equivalent controls.
    dialArea.addEventListener('pointerdown', e => {
      if (locked || drag || e.button !== 0 || !e.isPrimary) return;
      e.preventDefault(); // A tap must not jump to a channel based on its absolute position.
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: channel, moved: false };
      if (e.pointerType === 'mouse') range.focus({ preventScroll: true });
      try { dialArea.setPointerCapture(e.pointerId); } catch { /* already ended */ }
    });
    dialArea.addEventListener('pointermove', e => {
      if (locked || drag?.id !== e.pointerId) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved) {
        if (Math.abs(dx) < 5 || Math.abs(dx) <= Math.abs(e.clientY - drag.y)) return;
        drag.moved = true;
        clearTimeout(lockTimer);
        dialArea.classList.add('walkie-dragging');
      }
      const position = Math.min(WALKIE_CHANNELS, Math.max(1, drag.from + dx / DETENT));
      const proposed = Math.min(WALKIE_CHANNELS, Math.max(1, drag.from + Math.trunc(dx / DETENT)));
      if (proposed !== channel) tune(proposed, e);
      visualAngle = angleFor(position);
      dial.style.setProperty('--walkie-angle', `${visualAngle}deg`);
      skin?.paint();
    });
    const release = e => {
      if (drag?.id !== e.pointerId) return;
      const moved = drag.moved;
      drag = null;
      dialArea.classList.remove('walkie-dragging');
      if (!moved || locked) return;
      if (e.type === 'pointerup') tune(channel, e);
      else paint();
      armLock();
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) dialArea.addEventListener(type, release);
    dialArea.addEventListener('click', e => e.stopPropagation());
    continueButton.addEventListener('click', e => {
      e.stopPropagation();
      if (continueButton.hidden) return;
      continueButton.remove();
      stop();
      ctx.onChoose(0);
    });
    const suspend = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', suspend);
    ctx.onDispose?.(() => {
      for (const timer of [lockTimer, idleTimer, fragmentTimer, voiceTimer]) clearTimeout(timer);
      document.removeEventListener('visibilitychange', suspend);
      stop();
    });
  }
  paint();
  ctx.append(box);
  skin = walkieSkin(receiver, box, () => ({ channel, locked, angle: visualAngle }));
  ctx.onDispose?.(() => skin.dispose());
  return 1;
}
