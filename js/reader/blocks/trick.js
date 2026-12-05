/**
 * 독자를 속이는 연출 (화면 안에서만. 기기·브라우저 알림처럼 꾸미지 않아요)
 *
 * [화면변조] rewrite { from, to }
 *   이미 읽은 문장 중 from이 들어간 곳을 찾아 → 화면을 그쪽으로 옮기고 → 지지직 → to로 바뀌어 남음
 *   (찾지 못하면 그 자리에 from을 보여 주고 바꿈)
 * [이름바뀜] rename { from, to, ms }
 *   화면에 보이는 from(인물 이름표·대사 속 이름)이 ms 동안 to로 바뀌었다가 돌아옴
 */
import { el, setMarkedText } from '../dom.js';

/** 읽은 글(log) 안의 글자 조각 중 마지막으로 want가 들어간 것 */
function findText(root, want) {
  if (!root || !want) return null;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let found = null;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.nodeValue?.includes(want)) found = n;
  return /** @type {Text | null} */ (found);
}

export async function drawRewrite(block, ctx) {
  const from = ctx.text(block.from ?? '');
  const to = ctx.text(block.to ?? '');
  if (!from || !to) return;
  const log = ctx.stage?.querySelector('.log:not(.onecut-past)');
  const node = findText(log, from);
  const archived = !node && ctx.oneCut?.()
    ? findText(ctx.stage?.querySelector('.onecut-past'), from) : null;
  const quiet = ctx.instant || ctx.reduceMotion;
  let span;
  if (node) {
    // 글자 조각을 [앞][바뀔 부분][뒤]로 나눔
    const at = node.nodeValue.lastIndexOf(from);
    const target = node.splitText(at);
    target.splitText(from.length);
    span = el('span', { class: 'tx-rewritten' });
    target.replaceWith(span);
    span.textContent = from;
  } else {
    span = el('span', { class: 'tx-rewritten' });
    span.textContent = from;
    ctx.append(el('p', { class: 'b-narration' }, span));
  }
  const replace = () => {
    setMarkedText(span, to);
    if (archived) {
      const at = archived.nodeValue?.lastIndexOf(from) ?? -1;
      if (at >= 0) archived.replaceData(at, from.length, to);
    }
  };
  if (quiet) {
    replace();
    return;
  }
  span.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  await ctx.wait(700);
  span.classList.add('rewriting');
  ctx.vibrate?.([20, 40, 20]);
  await ctx.wait(450);
  replace();
  await ctx.wait(500);
  span.classList.remove('rewriting');
  await ctx.wait(700);
  ctx.scroll();
}

export async function drawRename(block, ctx) {
  const from = ctx.text(block.from ?? '');
  const to = ctx.text(block.to ?? '');
  if (ctx.instant || !from || !to) return; // 잠깐 바뀌는 연출이라 불러오기에서는 없음
  const log = ctx.stage?.querySelector('.log:not(.onecut-past)');
  if (!log) return;
  const changed = [];
  const walker = document.createTreeWalker(log, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeValue?.includes(from)) changed.push([n, n.nodeValue]);
  }
  if (!changed.length) return;
  if (!ctx.reduceMotion) ctx.stage.classList.add('renaming');
  for (const [n, text] of changed) n.nodeValue = text.split(from).join(to);
  await ctx.wait(Math.min(6000, block.ms ?? 2500));
  for (const [n, text] of changed) if (n.isConnected) n.nodeValue = text;
  ctx.stage.classList.remove('renaming');
}
