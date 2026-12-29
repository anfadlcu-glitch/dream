// 한 화면 모드: 글을 한 글자씩. 줄 자리는 처음부터 잡아 두고 글자만 보여서, 나오는 동안 낱말이 다음 줄로 튀지 않아요.
/** 이 글자까지 보인 뒤 쉬는 박자 (한 글자 = 1). 말줄임(.. …)은 길게 뜸을 들여요 */
export function beatAfter(text, i) {
  const c = text[i];
  const next = text[i + 1];
  if (c === '.' || c === '…') {
    if (next === '.' || next === '…') return 3;
    return c === '…' || text[i - 1] === '.' ? 14 : next === undefined || /\s/.test(next) ? 8 : 1;
  }
  if ((c === '?' || c === '!') && next !== '?' && next !== '!') return 8;
  if (c === ',') return 4;
  return 1;
}
export const paceMs = (pace) => Math.round(110 - pace * 9); // 1 느리게(101ms) … 10 빠르게(20ms)

/** node 안의 글을 가렸다가 차례로 보여 줌. 돌려준 함수를 부르면 바로 끝까지 */
export function typeOut(node, pace, onDone) {
  const texts = [];
  const walk = (parent) => { for (const child of [...parent.childNodes]) { if (child.nodeType === 3) texts.push(child); else walk(child); } };
  walk(node);
  const parts = texts.filter((t) => t.data).map((t) => {
    const rest = document.createElement('span');
    rest.className = 'stage-unread';
    const chars = Array.from(t.data);
    t.after(rest);
    rest.textContent = t.data;
    t.data = '';
    return { t, rest, chars, at: 0 };
  });
  const all = parts.flatMap((p) => p.chars);
  const ms = paceMs(pace);
  let shown = 0;
  let timer = 0;
  let done = false;
  function finish() {
    if (done) return;
    done = true;
    clearTimeout(timer);
    for (const p of parts) { p.t.data = p.chars.join(''); p.rest.remove(); }
    node.normalize();
    onDone?.();
  }
  function next() {
    const p = parts.find((x) => x.at < x.chars.length);
    if (!p || !node.isConnected) return finish();
    p.at += 1;
    p.t.data = p.chars.slice(0, p.at).join('');
    p.rest.textContent = p.chars.slice(p.at).join('');
    shown += 1;
    if (shown === all.length) return finish();
    timer = window.setTimeout(next, ms * beatAfter(all, shown - 1));
  }
  next();
  return finish;
}
