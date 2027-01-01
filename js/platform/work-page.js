/**
 * 작품 상세: 제목과 읽는 시간을 먼저. 주의 문구를 본 뒤 한 버튼으로 읽기.
 * 소개·작가 정보·엔딩 및 회차·댓글은 버튼 아래에 남겨요.
 * 작가 글은 전부 textContent로만 넣어요.
 */
import { pageHere } from './validate.js?v=aw1';
import { el } from '../reader/dom.js';
import { createStorage } from '../engine/storage.js';
import { plainEpisodes, resumeProseEpisode, savedProsePosition } from '../engine/plain-prose.js?v=proseserial1';
import { prepareStory } from '../engine/story.js?v=stg20';
import { seenEndings, listSlots, loadAuto, UNAVAILABLE_READING_POSITION } from '../engine/saves.js?v=series1';
import { episodeList, endingProgress, storyChars } from '../engine/summary.js?v=dv3';
import { installmentMode } from '../engine/series.js?v=proseserial1';
import { CATEGORIES, FORMATS, COVER_SOURCES, APPEARANCES } from './catalog.js';
import { metaBar, coverArt, readingTime } from './work-row.js?v=st1';
import { siteHeader } from './header.js?v=import2';
import { extractTone, applyTone } from './color.js';
import { markCover, readCard } from './transition.js';
import { commentSection } from './comments.js?v=plaincomment1';
import * as online from './reader-online.js?v=st1';
import * as api from './api.js?v=st1';
import { publishedEpisodeUrl, publishedEpisodeEntry, loadSeries } from './published-series.js?v=epresume1';
import { readEpisodeIds, nextUnreadEpisode } from '../engine/episode-reads.js?v=ep1';
import { episodeSection } from './episode-list.js?v=epresume1';
import { statusBadge } from './work-status.js?v=st1';

const app = document.getElementById('app');
const storage = createStorage();
const id = new URLSearchParams(location.search).get('id') ?? '';
const hideAi = Boolean(storage.get('filters', {})?.hideAi);
const readHref = (extra = '') => `read.html?id=${encodeURIComponent(id)}${extra}`;

// ── 표지 ──
// 표지가 없으면 첫 화면 목록과 같은 '책 표지' (넘어갈 때 그대로 커져 보이게)
const placeholder = (work) => coverArt(work, null, 'detail-cover');

/** 표지 그림. 다 불러오면 대표색을 뽑아 배경에 깔아 줌 */
function coverImage(src, page) {
  const img = el('img', { class: 'detail-cover', src, alt: '작품 표지', decoding: 'async', referrerpolicy: 'no-referrer' });
  // 그림의 색을 읽으려면 crossorigin이 필요해요. 서버가 허락 안 하면 한 번만 그냥 다시 불러옴(색 없이)
  img.crossOrigin = 'anonymous';
  img.addEventListener('load', () => applyTone(page, extractTone(img)), { once: true });
  img.addEventListener('error', () => {
    if (img.crossOrigin) {
      img.removeAttribute('crossorigin');
      img.src = src;
    } else {
      img.replaceWith(el('div', { class: 'detail-cover empty' }));
    }
  });
  return img;
}

function cover(work, page) {
  const src = api.coverUrl(work.cover_path);
  let node;
  if (!src) node = placeholder(work);
  else if (hideAi && work.cover_source === 'ai') {
    node = el('button', { class: 'detail-cover empty hidden-ai', type: 'button', 'aria-label': 'AI 표지 이번만 보기' },
      el('span', { class: 'thumb-note', text: 'AI 표지 숨김' }), el('span', { class: 'thumb-note', text: '눌러서 보기' }));
    node.addEventListener('click', () => {
      const img = coverImage(src, page);
      markCover(img);
      node.replaceWith(img);
    }, { once: true });
  } else node = coverImage(src, page);
  markCover(node);
  return node;
}

// ── 화면 조각 ──
/** 작품 페이지 상태: 회차 묶음이면 그 완결 여부, 한 작품 연재면 installmentMode, 그 밖은 단편 */
function pageStatus(story, linked) {
  if (linked) return linked.complete ? 'complete' : 'ongoing';
  const mode = story?.meta?.installmentMode;
  return mode === 'ongoing' || mode === 'complete' ? mode : story ? 'short' : null;
}

function hero(work, page, { stats = null, status = null, title = work.title } = {}) {
  // 연재중·완결·단편은 제목 옆 딱지가 알려 줘요. 단편이면 읽는 방식(인터랙티브 등)만 적어요
  const eyebrow = [CATEGORIES[work.category], work.fandom ? `#${work.fandom}` : null,
    status === 'short' ? FORMATS[work.format] : null].filter(Boolean).join(' · ');
  return el('section', { class: 'detail-hero' },
    cover(work, page),
    el('div', { class: 'detail-head' },
      eyebrow ? el('p', { class: 'detail-eyebrow', text: eyebrow }) : null,
      el('div', { class: 'detail-title-line' }, el('h1', { class: 'detail-title', text: title }), statusBadge(status)),
      stats ? el('p', { class: 'detail-stats', text: stats }) : null,
      work.author?.nickname ? el('p', { class: 'detail-author', text: work.author.nickname }) : null,
    ),
  );
}

function endingBar(story) {
  const p = endingProgress(story, seenEndings(storage, `w-${id}`));
  if (!p.total) return null;
  return el('div', { class: 'ending-bar', role: 'img', 'aria-label': `엔딩 ${p.total}개 중 ${p.got}개를 봤어요` },
    el('div', { class: 'ending-bar-label' },
      el('span', { class: 'ending-word', text: '모은 엔딩' }),
      el('span', { class: 'ending-count', text: `${p.got} / ${p.total}` })),
    el('div', { class: 'ending-track', vars: { '--rate': `${Math.round(p.rate * 100)}%` } }, el('span')),
    el('p', { class: 'ending-hint', text: p.got ? '이 브라우저에서 모은 엔딩이에요.' : '선택에 따라 결말이 달라져요. 엔딩을 모아 보세요.' }),
  );
}

/** 읽던 자리가 있으면 [이어 읽기]가 가장 큰 단추, 처음부터는 그 아래 (실수로 진행을 덮어쓰지 않게) */
function interactiveActions(story) {
  const hasSaves = listSlots(storage, `w-${id}`).some(Boolean);
  const auto = loadAuto(storage, `w-${id}`, story);
  const resume = auto && !auto.game.endingId;
  const stale = !auto && loadAuto(storage, `w-${id}`);
  return [
    el('div', { class: 'detail-actions' },
      resume
        ? el('a', { class: 'btn primary big', href: readHref('&continue=1'), text: '이어 읽기' })
        : el('a', { class: 'btn primary big', href: readHref('&start=1'), text: stale ? '처음부터 읽기' : auto ? '다시 읽기' : '읽기 시작' }),
      resume ? el('a', { class: 'btn', href: readHref('&start=1'), text: '처음부터 읽기' }) : null,
      hasSaves ? el('a', { class: 'btn', href: readHref(), text: '저장한 곳 불러오기' }) : null,
    ),
    stale ? el('p', { class: 'hint', role: 'note', text: UNAVAILABLE_READING_POSITION }) : null,
    endingBar(story),
  ];
}

function plainActions(text) {
  const resume = savedProsePosition(storage, `w-${id}`, text) > 0;
  return [
    el('div', { class: 'detail-actions' },
      el('a', { class: 'btn primary big', href: readHref(resume ? '&continue=1' : '&start=1'), text: resume ? '이어 읽기' : '읽기 시작' }),
      resume ? el('a', { class: 'btn', href: readHref('&start=1'), text: '처음부터 읽기' }) : null),
    null,
    null,
  ];
}

function proseSerialActions(story, episodes) {
  const remembered = resumeProseEpisode(storage, `w-${id}`, episodes);
  const rows = episodes.map(ep => ({ id: ep.id, no: ep.no, title: ep.title, chars: ep.text.length }));
  return [
    el('div', { class: 'detail-actions' },
      el('a', { class: 'btn primary big', href: readHref(remembered ? '&continue=1' : '&start=1'), text: remembered ? `이어 읽기 · ${remembered.no}화` : '1화 읽기' }),
      remembered ? el('a', { class: 'btn', href: readHref('&start=1'), text: '1화부터 읽기' }) : null),
    null,
    episodeSection({ rows, serial: true, completed: story.meta.installmentMode === 'complete', readIds: readEpisodeIds(storage, `w-${id}`),
      hrefFor: (row) => readHref(`&ep=${encodeURIComponent(row.id)}`) }),
  ];
}

function generalActions(story, linked = null) {
  const mode = installmentMode(story);
  const isSerial = Boolean(linked) || mode !== 'standalone';
  const eps = linked?.rows ?? episodeList(story);
  const completed = linked ? linked.complete : mode === 'complete';
  const readIds = readEpisodeIds(storage, linked ? linked.scope : `w-${id}`);
  const first = linked?.rows[0];
  const firstHref = first ? publishedEpisodeUrl(first.id) : readHref('&start=1');
  const current = linked?.rows.find(ep => ep.id === id);
  const auto = loadAuto(storage, `w-${id}`, story);
  const entries = new Map((linked?.rows ?? []).map(row => [row.id, publishedEpisodeEntry(storage, row.id)]));
  const resumeIds = new Set([...entries].filter(([, entry]) => entry.resume).map(([key]) => key));
  // 따로 올린 회차는 줄글의 저장 위치도 유지해요.
  const resume = (auto && !auto.game.endingId) || Boolean(linked && resumeIds.has(id));
  const stale = !auto && loadAuto(storage, `w-${id}`);
  // 따로 올린 회차: 열어 본 회차 다음 화로 이어 읽기
  const upNext = linked ? nextUnreadEpisode(linked.rows, readIds) : null;
  const resumeNo = !resume ? null : linked ? current?.no : eps.find(ep => ep.id === auto.game.sceneId)?.no;
  const startRow = upNext ?? current;
  const primary = resume
    ? { href: readHref('&continue=1'), text: isSerial && resumeNo ? `이어 읽기 · ${resumeNo}화` : '이어 읽기' }
    : upNext
      ? { href: entries.get(upNext.id).href, text: `이어 읽기 · ${upNext.no}화` }
      : { href: startRow ? publishedEpisodeUrl(startRow.id) : firstHref, text: isSerial ? `${startRow?.no ?? 1}화 읽기` : stale ? '처음부터 읽기' : '읽기 시작' };
  const showFirst = resume || upNext || (startRow?.no ?? 1) > 1;
  return [
    el('div', { class: 'detail-actions' },
      el('a', { class: 'btn primary big', href: primary.href, text: primary.text }),
      showFirst ? el('a', { class: 'btn', href: firstHref, text: isSerial ? '1화부터 읽기' : '처음부터 읽기' }) : null),
    stale ? el('p', { class: 'hint', role: 'note', text: UNAVAILABLE_READING_POSITION }) : null,
    isSerial || eps.length > 1
      ? episodeSection({ rows: eps, serial: isSerial, completed, readIds, currentId: linked ? id : null, resumeIds,
        hrefFor: (row) => linked ? entries.get(row.id).href : readHref(`&ep=${encodeURIComponent(row.id)}`) })
      : null,
  ];
}

/** 작품 상세에서 작가만 같은 발행 작품의 편집기로 바로 들어갈 수 있어요. */
function ownerEditAction(work, me, linked) {
  if (!me?.user || work.author_id !== me.user.id) return null;
  const error = el('p', { class: 'form-error', role: 'alert', hidden: true });
  const label = linked?.no ? `${linked.no}화 수정` : '이 작품 수정';
  const button = el('button', { class: 'btn', type: 'button', text: label });
  button.addEventListener('click', async () => {
    button.disabled = true;
    button.textContent = '원고 불러오는 중…';
    error.hidden = true;
    try {
      const { openOwnedPublicationDraft } = await import('../editor/publication-management.js?v=stg20');
      location.href = await openOwnedPublicationDraft(api, storage, work.id, me.user.id);
    } catch (e) {
      error.textContent = e.message || '원고를 불러오지 못했어요. 다시 시도해 주세요.';
      error.hidden = false;
      button.disabled = false;
      button.textContent = label;
    }
  });
  return el('div', { class: 'detail-actions', 'aria-label': '작가 도구' },
    button, error, el('p', { class: 'detail-note', text: '고친 내용은 발행하기 전까지 독자에게 보이지 않아요.' }));
}

/** 휴대폰: 큰 읽기 단추가 화면 밖으로 나가면 아래에 같은 단추를 띄워 둠 (댓글을 보다가도 바로 읽기) */
function readDock(page) {
  const main = page.querySelector('.detail-actions .btn.primary');
  if (!main || !('IntersectionObserver' in window)) return;
  const dock = el('div', { class: 'read-dock', hidden: true },
    el('a', { class: 'btn primary big', href: main.getAttribute('href'), text: main.textContent }));
  page.append(dock);
  new IntersectionObserver(([entry]) => {
    dock.hidden = entry.isIntersecting || entry.boundingClientRect.top > window.innerHeight;
  }).observe(main);
}

function needLogin(what, message) {
  document.querySelectorAll('.app-toast').forEach((n) => n.remove());
  const next = encodeURIComponent(pageHere(location, ''));
  const t = message
    ? el('div', { class: 'app-toast', role: 'status', text: message })
    : el('div', { class: 'app-toast', role: 'status' }, `${what}는 로그인하면 누를 수 있어요. `, el('a', { href: `account.html?next=${next}`, text: '로그인 →' }));
  document.body.append(t);
  setTimeout(() => t.remove(), 3200);
}

function errorPage(message) {
  app.replaceChildren(siteHeader(null, [], { brand: 'DREAM' }), el('main', { class: 'site-main' },
    el('p', { class: 'empty-state', text: message }),
    el('a', { class: 'line-btn', href: './', text: '작품 목록으로' })));
}

// ── 시작 ──
async function boot() {
  if (!online.isWorkId(id)) return errorPage('작품 주소가 올바르지 않아요.');

  // 1) 목록에서 눌러서 왔다면, 서버 응답 전에 표지·제목부터 그려 둠 (썸네일 전환이 이어지도록)
  const page = el('div', { class: 'work-page' });
  const card = readCard(id);
  if (card) {
    page.replaceChildren(el('div', { class: 'detail-top' }, el('a', { class: 'link-back detail-brand', href: './', 'aria-label': 'DREAM 작품 목록으로', text: '← DREAM' })), hero(card, page));
    app.replaceChildren(page);
  }

  // 2) 서버에서 작품 (비공개면 비밀번호 화면)
  let work;
  try {
    work = await online.fetchWork(app, id);
  } catch (e) {
    return errorPage(e.message || '작품을 불러오지 못했어요.');
  }
  const [counts, me, linked] = await Promise.all([
    api.workCounts(id).catch(() => null),
    api.getMe().catch(() => ({ user: null, profile: null })),
    loadSeries(work).catch(() => null),
  ]);
  Object.assign(work, counts ?? { plays: 0, likes: 0, reposts: 0, bookmarks: 0 });
  const mine = me?.user ? await api.myReactions([id]).catch(() => null) : null;

  const story = prepareStory(work.story).story;
  const total = story && installmentMode(story) === 'standalone' ? Object.keys(story.endings).length : 0;
  const statsText = [
    work.genres?.[0],
    readingTime(story && Object.values(story.scenes).some(scene => scene.blocks.some(block => block.type === "discord_voice")) ? { ...work, chars: storyChars(story) } : work),
    work.format !== 'general' && total ? `엔딩 ${total}개` : null,
  ].filter(Boolean).join(' · ');
  document.title = `${work.title} · DREAM`; // 회차 제목 그대로 (탭에서 몇 화인지 보이게)
  page.classList.add(`tone-${work.category}`); // 표지 색을 못 뽑으면 분류별 기본 톤

  const tags = [
    ...(work.genres ?? []),
    work.category === 'dream' ? APPEARANCES[work.appearance] : null, // 드림이면 외모 묘사 여부를 알려 줌
  ].filter(Boolean);
  const coverNote = work.cover_path && work.cover_source ? `표지: ${COVER_SOURCES[work.cover_source] ?? '출처 미상'}` : null;

  const prose = plainEpisodes(story);
  const [entryAction, resumeNotice, readerExtras] = story && linked ? generalActions(story, linked) : prose
    ? (story.meta.installmentMode ? proseSerialActions(story, prose) : plainActions(prose[0].text)) : story
    ? (work.format === 'general' || linked || installmentMode(story) !== 'standalone' ? generalActions(story, linked) : interactiveActions(story))
    : [el('p', { class: 'form-error', text: '작품 파일에 문제가 있어 읽을 수 없어요. 작가에게 알려 주세요.' }), null, null];

  page.replaceChildren(...[
    el('div', { class: 'detail-top' },
      el('a', { class: 'link-back detail-brand', href: './', 'aria-label': 'DREAM 작품 목록으로', text: '← DREAM' }),
      work.visibility === 'private' ? el('span', { class: 'badge', text: '비공개' }) : null),
    hero(work, page, { stats: statsText, status: pageStatus(story, linked), title: linked ? linked.name : work.title }),
    work.warnings?.length ? el('p', { class: 'detail-warn', role: 'note' },
      el('strong', { text: '읽기 전에 확인하세요' }),
      el('span', { text: `${work.warnings.join(' · ')} 장면이 있어요.` })) : null,
    entryAction,
    resumeNotice,
    ownerEditAction(work, me, linked),
    work.summary ? el('p', { class: 'detail-summary', text: work.summary }) : null,
    tags.length ? el('ul', { class: 'detail-tags', 'aria-label': '장르·태그' }, tags.map((t) => el('li', { text: t }))) : null,
    el('div', { class: 'detail-meta' }, metaBar(work, mine, needLogin)),
    readerExtras,
    coverNote ? el('p', { class: 'detail-note', text: coverNote }) : null,
    commentSection(work, me, (d) => {
      work.comments = Math.max(0, Number(work.comments ?? 0) + d);
      const num = page.querySelector('.meta-comments .meta-num');
      if (num) num.textContent = String(work.comments);
    }, { plain: prose !== null }),
    me?.user && work.author_id === me.user.id ? null : online.titleBottom(work, me),
  ].filter(Boolean)); // replaceChildren는 null을 "null" 글자로 넣어 버려서 걸러 냄
  app.replaceChildren(page);
  readDock(page);
  // 엔딩 화면의 '댓글 보러 가기'로 왔으면 댓글로 이동
  if (['#comments', '#episodes'].includes(location.hash)) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

boot();
