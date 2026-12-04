/**
 * 정답 입력: 독자가 답을 써서 맞히면 넘어가요
 * { type: 'input', prompt, placeholder?, answers: ['정답', '다른 정답'], hint?, correct: { effects, goto }, wrong?: { effects, goto } }
 *   wrong이 없으면: 맞힐 때까지 다시 입력 (3번 틀리면 힌트를 보여 줌)
 *   wrong이 있으면: 한 번 틀리면 그쪽으로
 * 엔진에서는 선택지처럼: 0번 = 맞힘, 1번 = 틀림
 */
import { el } from '../dom.js';
import { isCorrectAnswer } from '../../engine/player.js';

export function drawInput(block, ctx) {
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
