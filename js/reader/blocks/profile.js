/**
 * 프로필 카드: 캐릭터 소개, 용의자 파일, 드림 상대 프로필 등
 * { type: 'profile', character?: 'haru', name?: '윤하루', tag?: '용의자 1', rows: [{ label: '나이', value: '17' }], text?: '메모' }
 */
import { el, avatar } from '../dom.js';

export function drawProfile(block, ctx) {
  const who = block.character ? ctx.character(block.character) : { name: '???', color: 'var(--color-character-fallback)' };
  const name = block.name ? ctx.text(block.name) : who.name;
  const rows = (Array.isArray(block.rows) ? block.rows : []).filter((r) => String(r?.label ?? '').trim() || String(r?.value ?? '').trim());
  ctx.append(el('section', { class: `b-profile${ctx.instant ? '' : ' enter'}`, 'aria-label': `${name} 프로필`, vars: { '--c': who.color } },
    el('header', { class: 'pf-head' },
      avatar({ ...who, name }),
      el('div', {},
        block.tag ? el('span', { class: 'pf-tag', text: ctx.text(block.tag) }) : null,
        el('strong', { class: 'pf-name', text: name }),
      ),
    ),
    rows.length ? el('dl', { class: 'pf-rows' }, rows.flatMap((r) => [
      el('dt', { text: ctx.text(r.label ?? '') }),
      el('dd', { text: ctx.text(r.value ?? '') }),
    ])) : null,
    block.text ? el('p', { class: 'pf-memo', text: ctx.text(block.text) }) : null,
  ));
}
