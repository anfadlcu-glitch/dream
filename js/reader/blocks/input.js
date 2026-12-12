/**
 * 정답 입력: 독자가 답을 써서 맞히면 넘어가요
 * { type: 'input', prompt, placeholder?, answers: ['정답', '다른 정답'], hint?, correct: { effects, goto }, wrong?: { effects, goto } }
 *   wrong이 없으면: 맞힐 때까지 다시 입력 (3번 틀리면 힌트를 보여 줌)
 *   wrong이 있으면: 한 번 틀리면 그쪽으로
 * 엔진에서는 선택지처럼: 0번 = 맞힘, 1번 = 틀림
 */
import { el } from '../dom.js';
import { isCorrectAnswer, timerIndex } from '../../engine/player.js?v=meteor1';
import { mountTimer } from '../timer.js?v=meteor1';
import { paper3dOk, frameOf, clipOf, play3d } from '../gl/paper3d.js?v=p3i';
import { dialLock } from '../gl/props3d.js?v=p3i';

export function drawInput(block, ctx) {
  if (block.style === 'lock') return drawLock(block, ctx);
  const box = el('section', { class: 'b-input', 'aria-label': '답 입력' });
  if (block.prompt) box.append(el('p', { class: 'i-prompt', text: ctx.text(block.prompt) }));

  if (ctx.chosen !== undefined) {
    box.append(el('p', { class: `i-result ${ctx.chosen === 0 ? 'ok' : 'no'}`, text: ctx.chosen === 0 ? '✓ 정답' : '✗ 틀렸어요' }));
    ctx.append(box);
    return 1;
  }

  const input = el('input', { type: 'text', class: 'i-field', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: 50, enterkeyhint: 'done', placeholder: block.placeholder ? ctx.text(block.placeholder) : '답을 입력하세요', 'aria-label': '답' });
  const message = el('p', { class: 'i-message', role: 'status' });
  const submit = el('button', { class: 'btn primary', type: 'submit', text: '확인' });
  const form = el('form', { class: 'i-form' }, input, submit);
  let fails = 0;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!input.value.trim()) return;
    const done = (index, text, cls) => {
      input.blur();
      // 잠긴 입력칸은 눌러도 반응이 없어서 '탭하면 계속'을 막으므로, 답한 글로 바꿔 둠
      form.replaceWith(el('p', { class: 'i-answer', text: `「${input.value.trim()}」` }));
      message.textContent = text;
      message.className = `i-message ${cls}`;
      ctx.onChoose(index);
    };
    if (isCorrectAnswer(block, input.value)) return done(0, '✓ 정답이에요!', 'ok');
    if (block.wrong) return done(1, '✗ 틀렸어요…', 'no');
    fails += 1;
    message.textContent = fails >= 3 && block.hint ? `힌트: ${ctx.text(block.hint)}` : '다시 생각해 보세요.';
    message.className = 'i-message no';
    input.select();
    box.classList.remove('wrong');
    void box.offsetWidth;
    box.classList.add('wrong');
  });

  // 키패드 모양: 휴대폰 잠금 화면처럼 숫자 단추로 입력
  if (block.style === 'keypad') {
    input.setAttribute('inputmode', 'none');
    input.setAttribute('readonly', '');
    input.classList.add('i-keypad-field');
    input.placeholder = block.placeholder ? ctx.text(block.placeholder) : '● ● ● ●';
    const press = (key) => {
      if (input.disabled || !input.isConnected) return;
      if (key === '⌫') input.value = input.value.slice(0, -1);
      else if (key === '✓') form.requestSubmit();
      else if (input.value.length < 12) input.value += key;
    };
    const pad = el('div', { class: 'i-keypad', role: 'group', 'aria-label': '숫자 키패드' },
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'].map((k) => el('button', {
        class: `key${k === '✓' ? ' ok' : ''}`, type: 'button', 'aria-label': k === '⌫' ? '지우기' : k === '✓' ? '확인' : k, text: k, onclick: () => press(k),
      })));
    submit.hidden = true;
    box.classList.add('keypad');
    box.append(form, pad, message);
  } else {
    box.append(form, message);
  }
  ctx.append(box);
  return 1;
}

/**
 * 잠금장치: 자물쇠 모양. 숫자 정답이면 숫자 단추, 아니면 글자 입력
 * { style: 'lock', name, prompt, digits, answerHashes, hints[], maxTries?, mask?, keypad?, correct: { item? } }
 * - 정답 글자는 화면·작품 데이터 어디에도 없어요 (해시로만 비교)
 * - 틀린 횟수는 ctx.addTry()로 저장 → 새로고침해도 이어져요
 * - 힌트는 단추를 누를 때마다 한 줄씩
 */
function drawLock(block, ctx) {
  const name = ctx.text(block.name || '잠금장치');
  const box = el('section', { class: 'b-input b-lock', 'aria-label': `잠금장치: ${name}` });
  const shackle = el('div', { class: 'lk-icon', 'aria-hidden': 'true' }, el('span', { class: 'lk-shackle' }), el('span', { class: 'lk-body' }));
  box.append(shackle, el('p', { class: 'lk-name', text: name }));
  if (block.prompt) box.append(el('p', { class: 'i-prompt lk-prompt', text: ctx.text(block.prompt) }));

  if (ctx.chosen !== undefined) {
    box.classList.add(ctx.chosen === 0 ? 'unlocked' : 'jammed');
    const late = block.timer && ctx.chosen === timerIndex(block);
    box.append(el('p', { class: `i-result ${ctx.chosen === 0 ? 'ok' : 'no'}`, text: ctx.chosen === 0 ? '열렸다' : late ? '시간 안에 열지 못했다' : '끝내 열리지 않았다' }));
    ctx.append(box);
    return 1;
  }

  const digits = block.digits || 0;
  const keypad = block.keypad === true;
  const max = block.maxTries || 0;
  let value = '';
  let busy = false;
  // 3D 다이얼: 바퀴마다 돌린 만큼 (9에서 올리면 10 → 원통은 계속 같은 방향으로 돌아요), 자물쇠 상태
  /** @type {number[]} */
  const spun = [];
  /** @type {{ lock: 'locked'|'open'|'jam', at: number } | null} */
  let gl3 = null;
  const slots = el('div', { class: 'lk-slots', 'aria-hidden': 'true' });
  const input = el('input', {
    type: block.mask ? 'password' : 'text', class: 'i-field lk-field', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
    maxlength: digits || 30, enterkeyhint: 'done', 'aria-label': `${name} 비밀번호${digits ? ` (${digits}자리)` : ''}`,
    inputmode: keypad ? 'none' : 'text', placeholder: digits ? '' : '비밀번호',
  });
  if (keypad) input.setAttribute('readonly', '');
  const message = el('p', { class: 'i-message', role: 'status' });
  const triesLine = el('p', { class: 'lk-tries' });
  const hints = Array.isArray(block.hints) ? block.hints : [];
  let shown = 0;
  const hintList = el('ol', { class: 'lk-hints' });
  const hintBtn = hints.length ? el('button', { class: 'btn small ghost lk-hint-btn', type: 'button', onclick: () => {
    if (shown >= hints.length) return;
    hintList.append(el('li', { text: ctx.text(hints[shown]) }));
    shown += 1;
    paintHint();
  } }) : null;
  const paintHint = () => {
    if (!hintBtn) return;
    hintBtn.textContent = shown >= hints.length ? '힌트를 다 봤어요' : `힌트 보기 (${shown + 1}/${hints.length})`;
    hintBtn.disabled = shown >= hints.length;
  };
  paintHint();

  const paintSlots = () => {
    const chars = Array.from(value);
    const count = digits || Math.max(4, chars.length);
    slots.replaceChildren(...Array.from({ length: count }, (_, i) => el('span', {
      class: `lk-slot${i < chars.length ? ' filled' : ''}${i === chars.length ? ' now' : ''}`,
      text: i < chars.length ? (block.mask ? '●' : chars[i]) : '',
    })));
  };
  const paintTries = () => {
    const used = ctx.tries?.() ?? 0;
    triesLine.textContent = max ? `남은 기회 ${Math.max(0, max - used)}번` : used ? `${used}번 틀렸어요` : '';
  };
  const setValue = (v) => {
    value = Array.from(v).slice(0, digits || 30).join('');
    input.value = value;
    paintSlots();
  };

  const finish = (index) => {
    busy = true;
    input.blur();
    for (const b of box.querySelectorAll('button')) b.disabled = true;
    if (gl3) { gl3.lock = index === 0 ? 'open' : 'jam'; gl3.at = performance.now(); }
    if (index === 0) {
      box.classList.add('unlocked');
      message.textContent = block.correct?.item ? `철컥, 열렸다! 「${ctx.text(block.correct.item)}」을(를) 얻었다.` : '철컥, 열렸다!';
      message.className = 'i-message ok';
    } else if (block.timer && index === timerIndex(block)) {
      box.classList.add('jammed');
      message.textContent = '시간이 다 됐다. 더는 누를 수 없다.';
      message.className = 'i-message no';
    } else {
      box.classList.add('jammed');
      message.textContent = '더는 시도할 수 없다. 잠금장치가 굳게 닫혔다.';
      message.className = 'i-message no';
    }
    setTimeout(() => ctx.onChoose(index), ctx.reduceMotion || ctx.skipping?.() ? 150 : 900);
  };
  const submit = () => {
    if (busy || !value.trim()) return;
    if (digits && keypad && Array.from(value).length < digits) {
      message.textContent = `${digits}자리를 모두 눌러 주세요.`;
      message.className = 'i-message';
      return;
    }
    if (isCorrectAnswer(block, value)) return finish(0);
    const used = ctx.addTry?.() ?? 0;
    box.classList.remove('wrong');
    void box.offsetWidth; // 다시 흔들리게
    box.classList.add('wrong');
    if (gl3) { gl3.lock = 'jam'; gl3.at = performance.now(); }
    ctx.vibrate?.([40, 40, 40]);
    if (max && used >= max) return finish(1);
    message.textContent = '틀렸다. 잠금장치는 꿈쩍도 하지 않는다.';
    message.className = 'i-message no';
    if (!block.dial) setValue('');
    paintTries();
    // 힌트 단추가 없는 자물쇠는 예전처럼 세 번 틀리면 힌트 한 줄
    if (!hintBtn && used >= 3 && block.hint) message.textContent = `힌트: ${ctx.text(block.hint)}`;
  };

  input.addEventListener('input', () => setValue(input.value));
  const form = el('form', { class: 'i-form lk-form' }, input);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    submit();
  });
  box.append(slots, form);
  if (block.dial && digits) {
    // 다이얼: 숫자 바퀴를 위·아래로 돌려 맞추고 [열기]. 틀려도 바퀴는 그 자리에 (진짜 자물쇠처럼)
    form.classList.add('lk-hidden-field');
    slots.hidden = true;
    const wheels = Array.from({ length: digits }, () => 0);
    spun.push(...wheels);
    const sync = () => setValue(wheels.join(''));
    const dial = el('div', { class: 'lk-dial', role: 'group', 'aria-label': `${name} 다이얼 ${digits}자리` });
    wheels.forEach((_, i) => {
      const num = el('span', { class: 'lk-num', text: '0' });
      const prev = el('span', { class: 'lk-ghost up', 'aria-hidden': 'true', text: '9' });
      const next = el('span', { class: 'lk-ghost down', 'aria-hidden': 'true', text: '1' });
      const face = el('div', {
        class: 'lk-wheel', tabindex: '0', role: 'spinbutton', 'aria-valuemin': '0', 'aria-valuemax': '9', 'aria-valuenow': '0',
        'aria-label': `${i + 1}번째 바퀴`,
      }, prev, num, next);
      const turn = (d) => {
        if (busy) return;
        wheels[i] = (wheels[i] + d + 10) % 10;
        num.textContent = String(wheels[i]);
        prev.textContent = String((wheels[i] + 9) % 10);
        next.textContent = String((wheels[i] + 1) % 10);
        face.setAttribute('aria-valuenow', String(wheels[i]));
        spun[i] += d;
        face.classList.remove('roll-up', 'roll-down');
        void face.offsetWidth;
        if (!ctx.reduceMotion) face.classList.add(d > 0 ? 'roll-up' : 'roll-down');
        ctx.sound?.()?.tick?.();
        sync();
      };
      // 손가락으로 위·아래로 밀기 (22px마다 한 칸)
      let startY = null;
      face.addEventListener('pointerdown', (e) => {
        startY = e.clientY;
        face.setPointerCapture?.(e.pointerId);
      });
      face.addEventListener('pointermove', (e) => {
        if (startY === null) return;
        const dy = e.clientY - startY;
        if (Math.abs(dy) >= 22) {
          turn(dy < 0 ? 1 : -1);
          startY = e.clientY;
        }
      });
      const lift = () => { startY = null; };
      face.addEventListener('pointerup', lift);
      face.addEventListener('pointercancel', lift);
      face.addEventListener('keydown', (e) => {
        const d = { ArrowUp: 1, ArrowDown: -1 }[e.key];
        if (/^\d$/.test(e.key)) turn((Number(e.key) - wheels[i] + 10) % 10);
        else if (d) turn(d);
        else if (e.key === 'Enter') submit();
        else return;
        e.preventDefault();
      });
      dial.append(el('div', { class: 'lk-col' },
        el('button', { class: 'lk-turn', type: 'button', 'aria-label': `${i + 1}번째 바퀴 올리기`, text: '▲', onclick: () => turn(1) }),
        face,
        el('button', { class: 'lk-turn', type: 'button', 'aria-label': `${i + 1}번째 바퀴 내리기`, text: '▼', onclick: () => turn(-1) })));
    });
    sync();
    box.append(dial, el('button', { class: 'btn primary lk-open', type: 'button', text: '열기', onclick: () => submit() }));
  } else if (keypad) {
    form.classList.add('lk-hidden-field');
    const press = (key) => {
      if (busy) return;
      if (key === '⌫') setValue(Array.from(value).slice(0, -1).join(''));
      else if (key === '✓') submit();
      else setValue(value + key);
    };
    box.append(el('div', { class: 'i-keypad lk-keypad', role: 'group', 'aria-label': '숫자 단추' },
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'].map((k) => el('button', {
        class: `key${k === '✓' ? ' ok' : ''}`, type: 'button', 'aria-label': k === '⌫' ? '지우기' : k === '✓' ? '열기' : k, text: k, onclick: () => press(k),
      }))));
    // PC: 키보드 숫자·지우기·엔터도 돼요 (이 자물쇠가 화면에 있는 동안만)
    const onKey = (e) => {
      if (!box.isConnected || busy) return document.removeEventListener('keydown', onKey);
      if (document.querySelector('.sheet-backdrop') || e.target?.closest?.('input, textarea')) return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('⌫');
      else if (e.key === 'Enter') press('✓');
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    document.addEventListener('keydown', onKey, true);
  } else {
    form.append(el('button', { class: 'btn primary', type: 'submit', text: '열기' }));
  }
  box.append(message, triesLine);
  if (hintBtn) box.append(hintBtn, hintList);
  paintSlots();
  paintTries();
  if (block.timer) {
    // 제한 시간 안에 풀기: 시간이 다 되면 '시간 초과' (직접 시작이면 [▶ 시작] 전에는 누를 수 없음)
    const timer = mountTimer(block, ctx, {
      place: (node) => slots.before(node),
      enable: (on) => {
        busy = !on;
        for (const b of box.querySelectorAll('.lk-keypad button, .lk-form button, .lk-dial button, .lk-open')) /** @type {HTMLButtonElement} */ (b).disabled = !on;
        input.disabled = !on;
      },
      onTimeout: () => {
        if (!box.isConnected || box.classList.contains('unlocked')) return;
        finish(timerIndex(block));
      },
    });
    const done = new MutationObserver(() => {
      if (box.classList.contains('unlocked') || box.classList.contains('jammed')) {
        timer.stop();
        done.disconnect();
      }
    });
    done.observe(box, { attributes: true, attributeFilter: ['class'] });
  }
  ctx.append(box);
  if (block.dial && digits && paper3dOk(ctx)) {
    // 3D: 숫자가 새겨진 원통이 돌고, 맞으면 자물쇠 고리가 튀어 열려요. 바퀴 단추·손가락·키보드는 원래 DOM 그대로
    const wheelEls = /** @type {HTMLElement[]} */ ([...box.querySelectorAll('.lk-wheel')]);
    const state = { lock: /** @type {'locked'|'open'|'jam'} */ ('locked'), at: performance.now() - 5000 };
    box.classList.add('p3');
    gl3 = state;
    const handle = play3d(dialLock({ wheels: wheelEls, icon: box.querySelector('.lk-icon'), values: spun, state, font: getComputedStyle(wheelEls[0]).fontFamily }),
      frameOf(box, { l: 10, r: 10, t: 30, b: 10 }, clipOf(ctx)), () => { box.classList.remove('p3'); gl3 = null; });
    if (!handle) { box.classList.remove('p3'); gl3 = null; }
  }
  return 1;
}
