// 사이트 위쪽 바 (사이트 이름, 글쓰기, 로그인 상태) + 인앱 브라우저 안내
import { el } from '../reader/dom.js';
import { SITE_NAME } from './config.js';
import { detectInApp, externalOpenUrl } from './inapp.js';

export function siteHeader(me) {
  const nick = me?.profile?.nickname;
  return el('header', { class: 'site-top' },
    el('a', { class: 'site-name', href: './', text: SITE_NAME }),
    el('nav', { class: 'site-nav' },
      el('a', { class: 'btn small', href: 'editor.html', 'aria-label': '글쓰기' }, '✎', el('span', { class: 'nav-label', text: ' 글쓰기' })),
      el('a', { class: 'btn small primary', href: 'account.html' },
        el('span', { class: 'nav-text', text: nick ? `${nick} 님` : me?.user ? '가입 마무리' : '로그인' })),
    ),
  );
}

/**
 * 인앱 브라우저 안내. force=true면 항상(로그인 화면), 아니면 인앱일 때만
 */
export function inAppNotice({ reason = '로그인이나 저장이 안 될 수 있어요.' } = {}) {
  const ua = navigator.userAgent;
  const info = detectInApp(ua);
  if (!info.inApp) return null;
  const here = location.href;
  const external = externalOpenUrl(here, ua);
  const copy = el('button', { class: 'btn small', type: 'button', text: '주소 복사', onclick: async () => {
    try {
      await navigator.clipboard.writeText(here);
      copy.textContent = '복사했어요!';
    } catch {
      copy.textContent = '길게 눌러 복사해 주세요';
    }
  } });
  return el('div', { class: 'warn-banner inapp', role: 'note' },
    el('strong', { text: `${info.name} 안에서 열린 화면이에요.` }), ' ', reason,
    el('br'),
    info.os === 'ios'
      ? '화면 오른쪽 위(또는 아래)의 ⋯ / 공유 버튼 → "Safari로 열기"를 눌러 주세요.'
      : '아래 버튼을 누르거나, ⋯ 메뉴에서 "다른 브라우저로 열기"를 눌러 주세요.',
    el('div', { class: 'row-tools' },
      external ? el('a', { class: 'btn small primary', href: external, text: '외부 브라우저로 열기' }) : null,
      copy,
    ),
  );
}
