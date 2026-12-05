// 다음 장면으로 넘어갈 때 한 번만 되비추는 문장. 본문 기록은 그대로 남아요.
import { el } from '../dom.js';

export function drawEcho(block, ctx) {
  const text = ctx.text(block.text);
  const line = el('p', { class: 'b-narration b-echo', text });
  ctx.append(line);
  if (!ctx.instant) ctx.armEcho?.(text, line);
}
