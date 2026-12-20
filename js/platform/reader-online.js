/**
 * 독자 화면의 "서버 작품" 부분 (read.html?id=작품번호)
 *   - 작품 불러오기 (비공개면 비밀번호 입력)
 *   - 표지·작가 닉네임·신고 버튼
 *   - 읽은 사람 수 / 엔딩 달성률
 * 파일로 여는 작품(?story=)에서는 이 파일을 쓰지 않아요.
 */
import { pageHere } from './validate.js';
import { el } from '../reader/dom.js';
import { openSheet } from '../reader/screens.js';
import { REPORT_REASONS, CATEGORIES, COVER_SOURCES } from './catalog.js';
import * as api from './api.js?v=st1';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isWorkId(id) {
  return UUID.test(String(id ?? ''));
}

/**
 * 작품 가져오기. 공개(또는 내 작품)면 바로, 아니면 비밀번호 화면을 보여 줌.
 * 결과: Promise<work>  (화면을 직접 그리므로 app 요소가 필요)
 */
export async function fetchWork(app, id) {
  const work = await api.getWork(id);
  if (work) return work;
  return new Promise((resolve) => passwordScreen(app, id, resolve));
}

function passwordScreen(app, id, resolve) {
  const input = el('input', { type: 'password', autocomplete: 'off', maxlength: 50, 'aria-label': '비밀번호', enterkeyhint: 'go' });
  const error = el('p', { class: 'form-error', role: 'alert' });
  const button = el('button', { class: 'btn primary big', type: 'submit', text: '열기' });
  const form = el('form', { class: 'screen name-screen lock-screen' },
    el('div', { class: 'lock-icon', 'aria-hidden': 'true', text: '🔒' }),
    el('h1', { class: 'screen-title', text: '비공개 작품' }),
    el('p', { class: 'screen-sub', text: '작가에게 받은 비밀번호를 넣어 주세요. 주소가 틀렸거나 지워진 작품일 수도 있어요.' }),
    el('label', { class: 'field' }, el('span', { class: 'field-label', text: '비밀번호' }), input),
    error,
    button,
    el('a', { class: 'btn ghost', href: './', text: '작품 목록으로' }),
  );
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!input.value) return;
    button.disabled = true;
    error.textContent = '';
    try {
      const work = await api.openPrivateWork(id, input.value);
      if (work) return resolve(work);
      error.textContent = '비밀번호가 틀렸거나, 없는 작품이에요.';
    } catch (err) {
      error.textContent = err.message;
    }
    button.disabled = false;
  });
  app.replaceChildren(form);
  input.focus();
}

/** 타이틀 맨 위 작은 글씨: "드림 · 인터랙티브" */
export function eyebrowText(work) {
  return [CATEGORIES[work.category], work.fandom ? `#${work.fandom}` : null, work.format === 'general' ? '소설' : '인터랙티브 소설'].filter(Boolean).join(' · ');
}

/** 타이틀 화면 위쪽: 목록으로 돌아가기 + 분류 */
export function titleTop(work) {
  return el('div', { class: 'title-top' },
    el('a', { class: 'link-back', href: `work.html?id=${encodeURIComponent(work.id)}`, text: '← 작품 정보' }),
    work.visibility === 'private' ? el('span', { class: 'badge', text: '비공개' }) : null,
  );
}

/** 표지 (AI 이미지 숨김 설정이면 가림) */
export function titleCover(work, { hideAi }) {
  const src = api.coverUrl(work.cover_path);
  if (!src) return null;
  const source = el('small', { class: 'cover-source', text: `표지: ${COVER_SOURCES[work.cover_source] ?? '출처 미상'}` });
  if (hideAi && work.cover_source === 'ai') {
    const box = el('figure', { class: 'cover-figure hidden-ai' });
    box.append(
      el('p', { text: 'AI 이미지 숨기기 설정 때문에 표지를 가렸어요.' }),
      el('button', { class: 'btn small', type: 'button', text: '이번만 보기', onclick: () => box.replaceChildren(coverImg(src), source) }),
    );
    return box;
  }
  return el('figure', { class: 'cover-figure' }, coverImg(src), source);
}

function coverImg(src) {
  const img = el('img', { class: 'cover-img', src, alt: '작품 표지', decoding: 'async', referrerpolicy: 'no-referrer' });
  // 표지를 못 불러오면 깨진 그림 대신 그냥 숨김
  img.addEventListener('error', () => img.closest('figure')?.remove(), { once: true });
  return img;
}

/** 타이틀 화면 아래쪽: 신고 버튼 */
export function titleBottom(work, me) {
  if (me?.user && work.author_id === me.user.id) {
    return el('p', { class: 'hint center', text: '내 작품이에요. 고치려면 에디터에서 다시 발행해 주세요.' });
  }
  return el('button', { class: 'btn ghost small report-btn', type: 'button', text: '이 작품 신고하기', onclick: () => reportSheet(work, me) });
}

function reportSheet(work, me) {
  openSheet('작품 신고', (close) => {
    if (!me?.user || !me.profile) {
      const next = pageHere(location);
      return [
        el('p', { class: 'sheet-text', text: '신고는 로그인한 회원만 할 수 있어요. (장난 신고를 막기 위해서예요)' }),
        el('a', { class: 'btn primary big', href: `account.html?next=${encodeURIComponent(next)}`, text: '로그인하러 가기' }),
      ];
    }
    let reason = null;
    const detail = el('textarea', { rows: 3, maxlength: 500, placeholder: '자세한 내용 (선택)', 'aria-label': '자세한 내용' });
    const error = el('p', { class: 'form-error', role: 'alert' });
    const send = el('button', { class: 'btn primary big', type: 'button', text: '신고하기', onclick: async () => {
      if (!reason) { error.textContent = '신고 이유를 골라 주세요.'; return; }
      send.disabled = true;
      try {
        await api.reportWork(work.id, reason, detail.value.trim());
        close();
        notice('신고했어요. 신고가 여러 번 쌓이면 작품이 자동으로 가려져요.');
      } catch (err) {
        error.textContent = err.code === '23505' ? '이미 신고한 작품이에요.' : err.message;
        send.disabled = false;
      }
    } });
    return [
      el('div', { class: 'choice-list', role: 'radiogroup', 'aria-label': '신고 이유' },
        Object.entries(REPORT_REASONS).map(([key, label]) => el('label', { class: 'check' },
          el('input', { type: 'radio', name: 'report-reason', value: key, onchange: () => { reason = key; } }),
          el('span', { text: label }),
        )),
      ),
      detail,
      error,
      send,
    ];
  });
}

function notice(text) {
  document.querySelectorAll('.app-toast').forEach((n) => n.remove());
  const t = el('div', { class: 'app-toast', role: 'status', text });
  document.body.append(t);
  setTimeout(() => t.remove(), 3000);
}

/**
 * 통계: 브라우저마다 작품당 1번만 "읽은 사람"으로 셈
 */
export function countPlayOnce(storage, workId) {
  const key = `played:${workId}`;
  if (storage.get(key, false)) return;
  storage.set(key, true);
  api.recordPlay(workId).catch(() => storage.remove(key));
}

/** 엔딩 카드에 넣을 달성률 글자 */
export async function endingRateText(workId, endingId, isNew) {
  if (isNew) await api.recordEnding(workId, endingId).catch(() => {});
  const stats = await api.getEndingStats(workId);
  return api.formatRate(stats, endingId);
}

