/**
 * 추리 조합 [추리조합: 비밀번호]: 이야기가 잠깐 멈추고, 추리 보드에서 증거를 실로 이어야 넘어가요
 * { type: 'deduce', name?, need: ['해원의 사진', '사물함 메모'], conclusion?, failText?, hint?, maxTries?, correct, wrong? }
 * 엔진: 0번 = 추리 성공, 1번 = 포기·기회를 다 씀 (막히지 않게)
 * 틀린 횟수는 잠금장치처럼 game.tries에 (새로고침해도 이어짐)
 */
import { el } from '../dom.js';
import { judgeDeduction } from '../../engine/player.js?v=meteor1';
import { openBoard } from '../board.js?v=meteor1';
import { evidenceList, earnedEvidenceNames } from '../../engine/story.js?v=meteor1';

const PARTIAL = '방향은 맞아. 하지만 아직 이어야 할 증거가 더 있다.';
const WRONG = '연결이 맞지 않는다. 다시 생각해 보자.';

export function drawDeduce(block, ctx) {
  const need = Array.isArray(block.need) ? block.need : [];
  const title = ctx.text(block.name || '단서 잇기');
  const status = el('p', { class: 'dd-status', role: 'status' });
  const card = el('section', { class: 'b-deduce', 'aria-label': `추리: ${title}` },
    el('span', { class: 'dd-icon', 'aria-hidden': 'true', text: '🧩' }),
    el('div', { class: 'dd-body' },
      el('small', { class: 'dd-label', text: '추리' }),
      el('strong', { class: 'dd-title', text: title }),
      el('p', { class: 'dd-ask', text: `모은 증거 ${need.length}개를 실로 이어 보세요.` }),
      status,
    ),
  );

  // 불러오기로 다시 그릴 때: 결과만
  if (ctx.chosen !== undefined) {
    card.classList.add(ctx.chosen === 0 ? 'solved' : 'failed');
    status.textContent = ctx.chosen === 0 ? `💡 ${ctx.text(block.conclusion || '추리에 성공했다')}` : '끝내 이어지지 않았다.';
    ctx.append(card);
    return 2;
  }

  const max = block.maxTries ?? null;
  const used = () => ctx.tries?.() ?? 0;
  const catalog = evidenceList(ctx.story);
  const ownedAll = () => {
    const owned = earnedEvidenceNames(ctx.items?.(), catalog);
    return need.every((n) => owned.has(n));
  };
  let done = false;
  const finish = (index) => {
    if (done) return;
    done = true;
    open.remove();
    card.classList.add(index === 0 ? 'solved' : 'failed');
    status.textContent = index === 0 ? `💡 ${ctx.text(block.conclusion || '추리에 성공했다')}` : '끝내 이어지지 않았다.';
    ctx.onChoose(index);
  };

  const open = el('button', { class: 'btn primary dd-open', type: 'button', text: '🔎 추리 보드 열기' });
  open.addEventListener('click', () => openBoard({
    story: ctx.story,
    items: ctx.items?.() ?? [],
    text: ctx.text,
    connect: {
      title,
      need: need.length,
      triesLeft: () => (max ? Math.max(0, max - used()) : null),
      canGiveUp: () => used() > 0 || !ownedAll(),
      onTry: (names) => {
        const result = judgeDeduction(block, names);
        if (result === 'correct') return { result, message: `💡 ${ctx.text(block.conclusion || '증거가 하나로 이어졌다!')}` };
        const count = ctx.addTry?.() ?? used() + 1;
        const over = Boolean(max && count >= max);
        const base = result === 'partial' ? PARTIAL : ctx.text(block.failText || WRONG);
        const left = max ? (over ? ' · 더는 생각이 나지 않는다…' : ` · 남은 기회 ${max - count}번`) : '';
        ctx.vibrate?.([40, 30, 40]);
        return { result, message: base + left, hint: block.hint && count >= 2 ? ctx.text(block.hint) : undefined, over };
      },
      onDone: (r) => finish(r === 'correct' ? 0 : 1),
    },
  }));
  card.querySelector('.dd-body')?.append(open);
  if (!ownedAll()) status.textContent = '아직 찾지 못한 증거가 있는 것 같다…';
  ctx.append(card);
  if (!ctx.quiet?.()) card.scrollIntoView?.({ block: 'center', behavior: ctx.reduceMotion ? 'auto' : 'smooth' });
  return 2;
}
