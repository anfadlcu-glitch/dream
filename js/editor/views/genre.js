// 새 작품 만들 때 장르 고르기: 고른 장르에 맞는 블록이 '블록 추가' 메뉴에 먼저 떠요
import { el } from '../../reader/dom.js';
import { GENRE_INFO, BLOCK_LABELS } from '../model.js?v=meteor1';

export function genrePicker({ onPick, onBack }) {
  return el('div', { class: 'screen ed-genre' },
    el('p', { class: 'eyebrow', text: '새 작품' }),
    el('h1', { class: 'screen-title', text: '어떤 장르를 쓸까요?' }),
    el('p', { class: 'screen-sub', text: '고른 장르에 어울리는 블록이 「블록 추가」 메뉴 맨 앞에 떠요. 나중에 「작품 정보」 탭에서 언제든 바꿀 수 있고, 다른 장르 블록도 「블록 모두 보기」에서 쓸 수 있어요.' }),
    el('div', { class: 'genre-grid' }, Object.entries(GENRE_INFO).map(([id, info]) => el('button', {
      class: `genre-card g-${id}`, type: 'button', onclick: () => onPick(id),
    },
    el('span', { class: 'genre-icon', 'aria-hidden': 'true', text: info.icon }),
    el('strong', { text: info.label }),
    el('small', { text: info.desc }),
    info.blocks.length ? el('span', { class: 'genre-blocks', 'aria-hidden': 'true', text: info.blocks.slice(0, 6).map((t) => BLOCK_LABELS[t]?.icon).join(' ') }) : null,
    ))),
    el('button', { class: 'btn ghost', type: 'button', text: '← 돌아가기', onclick: onBack }),
  );
}
