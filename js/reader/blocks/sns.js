/**
 * SNS 게시글 카드 (특정 서비스 흉내가 아닌 '일반 SNS' 모양)
 * { type: 'sns', from: 'haru'|'me', name?, handle?, time?, text, likes?, reposts?, replies?: [{ from, name?, text }] }
 */
import { el, avatar } from '../dom.js';

function count(n) {
  const v = Number(n);
  if (!Number.isFinite(v) || v <= 0) return '0';
  if (v >= 10000) return `${Math.round(v / 1000) / 10}만`;
  return v.toLocaleString('ko-KR');
}

function who(ctx, from, name) {
  const c = ctx.character(from || 'me');
  return { ...c, name: name ? ctx.text(name) : c.name };
}

export function drawSns(block, ctx) {
  const author = who(ctx, block.from, block.name);
  const replies = Array.isArray(block.replies) ? block.replies.filter((r) => r && r.text) : [];
  ctx.append(
    el('article', { class: `b-sns${ctx.instant ? '' : ' enter'}`, 'aria-label': 'SNS 게시글', vars: { '--c': author.color } },
      el('header', { class: 'sns-head' },
        avatar(author),
        el('div', { class: 'sns-who' },
          el('strong', { text: author.name }),
          el('span', { class: 'sns-handle', text: [block.handle ? ctx.text(block.handle) : '', block.time ? ctx.text(block.time) : ''].filter(Boolean).join(' · ') }),
        ),
      ),
      el('p', { class: 'sns-text', text: ctx.text(block.text) }),
      el('footer', { class: 'sns-stats', 'aria-label': '반응' },
        el('span', { text: `💬 ${replies.length}` }),
        el('span', { text: `🔁 ${count(block.reposts)}` }),
        el('span', { class: 'sns-like', text: `♥ ${count(block.likes)}` }),
      ),
      replies.length
        ? el('ul', { class: 'sns-replies', 'aria-label': '댓글' }, replies.map((r) => {
          const rw = who(ctx, r.from, r.name);
          return el('li', { vars: { '--c': rw.color } }, avatar(rw), el('p', {}, el('strong', { text: rw.name }), ' ', ctx.text(r.text)));
        }))
        : null,
    ),
  );
}
