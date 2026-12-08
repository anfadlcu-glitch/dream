import { ensureReaderFont } from './font-options.js';
/**
 * 화면 요소를 만드는 작은 도우미
 *
 * 보안: 작품 글은 항상 textContent로 넣습니다. (innerHTML 금지)
 * → 작품 JSON에 <script> 같은 걸 써도 그냥 글자로 보일 뿐 실행되지 않아요.
 *
 * 사용 예: el('button', { class: 'btn', text: '시작', onclick: start })
 */
import { sliceTextSpans, textSpanChunks } from '../engine/text-spans.js?v=authorstyle1';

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
export function avatar(character, photo = null) {
  const node = el('span', { class: 'avatar', 'aria-hidden': 'true', vars: { '--c': character.color }, text: Array.from(character.name)[0] ?? '?' });
  if (photo?.data) {
    const img = el('img', { class: 'avatar-photo', src: photo.data, alt: '', onerror: () => img.remove() });
    node.append(img);
  }
  return node;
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
  if (format.face && typeof document !== 'undefined') ensureReaderFont(format.face);
  const out = [];
  for (const key of ['bold', 'italic', 'underline', 'strike']) if (format[key]) out.push(`fmt-${key}`);
  for (const key of ['size', 'align', 'tone', 'anim', 'highlight', 'face', 'layout', 'delivery']) if (format[key]) out.push(`fmt-${key}-${format[key]}`);
  return out.join(' ');
}

/**
 * 글 넣기. 글자 움직임이 '타자기'면 한 글자씩 (탭하면 빨리감기로 한 번에)
 * 연출 끄기·불러오기 중에는 바로 전부 보여 줌
 */
export async function writeText(node, text, format, ctx, parts = null) {
  const withSound = format?.anim === 'typewriterSound';
  if ((!withSound && format?.anim !== 'typewriter') || ctx.instant || ctx.reduceMotion) {
    if (parts) setStyledText(node, parts);
    else setMarkedText(node, text);
    return;
  }
  const marked = text;
  text = text.replace(/[\uE000\uE001]/g, '');
  const chars = Array.from(text);
  node.classList.add('typing');
  for (let i = 1; i <= chars.length; i++) {
    if (ctx.skipping?.()) break;
    if (parts) setStyledText(node, parts, i);
    else node.textContent = chars.slice(0, i).join('');
    const ch = chars[i - 1];
    if (withSound && ch.trim()) ctx.typingTick?.();
    if (i % 2 === 0) ctx.scroll();
    await ctx.wait(ch === '\n' ? 220 : 38);
  }
  node.classList.remove('typing');
  if (parts) setStyledText(node, parts);
  else setMarkedText(node, marked);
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

/** Map raw ranges to resolved text without splitting name/variable placeholders. */
export function styledTextParts(block, ctx, start = 0, end = block.text.length, mark = true) {
  const spans = sliceTextSpans(block.textSpans,start,end);
  const resolve = mark ? ctx.markedText ?? ctx.text : ctx.text;
  return textSpanChunks(block.text.slice(start,end),spans).map((part) => ({ ...part, text: resolve(part.text) }));
}

export function splitStyledLines(parts) {
  const lines = [[]];
  for (const part of parts) {
    part.text.split('\n').forEach((text,i) => {
      if (i) lines.push([]);
      if (text) lines.at(-1).push({...part,text});
    });
  }
  return lines;
}

// Adjacent styled fragments of one monologue share a single background.
export function monologueAppender(target, inherited = null) {
  let active, wrapper;
  return (style) => {
    if (style !== active) { active = style; wrapper = null; }
    if (!style || style === inherited) return target;
    if (!wrapper) {
      wrapper = el('span', { class: `fmt-delivery-${style}` });
      target.append(wrapper);
    }
    return wrapper;
  };
}

export function setStyledText(node, parts, limit = Infinity) {
  const result = document.createDocumentFragment();
  const addTo = monologueAppender(result, node.closest('.fmt-delivery-thought') ? 'thought'
    : node.closest('.fmt-delivery-aside') ? 'aside' : null);
  let remaining = limit;
  for (const {format,text} of parts) {
    if (remaining <= 0) break;
    let written = text;
    if (remaining !== Infinity) {
      const plain = Array.from(text.replace(/[\uE000\uE001]/g,''));
      if (plain.length > remaining) written = plain.slice(0,remaining).join('');
      remaining -= plain.length;
    }
    const { delivery, ...rest } = format ?? {};
    if (!written) continue;
    const cls = formatClass(rest);
    const span = el('span', { class: cls ? `fmt-inline ${cls}` : undefined });
    setMarkedText(span,written);
    addTo(delivery).append(...(cls ? [span] : span.childNodes));
  }
  node.replaceChildren(result);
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
