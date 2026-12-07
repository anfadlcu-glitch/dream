/** Three physical controls for the reusable vault-puzzle block. */
import { el } from '../dom.js';

const button = (text, action, attrs = {}) =>
  el('button', { type: 'button', class: 'btn vh-button', text, onclick: action, ...attrs });

export const sameBooks = (target, selected) =>
  target.length === selected.size && target.every((index) => selected.has(index));

export function panResult(left, right, fake, lighter) {
  const weight = (n) => n === fake ? (lighter ? 1 : 3) : 2;
  return Math.sign(weight(left) - weight(right));
}

export const rhythmDuration = (pulse) => pulse === 'S' ? 190 : 570;
export const classifyPulse = (milliseconds) => milliseconds < 380 ? 'S' : 'L';
export const matchesRhythm = (sequence, attempt) =>
  sequence.length === attempt.length && sequence.every((pulse, index) => pulse === attempt[index]);

function bookshelf(block, { body, ctx, finish, say }) {
  const { books, target } = block.data;
  const selected = new Set();
  const shelf = el('div', { class: 'vh-books', role: 'group', 'aria-label': '책장' });
  const bookNodes = books.map((name, index) => button(ctx.text(name), () => {
    if (shelf.classList.contains('vh-solved')) return;
    if (selected.has(index)) selected.delete(index);
    else selected.add(index);
    bookNodes[index].setAttribute('aria-pressed', String(selected.has(index)));
    say(selected.size ? `밀어 넣은 책 ${selected.size}권. 이대로 확인할 수 있어요.` : '아직 밀어 넣은 책이 없어요.');
    check.disabled = selected.size === 0;
    reset.disabled = selected.size === 0;
  }, { class: 'btn vh-book', 'aria-pressed': 'false' }));
  const check = button('이대로 맞추기', () => {
    if (sameBooks(target, selected)) {
      shelf.classList.add('vh-solved');
      finish();
    } else say('책장이 움직이지 않아요. 밀어 넣은 책 중 빠졌거나 잘못 고른 책이 있어요.');
  }, { disabled: true });
  const reset = button('책 원위치', () => {
    selected.clear();
    bookNodes.forEach((node) => node.setAttribute('aria-pressed', 'false'));
    check.disabled = reset.disabled = true;
    say('모든 책을 원위치로 돌렸어요.');
    bookNodes[0]?.focus();
  }, { disabled: true });
  shelf.append(...bookNodes);
  body.append(shelf, el('div', { class: 'vh-actions' }, check, reset));
}

function balance(block, { body, finish, say }) {
  const { fake, lighter } = block.data;
  const beam = el('div', { class: 'vh-beam', 'aria-hidden': 'true' });
  const face = el('div', { class: 'vh-scale', 'aria-hidden': 'true' }, beam);
  const history = el('ol', { class: 'vh-weigh-history', 'aria-label': '저울 비교 기록' });
  let used = 0;
  const side = (name) => {
    const select = el('select', { class: 'vh-pan', 'aria-label': name },
      el('option', { value: '', text: '추 고르기' }),
      [0, 1, 2].map((n) => el('option', { value: n, text: `${n + 1}번 추` })));
    return { select, label: el('label', { class: 'vh-pan-label' }, name, select) };
  };
  const left = side('왼쪽 저울판');
  const right = side('오른쪽 저울판');
  const weigh = button('무게 비교', () => {
    if (used >= 2) return;
    const l = left.select.value, r = right.select.value;
    if (l === '' || r === '' || l === r) return say('양쪽에 서로 다른 추를 하나씩 올려 주세요.');
    const result = panResult(+l, +r, fake, lighter);
    used += 1;
    face.dataset.tilt = result < 0 ? 'right' : result > 0 ? 'left' : 'even';
    const explanation = result === 0 ? '두 추가 같아요.' : `${(result > 0 ? +l : +r) + 1}번 추가 더 무거워요.`;
    history.append(el('li', { text: `${+l + 1}번 대 ${+r + 1}번: ${explanation}` }));
    say(`${explanation} 남은 비교 ${2 - used}회.`);
    reset.disabled = false;
    if (used === 2) weigh.disabled = left.select.disabled = right.select.disabled = true;
    suspects.forEach((node) => { node.disabled = false; });
  });
  const suspects = [0, 1, 2].map((n) => button(`${n + 1}번 추`, () => {
    if (!used) return;
    if (n === fake) return finish();
    say('진짜 추가 맞아요. 비교 기록으로 다시 판단하거나 저울을 초기화해 보세요.');
  }, { disabled: true }));
  const reset = button('저울 초기화', () => {
    used = 0;
    face.dataset.tilt = 'even';
    left.select.value = right.select.value = '';
    weigh.disabled = left.select.disabled = right.select.disabled = false;
    history.replaceChildren();
    suspects.forEach((node) => { node.disabled = true; });
    reset.disabled = true;
    say('저울이 비었어요. 다시 두 번까지 비교할 수 있어요.');
    left.select.focus();
  }, { disabled: true });
  body.append(face, el('p', { class: 'vh-guide', text: lighter ? '가짜는 진짜보다 가벼워요.' : '가짜는 진짜보다 무거워요.' }),
    el('div', { class: 'vh-pans' }, left.label, right.label),
    el('div', { class: 'vh-actions' }, weigh, reset), history,
    el('div', { class: 'vh-guess', role: 'group', 'aria-label': '가짜 추 고르기' },
      el('span', { text: '어느 추가 가짜일까요?' }), ...suspects));
}

function rhythm(block, { body, ctx, finish, say }) {
  const { sequence } = block.data;
  const attempt = [];
  const mark = (duration) => duration === 'S' ? '짧게' : '길게';
  const lamp = el('div', { class: 'vh-lamp', 'aria-hidden': 'true' }, el('span', { text: '신호' }));
  const transcript = el('p', { class: 'vh-transcript', text: '신호를 재생하면 여기에도 순서가 표시돼요.' });
  const entry = el('p', { class: 'vh-entry', text: '입력 없음' });
  let radio = null, timer = 0, active = false, pressed = null, pointer = null, locked = false;
  function light(kind) {
    lamp.dataset.power = kind || '';
    if (kind) {
      if (!radio?.active) radio = ctx.startRadio?.();
      radio?.set(0.32);
    } else radio?.set(0);
  }
  function cancelHold() {
    pressed = null;
    pointer = null;
    if (!active) {
      light('');
      radio?.stop();
      radio = null;
    }
  }
  function clearPlayback() {
    clearTimeout(timer);
    timer = 0;
    active = false;
    light('');
    cancelHold();
    radio?.stop();
    radio = null;
  }
  function setControls() {
    hold.disabled = short.disabled = long.disabled = active || attempt.length >= sequence.length || locked;
    play.disabled = active || locked;
    check.disabled = active || attempt.length !== sequence.length || locked;
    reset.disabled = active || attempt.length === 0 || locked;
  }
  function playback(index) {
    if (!active || !body.isConnected) { clearPlayback(); return; }
    if (index === sequence.length) {
      clearPlayback();
      transcript.textContent = `받은 신호: ${sequence.map(mark).join(' · ')}`;
      setControls();
      say('수신이 끝났어요. 신호를 같은 순서로 보내세요.');
      return;
    }
    const pulse = sequence[index];
    light(pulse);
    timer = setTimeout(() => {
      light('');
      timer = setTimeout(() => playback(index + 1), 240);
    }, rhythmDuration(pulse));
  }
  const play = button('신호 재생', () => {
    if (active || locked) return;
    cancelHold();
    active = true;
    transcript.textContent = '신호를 수신하는 중…';
    setControls();
    say('표시등이 켜지는 길이를 확인하세요.');
    playback(0);
  });
  function put(duration) {
    if (active || locked || attempt.length >= sequence.length) return;
    attempt.push(duration);
    entry.textContent = `내 신호: ${attempt.map(mark).join(' · ')} (${attempt.length}/${sequence.length})`;
    setControls();
  }
  function beginHold() {
    if (active || locked || attempt.length >= sequence.length || pressed !== null) return;
    pressed = performance.now();
    light('holding');
  }
  function endHold() {
    if (pressed === null) return;
    const elapsed = performance.now() - pressed;
    cancelHold();
    put(classifyPulse(elapsed));
  }
  const hold = button('눌렀다 떼어 전송', null, { class: 'btn vh-button vh-key' });
  hold.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || pointer !== null || pressed !== null) return;
    pointer = event.pointerId;
    hold.setPointerCapture?.(event.pointerId);
    beginHold();
  });
  hold.addEventListener('pointerup', (event) => { if (event.pointerId === pointer) endHold(); });
  hold.addEventListener('pointercancel', cancelHold);
  hold.addEventListener('lostpointercapture', cancelHold);
  const holdKey = (event) => event.key === ' ' || event.key === 'Enter';
  hold.addEventListener('keydown', (event) => {
    if (!holdKey(event)) return;
    event.preventDefault();
    if (!event.repeat && pointer === null) beginHold();
  });
  hold.addEventListener('keyup', (event) => {
    if (!holdKey(event)) return;
    event.preventDefault();
    if (pointer === null) endHold();
  });
  hold.addEventListener('blur', cancelHold);
  const short = button('짧은 신호', () => put('S'));
  const long = button('긴 신호', () => put('L'));
  const check = button('답신 확인', () => {
    if (matchesRhythm(sequence, attempt)) {
      locked = true;
      clearPlayback();
      setControls();
      finish();
    } else say('수신 신호와 다릅니다. 입력을 지우고 다시 보내세요.');
  }, { disabled: true });
  const reset = button('입력 지우기', () => {
    attempt.length = 0;
    entry.textContent = '입력 없음';
    setControls();
    say('입력을 지웠어요.');
    hold.focus();
  }, { disabled: true });
  body.append(lamp, transcript, play,
    el('div', { class: 'vh-actions', role: 'group', 'aria-label': '답신 입력' }, hold, short, long),
    entry, el('div', { class: 'vh-actions' }, check, reset));
  ctx.onDispose?.(clearPlayback);
}

export const hands = { bookshelf, balance, rhythm };
