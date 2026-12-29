/**
 * 엔딩 화면 아래에 붙는 것들
 *   - 엔딩 카드 이미지 (장면 공유를 쓰지 않는 작품): 엔딩 이름 · 내 이름 · 달성률 · 마지막 선택 → SNS 공유
 *   - 서버 작품만:
 *       여운 키워드 고르기 (정해진 목록, 3개까지, 로그인)
 *       작가 링크 (작가가 발행 때 넣은 https 주소 최대 2개)
 *       응원 쪽지 (작가만 읽음, 작가에게 익명, 로그인)
 *       댓글 보러 가기 (작가가 댓글을 껐으면 안내만)
 * 작가 글(링크 이름 등)은 textContent로만 넣어요.
 */
import { el } from '../reader/dom.js';
import { drawEndingCard, showCardSheet } from '../reader/card-image.js';
import { AFTERGLOW_KEYWORDS } from './catalog.js';
import { LINK_URL } from './validate.js';
import { SITE_NAME } from './config.js';
import { workHref } from './transition.js';
import { rulesShareControl } from './rules-share.js';
import * as api from './api.js?v=st1';

export const CHEER_MAX = 300;
export const AFTERGLOW_MAX = 3;

/**
 * @param o.story     작품 데이터
 * @param o.work      서버 작품 (파일 작품이면 null)
 * @param o.me        () => 로그인 정보 { user, profile } (늦게 도착할 수 있어 함수로)
 * @param o.names     독자가 정한 이름 { 이름: '서윤' }
 * @param o.endingId / ending / order / title / rate(Promise) / lastChoice
 */
export function endingExtras(o) {
  if (o.afterword) return (o.work ? serverExtras(o) : []).filter(Boolean);
  return [o.shareableRules ? rulesShareControl(o.shareableRules) : cardButton(o), ...(o.work ? serverExtras(o) : [])].filter(Boolean);
}

function cardButton({ story, names, order, title, rate, lastChoice }) {
  const button = el('button', { class: 'btn', type: 'button', text: '엔딩 카드 저장·공유하기' });
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      const card = await drawEndingCard({
        endingTitle: title,
        endingNo: order > 0 ? String(order).padStart(2, '0') : '',
        name: Object.keys(story.reader?.fields ?? {}).length ? names?.['이름'] ?? '' : '',
        rate: await rate,
        lastChoice,
        title: story.meta.title,
        author: story.meta.author,
        site: SITE_NAME,
      });
      await showCardSheet(card, { title: '엔딩 카드', fileName: `${story.meta.title.slice(0, 30)}-엔딩.png` });
    } catch (e) {
      button.after(el('p', { class: 'form-error', text: e.message || '이미지를 만들지 못했어요.' }));
    } finally {
      button.disabled = false;
    }
  });
  return el('div', { class: 'e-extra e-share' }, button);
}

function loginLink(work, what) {
  // 읽던 화면 대신 작품 상세로 돌아오게 (같은 폴더의 work.html)
  const next = encodeURIComponent(workHref(work.id));
  return el('p', { class: 'hint' }, `${what}는 로그인하면 남길 수 있어요. `,
    el('a', { href: `account.html?next=${next}`, text: '로그인 →' }),
    ' (엔딩 도감 기록은 이 브라우저에 남아요)');
}

function serverExtras(o) {
  const { work } = o;
  return [
    authorLinks(work),
    afterglow(o),
    cheer(o),
    work.comments_off
      ? el('p', { class: 'hint e-extra', text: '이 작품은 댓글이 꺼져 있어요. 응원 쪽지는 작가만 읽어요.' })
      : el('a', { class: 'btn ghost e-extra', href: `${workHref(work.id)}#comments`, text: '댓글 보러 가기' }),
  ];
}

/** 작가 링크: 서버에서 이미 검사하지만, 화면에서도 https 주소만 한 번 더 확인 */
export function safeLinks(links) {
  return (Array.isArray(links) ? links : [])
    .filter((l) => typeof l?.label === 'string' && typeof l?.url === 'string' && LINK_URL.test(l.url))
    .slice(0, 2);
}

function authorLinks(work) {
  const links = safeLinks(work.links);
  if (!links.length) return null;
  return el('section', { class: 'e-extra' },
    el('h3', { class: 'e-extra-title', text: '작가의 다른 곳' }),
    el('div', { class: 'chip-wrap' }, links.map((l) => el('a', {
      class: 'line-btn', href: l.url, target: '_blank', rel: 'noopener noreferrer nofollow ugc', text: l.label,
    }))),
  );
}

function afterglow({ work, me }) {
  const note = el('p', { class: 'hint', 'aria-live': 'polite' });
  const chips = AFTERGLOW_KEYWORDS.map((k) => el('button', { class: 'line-chip', type: 'button', 'aria-pressed': 'false', text: `#${k}` }));
  const box = el('section', { class: 'e-extra' },
    el('h3', { class: 'e-extra-title', text: `여운 키워드 (${AFTERGLOW_MAX}개까지)` }),
    el('div', { class: 'chip-wrap', role: 'group', 'aria-label': '여운 키워드' }, chips),
    note,
  );
  const mine = new Set();
  const draw = () => chips.forEach((c, i) => c.setAttribute('aria-pressed', String(mine.has(AFTERGLOW_KEYWORDS[i]))));
  Promise.resolve(me()).then(async (m) => {
    if (!m?.profile) {
      chips.forEach((c) => { c.disabled = true; });
      box.append(loginLink(work, '여운 키워드'));
      return;
    }
    for (const k of await api.myAfterglow(work.id).catch(() => [])) mine.add(k);
    draw();
    chips.forEach((chip, i) => chip.addEventListener('click', async () => {
      const k = AFTERGLOW_KEYWORDS[i];
      const on = !mine.has(k);
      if (on && mine.size >= AFTERGLOW_MAX) {
        note.textContent = `${AFTERGLOW_MAX}개까지 고를 수 있어요. 하나를 빼고 골라 주세요.`;
        return;
      }
      chip.disabled = true;
      try {
        await api.setAfterglow(work.id, k, on);
        if (on) mine.add(k); else mine.delete(k);
        note.textContent = '';
      } catch (e) {
        note.textContent = e.message;
      }
      chip.disabled = false;
      draw();
    }));
  });
  return box;
}

function cheer({ work, me, endingId }) {
  const box = el('section', { class: 'e-extra' },
    el('h3', { class: 'e-extra-title', text: '작가에게 응원 쪽지' }),
    el('p', { class: 'hint', text: '작가만 읽을 수 있어요. 보낸 사람은 작가에게 보이지 않아요.' }),
  );
  Promise.resolve(me()).then((m) => {
    if (!m?.profile) {
      box.append(loginLink(work, '응원 쪽지'));
      return;
    }
    const input = el('textarea', { rows: 3, maxlength: CHEER_MAX, placeholder: '이 엔딩, 이런 점이 좋았어요…', 'aria-label': '응원 쪽지' });
    const count = el('small', { class: 'hint', text: `0 / ${CHEER_MAX}` });
    const status = el('p', { class: 'hint', role: 'status' });
    const send = el('button', { class: 'btn primary', type: 'button', text: '보내기' });
    input.addEventListener('input', () => { count.textContent = `${input.value.length} / ${CHEER_MAX}`; });
    send.addEventListener('click', async () => {
      const body = input.value.trim();
      if (!body) {
        status.textContent = '쪽지 내용을 써 주세요.';
        return;
      }
      send.disabled = true;
      try {
        await api.sendCheer(work.id, body, endingId);
        input.value = '';
        input.disabled = true;
        status.textContent = '작가에게 전했어요. 고마워요!';
        send.remove();
      } catch (e) {
        status.textContent = e.message;
        send.disabled = false;
      }
    });
    box.append(input, count, send, status);
  });
  return box;
}
