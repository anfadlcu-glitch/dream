// @ts-check
/**
 * 목록 썸네일 → 작품 상세 표지로 "커지는" 화면 전환
 *
 * 브라우저 기본 기능 View Transitions(페이지 사이 전환)를 써요.
 *   - 두 페이지에서 같은 이름(view-transition-name: work-cover)을 가진 요소를 브라우저가 이어서 움직여 줌
 *   - 지원 안 하는 브라우저(구형 사파리·일부 인앱)는 그냥 바로 넘어가요 (기능은 똑같음)
 *   - CSS 쪽 켜기: platform.css의 @view-transition
 *
 * 상세 화면은 서버에서 작품을 받아오기 전에 그려져야 전환이 이어지므로,
 * 목록에서 누른 작품의 제목·표지 정보를 sessionStorage에 잠깐 넘겨 둬요 (막혀 있으면 그냥 생략).
 */

export const COVER_NAME = 'work-cover';
const KEY = 'work-card';

/** 전환 이름은 한 페이지에 하나만 있어야 해서, 다른 요소에 붙은 것은 떼고 붙임 */
export function markCover(node) {
  if (!node) return;
  document.querySelectorAll('[data-vt-cover]').forEach((n) => {
    if (n instanceof HTMLElement) {
      n.style.removeProperty('view-transition-name');
      n.removeAttribute('data-vt-cover');
    }
  });
  node.style.setProperty('view-transition-name', COVER_NAME);
  node.setAttribute('data-vt-cover', '');
}

/**
 * 목록에서 누른 작품의 짧은 정보 (상세 화면이 먼저 그릴 것)
 * @param {{ id: string, title: string, category?: string, cover_path?: string | null, cover_source?: string | null }} w
 */
export function rememberCard(w) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({
      id: w.id, title: String(w.title ?? '').slice(0, 100), category: w.category ?? null,
      cover_path: w.cover_path ?? null, cover_source: w.cover_source ?? null,
    }));
  } catch { /* 인앱 브라우저 등에서 막히면 생략 */ }
}

/** @param {string} id */
export function readCard(id) {
  try {
    const card = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
    return card && card.id === id && typeof card.title === 'string' ? card : null;
  } catch {
    return null;
  }
}

/** 작품 상세 주소 */
export const workHref = (id) => `work.html?id=${encodeURIComponent(id)}`;
