// 추리 보드 뒤 배경: 어두운 펠트 보드에 오래 붙여 둔 메모·신문 조각·사진·영수증·마스킹테이프
// 카드 뒤에 흐릿하게 깔리는 장식이라 누를 수 없고, 화면 읽기에서도 숨겨요 (aria-hidden)
// 같은 작품은 늘 같은 배치가 되도록 증거 이름으로 씨앗을 만들어요
import { el } from './dom.js';

const KINDS = ['note', 'memo', 'news', 'photo', 'receipt', 'memo', 'note', 'news', 'photo', 'card'];
const TAPES = ['t1', 't2', 't3'];

function seeded(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pct = (v) => `${v.toFixed(1)}%`;

/** @param {string} seedText @param {number} rows 카드 줄 수 */
export function boardDecor(seedText, rows) {
  const rnd = seeded(seedText || 'board');
  const layer = el('div', { class: 'bd-decor', 'aria-hidden': 'true' });
  const put = (node, x, y, w, h, r) => {
    node.style.setProperty('--x', pct(x));
    node.style.setProperty('--y', pct(y));
    node.style.setProperty('--w', `${w.toFixed(0)}px`);
    node.style.setProperty('--h', `${h.toFixed(0)}px`);
    node.style.setProperty('--r', `${r.toFixed(1)}deg`);
    layer.append(node);
    return node;
  };

  // 맨 위 타임라인 띠 (손글씨)
  const timeline = el('div', { class: 'bd-scrap bd-s-timeline' }, el('span', { text: 'Time Line' }));
  put(timeline, 3 + rnd() * 6, 0.5, 150 + rnd() * 40, 46, -2 + rnd() * 3);

  // 칸을 나눠 살짝씩 흩뿌려요: 카드 사이·가장자리로 조금씩 삐져나와 보여요
  const lines = Math.max(3, rows * 2 + 1);
  let k = Math.floor(rnd() * KINDS.length);
  for (let row = 0; row < lines; row++) {
    for (let col = 0; col < 3; col++) {
      if (row === 0 && col === 0) continue;
      if (rnd() < 0.18) continue;
      const kind = KINDS[k++ % KINDS.length];
      const big = kind === 'news' || kind === 'photo';
      const w = (big ? 64 : 52) + rnd() * 36;
      const h = kind === 'receipt' ? w * 1.6 : kind === 'card' ? w * 0.62 : w * (0.8 + rnd() * 0.5);
      const x = col * 33 - 6 + rnd() * 26;
      const y = (row / lines) * 100 - 3 + rnd() * (90 / lines);
      const scrap = put(el('div', { class: `bd-scrap bd-s-${kind}` }), x, y, w, h, -9 + rnd() * 18);
      // 테이프 한두 조각
      const tape = el('i', { class: `bd-tape ${TAPES[Math.floor(rnd() * TAPES.length)]}` });
      tape.style.setProperty('--r', `${(-30 + rnd() * 60).toFixed(0)}deg`);
      tape.style.setProperty('--x', pct(10 + rnd() * 60));
      scrap.append(tape);
    }
  }
  // 떨어진 테이프 조각들
  for (let i = 0; i < rows * 3 + 4; i++) {
    put(el('i', { class: `bd-tape loose ${TAPES[i % TAPES.length]}` }), rnd() * 96, rnd() * 98, 16 + rnd() * 10, 9, -40 + rnd() * 80);
  }
  return layer;
}
