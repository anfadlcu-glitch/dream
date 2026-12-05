/**
 * 화면 요소를 만드는 작은 도우미
 *
 * 보안: 작품 글은 항상 textContent로 넣습니다. (innerHTML 금지)
 * → 작품 JSON에 <script> 같은 걸 써도 그냥 글자로 보일 뿐 실행되지 않아요.
 *
 * 사용 예: el('button', { class: 'btn', text: '시작', onclick: start })
 */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else if (key === 'vars') for (const [k, v] of Object.entries(value)) node.style.setProperty(k, v);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

/** 캐릭터 이름 첫 글자로 만드는 동그란 아바타 */
export function avatar(character) {
  return el('span', { class: 'avatar', 'aria-hidden': 'true', vars: { '--c': character.color }, text: Array.from(character.name)[0] ?? '?' });
}

/**
 * 두 번 눌러야 실행되는 버튼 (덮어쓰기·처음부터 등 되돌릴 수 없는 일에 사용)
 * 인앱 브라우저에서는 confirm() 창이 막히는 경우가 있어서 이렇게 만들어요.
 */
export function confirmButton({ label, confirmLabel, className = 'btn', onConfirm }) {
  let armed = false;
  let timer = null;
  const button = el('button', { class: className, type: 'button', text: label });
  button.addEventListener('click', () => {
    if (!armed) {
      armed = true;
      button.textContent = confirmLabel;
      button.classList.add('armed');
      timer = setTimeout(() => {
        armed = false;
        button.textContent = label;
        button.classList.remove('armed');
      }, 3000);
      return;
    }
    clearTimeout(timer);
    onConfirm();
  });
  return button;
}

/**
 * 글 꾸미기 → CSS 클래스 이름 (story.js의 cleanFormat을 거친 값만 들어옴)
 * { bold: true, size: 'large', tone: 'red' } → 'fmt-bold fmt-size-large fmt-tone-red'
 */
export function formatClass(format) {
  if (!format) return '';
  const out = [];
  if (format.bold) out.push('fmt-bold');
  if (format.italic) out.push('fmt-italic');
  for (const key of ['size', 'align', 'tone', 'anim']) if (format[key]) out.push(`fmt-${key}-${format[key]}`);
  return out.join(' ');
}

/**
 * 글 넣기. 글자 움직임이 '타자기'면 한 글자씩 (탭하면 빨리감기로 한 번에)
 * 연출 끄기·불러오기 중에는 바로 전부 보여 줌
 */
export async function writeText(node, text, format, ctx) {
  if (format?.anim !== 'typewriter' || ctx.instant || ctx.reduceMotion) {
    setMarkedText(node, text);
    return;
  }
  const marked = text;
  text = text.replace(/[\uE000\uE001]/g, '');
  const chars = Array.from(text);
  node.classList.add('typing');
  for (let i = 1; i <= chars.length; i++) {
    node.textContent = chars.slice(0, i).join('');
    if (i % 2 === 0) ctx.scroll();
    await ctx.wait(chars[i - 1] === '\n' ? 220 : 38);
  }
  node.classList.remove('typing');
  setMarkedText(node, marked);
}

/**
 * 글 넣기 + 드림주 이름 자리(표식 \uE000…\uE001)는 <span class="name-fill">로 (라벤더 밑줄)
 * textContent·텍스트 노드만 쓰므로 작가 글이 HTML로 해석되지 않아요
 */
export function setMarkedText(node, text) {
  const parts = String(text).split(/(\uE000[^\uE001]*\uE001)/);
  if (parts.length === 1) {
    node.textContent = text;
    return;
  }
  node.replaceChildren(...parts.filter(Boolean).map((part) => (part.startsWith('\uE000')
    ? el('span', { class: 'name-fill', text: part.slice(1, -1) })
    : document.createTextNode(part.replace(/[\uE000\uE001]/g, '')))));
}

/**
 * 말하듯이 한 글자씩 (메신저·전화 '타이핑 효과')
 * - 글자마다 onChar(글자)를 불러요 → 효과음
 * - 탭(빨리감기)·연출 끄기·불러오기 중이면 바로 전부, 소리 없이
 * - 다 쓰면 드림주 이름 밑줄까지 넣어 마무리
 */
export async function typeText(node, text, ctx, { onChar = null, speed = 45 } = {}) {
  const plain = Array.from(String(text).replace(/[]/g, ''));
  if (!ctx.instant && !ctx.reduceMotion) {
    node.classList.add('typing-on');
    node.textContent = '';
    for (let i = 0; i < plain.length; i++) {
      if (ctx.skipping?.()) break;
      node.textContent += plain[i];
      onChar?.(plain[i]);
      if (i % 4 === 0) ctx.scroll();
      await ctx.wait(/[.,!?…~\n]/.test(plain[i]) ? speed * 4 : speed);
    }
    node.classList.remove('typing-on');
  }
  setMarkedText(node, text);
}
