// [사진첩]: 표지를 탭해 펼치고, 한 장씩 넘기며 사진과 손글씨 메모를 봐요.
// 사진은 작가가 직접 올린 것만 써요. 사진 ID 없이 쓴 장은 "글로 남긴 사진"으로 보여요.
import { el } from '../dom.js';
import { ensureReaderFont } from '../font-options.js';
import { paper3dOk, paintDom, clipOf, turnLeaf } from '../gl/paper3d.js?v=fxs2';

const TURN_MS = 420;
const RASTER = /^data:image\/(?:png|jpeg|webp|avif);base64,/i;

/** 사진 한 장(폴라로이드 틀)을 만들어요. */
function polaroid(photo, ctx, small = false) {
  const asset = photo.asset ? ctx.story?.assets?.[photo.asset] : null;
  const text = ctx.text(photo.text ?? '');
  const frame = el('figure', { class: `album-photo${small ? ' is-small' : ''}` });
  if (asset && typeof asset.data === 'string' && RASTER.test(asset.data)) {
    frame.append(el('img', { class: 'album-img', src: asset.data, alt: ctx.text(asset.alt || text || '사진'), draggable: 'false', decoding: 'async' }));
    if (text) frame.append(el('figcaption', { class: 'album-memo', text }));
  } else {
    // 사진이 없으면 그 자리에 장면을 글로 남겨요.
    frame.classList.add('is-text');
    frame.append(el('div', { class: 'album-scene' }, el('p', { class: 'album-scene-text', text: text || ' ' })));
  }
  return frame;
}

export function drawAlbum(block, ctx) {
  ensureReaderFont('scribble');
  const photos = Array.isArray(block.photos) ? block.photos.filter((p) => p && (p.asset || p.text)) : [];
  const title = ctx.text(block.title || '사진첩');
  const last = ctx.text(block.last ?? '');
  const card = el('section', { class: 'b-album', 'aria-label': title });

  if (ctx.instant) {
    // 다시 보기: 모든 사진을 한눈에
    const grid = el('div', { class: 'album-grid' }, ...photos.map((p) => polaroid(p, ctx, true)));
    card.append(el('p', { class: 'album-title-line', text: title }), grid);
    if (last) card.append(el('p', { class: 'album-last-line', text: last }));
    ctx.append(card);
    return 1;
  }

  const still = Boolean(ctx.reduceMotion || ctx.readAll || ctx.skipping?.() ||
    globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const pages = [...photos.map((p) => ({ photo: p })), ...(last ? [{ last }] : [])];
  const book = el('div', { class: 'album-book', role: 'button', tabindex: '0' });
  const counter = el('p', { class: 'album-count', 'aria-hidden': 'true' });
  const hint = el('p', { class: 'album-hint' });
  const spoken = el('p', { class: 'visually-hidden journal-spoken', 'aria-live': 'polite' });
  const done = el('button', { class: 'album-done', type: 'button', text: '계속 읽기', hidden: true });
  card.append(book, counter, hint, spoken, done);
  card.addEventListener('click', (event) => event.stopPropagation());

  let at = -1; // -1 = 표지
  let timer = 0;
  let turning = false;
  const stop = ctx.onDispose?.(() => clearTimeout(timer));

  const cover = () => el('div', { class: 'album-cover' },
    el('span', { class: 'album-cover-tape', 'aria-hidden': 'true' }),
    el('p', { class: 'album-cover-title', text: title }),
    el('p', { class: 'album-cover-sub', text: `사진 ${photos.length}장` }));
  const pageAt = (i) => {
    const item = pages[i];
    const sheet = el('div', { class: 'album-page' });
    if (item.photo) sheet.append(polaroid(item.photo, ctx));
    else sheet.append(el('div', { class: 'album-blank' }, el('p', { class: 'album-last', text: item.last })));
    return sheet;
  };
  const say = () => {
    if (at < 0) {
      hint.textContent = '탭해서 사진첩 펼치기';
      counter.textContent = '';
    } else {
      const item = pages[at];
      const isEnd = at >= pages.length - 1;
      hint.textContent = isEnd ? '' : '탭해서 다음 장 넘기기';
      counter.textContent = item.photo ? `${Math.min(at + 1, photos.length)} / ${photos.length}` : '';
      const asset = item.photo?.asset ? ctx.story?.assets?.[item.photo.asset] : null;
      // 화면을 못 보는 독자에게만 사진 설명과 메모를 읽어 줘요.
      spoken.textContent = item.photo ? [asset?.alt, item.photo.text].filter(Boolean).map((s) => ctx.text(s)).join('. ') : item.last;
    }
    book.setAttribute('aria-label', at < 0 ? `${title}, 탭해서 펼치기` : hint.textContent || title);
  };
  const finish = () => {
    book.removeAttribute('tabindex');
    book.removeAttribute('role');
    card.classList.add('album-ended');
    done.hidden = false;
    if (!still) done.focus({ preventScroll: true });
    ctx.scroll?.();
  };
  const show = (next) => {
    const sheet = next < 0 ? cover() : pageAt(next);
    const old = book.firstElementChild;
    const fromCover = at < 0;
    at = next;
    if (still || !old) {
      book.replaceChildren(sheet);
      say();
      if (at >= pages.length - 1 && at >= 0) finish();
      return;
    }
    turning = true;
    if (paper3dOk(ctx)) {
      // 진짜 종이처럼: 표지·장이 왼쪽 경첩에서 휘며 넘어가요. 새 장 사진이 다 풀린 다음에 넘겨요
      const before = paintDom(book, { grain: false });
      const photos = [...sheet.querySelectorAll('img')].map((img) => img.decode?.().catch(() => {}));
      Promise.race([Promise.all(photos), new Promise((ok) => { timer = setTimeout(ok, 400); })]).then(() => {
        if (!book.isConnected) return;
        book.replaceChildren(sheet);
        say();
        turnLeaf({ el: book, before, after: paintDom(book, { grain: false }), ms: fromCover ? 760 : 640, clip: clipOf(ctx), backColor: getComputedStyle(book).backgroundColor,
          rigid: fromCover, stiff: !fromCover });
        timer = setTimeout(() => {
          turning = false;
          if (at >= pages.length - 1) finish();
        }, fromCover ? 760 : 640);
      });
      return;
    }
    old.classList.add('is-leaving');
    sheet.classList.add('is-coming');
    book.append(sheet);
    say();
    timer = setTimeout(() => {
      old.remove();
      sheet.classList.remove('is-coming');
      turning = false;
      if (at >= pages.length - 1) finish();
    }, TURN_MS);
  };
  const act = () => {
    if (turning || at >= pages.length - 1) return;
    // 종이 소리는 표지를 펼칠 때 한 번만
    if (at < 0) ctx.thrillerSound?.('paper-unfurl');
    show(at + 1);
  };
  book.addEventListener('click', act);
  book.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    act();
  });
  done.addEventListener('click', () => {
    if (done.disabled) return;
    done.disabled = true;
    done.remove();
    stop?.();
    ctx.onChoose(0);
  });

  show(-1);
  ctx.append(card);
  return 1;
}
