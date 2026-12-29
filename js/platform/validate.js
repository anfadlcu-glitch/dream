/**
 * 입력값 검사 (화면 없음 → 테스트 가능)
 * 데이터베이스(schema.sql)의 규칙과 똑같이 맞춰서, 서버에 보내기 전에 미리 알려 줘요.
 */
import { cleanAfterword } from '../engine/afterword.js?v=1';
import { MAX_GENRES, GENRES, CATEGORIES, FORMATS, COVER_SOURCES, APPEARANCES } from './catalog.js';
import { storyChars, storyHook } from '../engine/summary.js?v=storyvn1';
import { plainEpisodes } from '../engine/plain-prose.js?v=proseserial1';
import { withInstallmentMode } from '../engine/series.js?v=proseserial1';
import { normalizeStoryImages } from '../engine/image-assets.js?v=stg14';
import { normalizeReadingMode } from '../reader/mode.js?v=reading1';

/** @returns 문제 설명 또는 null(괜찮음) */
export function validateNickname(nickname) {
  const n = String(nickname ?? '').trim();
  if (n.length < 2 || n.length > 12) return '닉네임은 2~12자로 정해 주세요.';
  if (!/^[가-힣a-zA-Z0-9_]+$/.test(n)) return '닉네임은 한글(완성형), 영어, 숫자, _만 쓸 수 있어요.';
  return null;
}

export function validatePassword(password) {
  const p = String(password ?? '');
  if (p.length < 4 || p.length > 50) return '비밀번호는 4~50자로 정해 주세요.';
  return null;
}

export const COVER_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const COVER_MAX_BYTES = 2 * 1024 * 1024;

export function validateCoverFile(file) {
  if (!file) return null;
  if (!COVER_TYPES.includes(file.type)) return '표지는 JPG, PNG, WebP 이미지만 올릴 수 있어요.';
  if (file.size > COVER_MAX_BYTES) return '표지는 2MB 이하만 올릴 수 있어요.';
  return null;
}

/** 선택지나 장면 이동이 있으면 인터랙티브, 아니면 일반 글로 추천 */
export function suggestFormat(story) {
  for (const scene of Object.values(story.scenes ?? {})) {
    for (const b of scene.blocks ?? []) if (['choice','goto','compare','tactile','receiptWait','story_vn'].includes(b.type) || (b.type === 'imageScene' && b.style !== 'plain')) return 'interactive';
  }
  return 'general';
}

/**
 * 발행할 작품 한 줄(row) 만들기 + 검사
 * settings: { format, genres, visibility, password, coverPath, coverSource, hasNewCover, isNew, hadPassword, appearance, readingMode }
 * 첫 문장(hook)·분량(chars)은 작품 본문에서 자동으로 계산해요
 */
export function buildWorkRow(story, settings) {
  const errors = [];
  const meta = story.meta ?? {};
  const title = String(meta.title ?? '').trim();
  if (!title) errors.push('작품 정보 탭에서 제목을 써 주세요.');
  if (title.length > 100) errors.push('제목은 100자 이하로 써 주세요.');
  const summary = String(meta.summary ?? '');
  if (summary.length > 500) errors.push('소개는 500자 이하로 써 주세요.');
  const category = CATEGORIES[meta.category] ? meta.category : 'original';
  const prose = plainEpisodes(story);
  if (prose?.some(ep => !ep.text.trim())) errors.push('비어 있는 회차의 본문을 써 주세요.');
  if (meta.plainProse === true && !prose) errors.push('일반 글의 회차 구성을 확인해 주세요.');
  const format = prose !== null ? 'general' : FORMATS[settings.format] ? settings.format : suggestFormat(story);
  const genres = (settings.genres ?? []).filter((g) => GENRES.includes(g));
  if (genres.length > MAX_GENRES) errors.push(`장르는 ${MAX_GENRES}개까지 고를 수 있어요.`);
  const warnings = (meta.warnings ?? []).map((w) => String(w).trim()).filter(Boolean).slice(0, 20);
  const visibility = settings.visibility === 'private' ? 'private' : 'public';
  const fandom = FANDOM_CATEGORIES.includes(category) ? normalizeFandom(meta.fandom) : '';
  if (fandom.length > FANDOM_MAX) errors.push(`원작 이름은 ${FANDOM_MAX}자 이하로 써 주세요.`);

  if (visibility === 'private') {
    const needPassword = settings.isNew || !settings.hadPassword || settings.password;
    if (needPassword) {
      const pwError = validatePassword(settings.password);
      if (pwError) errors.push(`비공개 작품은 비밀번호가 필요해요. ${pwError}`);
    }
  }

  const hasCover = Boolean(settings.coverPath || settings.hasNewCover);
  if (hasCover && !COVER_SOURCES[settings.coverSource]) errors.push('표지 이미지의 출처를 골라 주세요. (직접/커미션/프리소스/AI)');

  const linkResult = normalizeLinks(settings.links);
  errors.push(...linkResult.errors);

  const published = withInstallmentMode(story, settings.installmentMode ?? meta.installmentMode);
  const readingMode = normalizeReadingMode(settings.readingMode ?? meta.readingMode);
  if (readingMode) published.meta.readingMode = readingMode;
  else delete published.meta.readingMode;
  const afterword = cleanAfterword(published.meta.afterword);
  if (afterword?.on) {
    if (!afterword.text.trim()) errors.push('작가의 말이 비어 있어요. 글을 쓰거나 「엔딩」으로 바꿔 주세요.');
    published.meta.afterword = afterword;
  } else delete published.meta.afterword; // 꺼 둔 글은 원고에만 남겨요
  const photos = normalizeStoryImages(story, story.assets, (message) => errors.push(message));
  if (Object.keys(photos).length) published.assets = photos;
  else delete published.assets;
  const size = new TextEncoder().encode(JSON.stringify(published)).length;
  if (size > 1_500_000) errors.push('작품이 너무 커요(1.5MB 초과). 장면을 나눠서 올려 주세요.');

  return {
    errors,
    row: {
      title,
      summary,
      category,
      format,
      genres: genres.slice(0, MAX_GENRES),
      warnings,
      fandom: fandom || null,
      visibility,
      story: published,
      cover_path: hasCover ? settings.coverPath ?? null : null,
      cover_source: hasCover ? settings.coverSource : null,
      appearance: APPEARANCES[settings.appearance] ? settings.appearance : 'none',
      hook: storyHook(story),
      links: linkResult.links,
      comments_off: settings.commentsOff === true,
      chars: Math.min(storyChars(story), 10_000_000),
    },
  };
}

/** 작가 링크 (엔딩 화면): 2개까지, 이름 20자, https 주소만 — supabase/schema.sql의 valid_links와 같은 규칙 */
export const MAX_LINKS = 2;
export const LINK_LABEL_MAX = 20;
export const LINK_URL = /^https:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(\/[^\s<>"'`]*)?$/;

/**
 * 입력 칸 → 서버에 넣을 링크 목록. 둘 다 빈 줄은 무시
 * @param {Array<{ label?: string, url?: string }>} list
 */
export function normalizeLinks(list) {
  const errors = [];
  const links = [];
  for (const item of Array.isArray(list) ? list : []) {
    const label = String(item?.label ?? '').trim();
    const url = String(item?.url ?? '').trim();
    if (!label && !url) continue;
    if (!label) errors.push('작가 링크에 보여 줄 이름을 써 주세요. (예: X, 포스타입)');
    else if (label.length > LINK_LABEL_MAX) errors.push(`작가 링크 이름은 ${LINK_LABEL_MAX}자까지예요.`);
    if (!LINK_URL.test(url) || url.length > 300) errors.push(`작가 링크 주소는 https://로 시작하는 주소만 쓸 수 있어요. (${url || '빈 칸'})`);
    links.push({ label, url });
  }
  if (links.length > MAX_LINKS) errors.push(`작가 링크는 ${MAX_LINKS}개까지예요.`);
  return { links: links.slice(0, MAX_LINKS), errors };
}

/** 로그인 후 돌아갈 수 있는 주소: 같은 폴더의 우리 페이지(상대 경로)만. 예) write.html, read.html?id=1#comments */
const NEXT_PAGE = /^(?:\.\/)?[a-z][a-z0-9_-]*\.html(?:[?#][^\\\s]*)?$/i;

/**
 * 로그인 후 돌아갈 주소. 우리 사이트 안의 페이지만 허용 (다른 사이트로 튕기는 공격 방지)
 * GitHub Pages(계정명.github.io/저장소명/)에서도 되도록 '/'로 시작하는 절대 경로는 받지 않고 상대 경로만
 */
export function safeNext(next) {
  if (typeof next !== 'string' || next.length > 500 || !NEXT_PAGE.test(next)) return null;
  return next.replace(/^\.\//, '');
}

/**
 * 지금 페이지를 상대 경로로 (로그인하러 갔다가 돌아올 주소). /저장소명/read.html?id=1 → read.html?id=1
 * @param {{ pathname: string, search?: string, hash?: string }} loc
 */
export function pageHere(loc, hash = loc.hash ?? '') {
  const file = loc.pathname.slice(loc.pathname.lastIndexOf('/') + 1) || 'index.html';
  return `${file}${loc.search ?? ''}${hash}`;
}

/** 원작 칸: 2차 창작·드림만, 50자까지 */
export const FANDOM_MAX = 50;
export const FANDOM_CATEGORIES = ['fanfic', 'dream'];

/** 원작 이름 정리: 앞의 #, 겹친 띄어쓰기 제거 ("#  원작  이름" → "원작 이름") */
export function normalizeFandom(text) {
  return String(text ?? '').replace(/^[#＃\s]+/, '').replace(/\s+/g, ' ').trim();
}

/**
 * 검색어 정리. 서버 검색 문법을 깨는 글자(쉼표, 괄호, 따옴표, *, % …)는 띄어쓰기로 바꿈
 * 결과가 빈 글자면 검색 안 함
 */
export function searchTerm(text) {
  return String(text ?? '')
    .replace(/^[#＃\s]+/, '')
    .replace(/[,()"'`\\*%:.;{}[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 30);
}

/** 지뢰 태그 입력 정리 (쉼표로 구분, 중복 제거) */
export function parseTags(text) {
  return [...new Set(String(text ?? '').split(',').map((t) => t.trim()).filter(Boolean))].slice(0, 30);
}
