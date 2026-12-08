import { el } from '../reader/dom.js';
import { feedbackLink } from './site-feedback.js?v=1';

const ICONS = {
  door: 'M3 22V2h15v20M6 22V5l9 3v15l-9-2m6-6h.1',
  pen: 'm4 17-1 4 4-1L21 6l-3-3L4 17Zm12-12 3 3',
  arrow: 'M3 12h16m-6-6 6 6-6 6',
  home: 'm3 10 9-8 9 8v11h-6v-7H9v7H3Z',
  compass: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM16 8l-3 5-5 3 3-5Z',
  books: 'M3 3h5v18H3zM9 3h5v18H9zM16 4l4-1 3 17-4 1Z',
  menu: 'M3 5h18M3 12h18M3 19h18',
};

function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    'aria-hidden': 'true', focusable: 'false' }).forEach(([k, v]) => svg.setAttribute(k, v));
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}

export function portalNav(current, href, onNavigate, category = false) {
  const items = [['home', '홈', 'home'], ['explore', '탐색', 'compass'], ['library', '내 서재', 'books'], ['all', '전체', 'menu']];
  if (category) {
    items.splice(2, 2, ['write', '창작', 'books'], ['library', '내 서재', 'menu']);
  }
  return el('nav', { class: 'portal-nav', 'aria-label': '하단 메뉴' }, items.map(([id, label, shape]) =>
    el('a', { href: id === 'write' ? 'write.html?entry=1' : href(id), 'aria-current': current === id ? 'page' : null, onclick: id === 'write' ? null : (event) => onNavigate(event, id) },
      icon(shape), el('span', { text: label }))));
}

export function homePortal(recent, href, onNavigate, cover) {
  const items = [
    ['original', '01', '1차 창작', '새로운 세계로', '공포 · 추리 · 로맨스'],
    ['fanfic', '02', '2차 창작', '좋아하는 세계로', '드림 · BL · GL'],
  ];
  return el('div', { class: 'home-portal' },
    el('header', { class: 'portal-intro' },
      el('p', { class: 'portal-kicker', text: '선택하며 읽는 인터랙티브 소설' }),
      el('h1', { class: 'portal-heading' }, '어떤 이야기를 ', el('br'), '열어볼까?'),
      el('p', { class: 'portal-subtitle', text: '처음 만나는 세계도, 이미 좋아하던 세계도.' }),
      feedbackLink()),
    el('nav', { class: 'portal-doors', 'aria-label': '창작 서재' },
      items.map(([id, no, title, desc, tags]) => el('a', {
        class: `portal-door portal-door-${id}`, href: href(id), onclick: (event) => onNavigate(event, id),
      },
      el('span', { class: 'portal-index', 'aria-hidden': 'true', text: no }),
      el('span', { class: 'portal-door-top' }, el('strong', { text: title }), icon('door')),
      el('span', { class: 'portal-door-desc', text: desc }),
      el('span', { class: 'portal-door-bottom' }, el('span', { text: tags }), icon('arrow'))))),
    el('a', { class: 'portal-write', href: 'write.html?entry=1' },
      el('span', { class: 'portal-pen' }, icon('pen')),
      el('span', { class: 'portal-write-copy' }, el('strong', { text: '작가 되기' }),
        el('span', { text: '첫 문장부터. 연출은 나중에 넣어도 돼요.' }),
        el('b', { text: '글쓰기 시작' })), icon('arrow')),
    recent ? el('section', { class: 'portal-resume', 'aria-labelledby': 'portal-resume-title' },
      el('h2', { id: 'portal-resume-title', text: '이어 읽기' }),
      el('a', { class: 'portal-resume-card', href: recent.href },
        cover ? el('img', { class: 'portal-resume-cover', src: cover, alt: '', onerror: (e) => e.currentTarget.remove() }) : null,
        el('span', { class: 'portal-resume-copy' }, el('strong', { text: recent.title }),
          el('span', { text: '읽던 자리부터' })),
        el('span', { class: 'portal-resume-action', text: '이어 보기 ↗' }))) : null,
    el('p', { class: 'portal-note', text: '읽던 이야기는 내 서재에서 이어 읽을 수 있어요.' }));
}
