/**
 * 사진 SNS 스토리 (10버전): 화면 전체에 뜨는 스토리
 *   { type: 'story', account, ago, slides: [{ backdrop, alt, music, location, text, small, tag, poll? }], poll?: { question, options } }
 *
 * - 오른쪽을 누르면 다음 장, 왼쪽은 이전 장. 5초마다 저절로 넘어가요 (연출 효과 끄기면 안 넘어감)
 * - 투표가 있으면 투표가 선택지예요: 고를 때까지 이야기가 멈추고, 고른 보기는 [선택했다면: 보기]로 이어져요
 * - 사진은 올리지 않고 정해진 배경 그림(비·밤·노을·바다·눈·카페·꽃)을 써요
 * - 앱 이름·로고는 넣지 않은 가상의 사진 SNS예요
 */
import { el } from '../dom.js';

const SLIDE_MS = 5000;

export function drawStory(block, ctx) {
  const slides = Array.isArray(block.slides) && block.slides.length ? block.slides : [{ backdrop: 'night' }];
  const options = Array.isArray(block.poll?.options) ? block.poll.options : [];
  const account = ctx.text(block.account || '');
  const me = ctx.character('me').name;
  const initial = Array.from(account)[0] ?? '?';

  const status = el('small', { class: 'st-status' });
  const openButton = el('button', { class: 'st-thumb', type: 'button', 'aria-label': `${account}님의 스토리 보기` },
    el('span', { class: 'st-ring', 'aria-hidden': 'true' }, el('span', { text: initial })),
    el('span', { class: 'st-thumb-text' }, el('b', { text: account }), el('span', { text: block.ago ? `스토리 · ${ctx.text(block.ago)}` : '스토리' })),
  );
  const card = el('section', { class: `b-story${ctx.instant ? '' : ' enter'}`, 'aria-label': `${account}님의 스토리` }, openButton, status);
  ctx.append(card);

  const chosenText = () => (Number.isInteger(ctx.chosen) && options[ctx.chosen] ? `투표: ${ctx.text(options[ctx.chosen].text)}` : '');
  if (ctx.instant) {
    status.textContent = chosenText() || '스토리를 봤어요';
    openButton.addEventListener('click', () => open({ replay: true }));
    return options.length;
  }

  let finishWatching = () => {};
  const watched = options.length ? null : new Promise((resolve) => { finishWatching = resolve; });
  let voted = false;
  openButton.addEventListener('click', () => open({ replay: voted || (!options.length && card.dataset.seen === '1') }));
  open({ replay: false });
  return options.length ? options.length : watched;

  /** 스토리 화면 열기. replay = 다시 보기 (투표는 이미 끝남) */
  function open({ replay }) {
    if (document.querySelector('.st-view')) return;
    let index = 0;
    let timer = 0;
    let liked = false;
    const bars = slides.map(() => el('span', { class: 'st-bar' }, el('span', { class: 'st-fill' })));
    const stage = el('div', { class: 'st-stage' });
    const heart = el('button', { class: 'st-icon-btn', type: 'button', 'aria-label': '좋아요', 'aria-pressed': 'false', onclick: () => {
      liked = !liked;
      heart.setAttribute('aria-pressed', String(liked));
    } }, svgIcon('M12 21s-7-4.5-9.5-9A5 5 0 0 1 12 6a5 5 0 0 1 9.5 6c-2.5 4.5-9.5 9-9.5 9z'));
    const close = el('button', { class: 'st-icon-btn', type: 'button', 'aria-label': '닫기', onclick: () => leave() }, svgIcon('M6 6l12 12M18 6L6 18'));
    const view = el('div', { class: 'st-view', role: 'dialog', 'aria-modal': 'true', 'aria-label': `${account}님의 스토리` },
      el('div', { class: 'st-frame' },
        stage,
        el('div', { class: 'st-top' },
          el('div', { class: 'st-bars' }, bars),
          el('div', { class: 'st-user' },
            el('span', { class: 'st-avatar', 'aria-hidden': 'true', text: initial }),
            el('span', { class: 'st-who' },
              el('span', {}, el('b', { text: account }), block.ago ? el('span', { class: 'st-ago', text: ctx.text(block.ago) }) : null),
              el('span', { class: 'st-music' }),
            ),
            close,
          ),
        ),
        el('button', { class: 'st-tap prev', type: 'button', 'aria-label': '이전 장', onclick: () => go(index - 1) }),
        el('button', { class: 'st-tap next', type: 'button', 'aria-label': '다음 장', onclick: () => go(index + 1) }),
      ),
      el('div', { class: 'st-reply' },
        el('span', { class: 'st-reply-box', text: `${account}님에게 답장하기…` }),
        heart,
        el('span', { class: 'st-icon-btn', 'aria-hidden': 'true' }, svgIcon('M22 3L10 14M22 3l-7 19-5-8-8-5z')),
      ),
    );
    const musicLine = view.querySelector('.st-music');

    const onKey = (e) => {
      if (e.key === 'Escape') leave();
      if (e.key === 'ArrowRight') go(index + 1);
      if (e.key === 'ArrowLeft') go(index - 1);
    };

    function show() {
      clearTimeout(timer);
      const s = slides[index];
      bars.forEach((b, i) => { b.className = `st-bar${i < index ? ' done' : i === index ? ' now' : ''}${ctx.reduceMotion ? ' still' : ''}`; });
      musicLine.replaceChildren(...(s.music ? [el('span', { class: 'st-eq', 'aria-hidden': 'true' }, el('i'), el('i'), el('i')), ctx.text(s.music)] : []));
      const pollHere = s.poll && options.length;
      stage.className = `st-stage sb-${s.backdrop ?? 'night'}`;
      stage.setAttribute('role', 'img');
      stage.setAttribute('aria-label', s.alt ? `사진: ${ctx.text(s.alt)}` : '사진');
      stage.replaceChildren(...[
        el('span', { class: 'st-rain', 'aria-hidden': 'true' }),
        s.text ? el('p', { class: 'st-text', text: ctx.text(s.text) }) : null,
        s.small ? el('p', { class: 'st-small', text: ctx.text(s.small) }) : null,
        s.location ? el('span', { class: 'st-sticker st-location', text: ctx.text(s.location) }) : null,
        s.tag ? el('span', { class: 'st-sticker st-mention', text: `@${s.tag === 'me' ? me : ctx.text(s.tag)}` }) : null,
        pollHere ? pollSticker() : null,
      ].filter(Boolean));
      // 투표가 있는 장은 투표할 때까지 멈춤. 그 밖에는 5초 뒤 다음 장 (연출 효과를 끄면 직접 넘김)
      if (!ctx.reduceMotion && !(pollHere && !voted && !replay)) timer = window.setTimeout(() => go(index + 1), SLIDE_MS);
    }

    function pollSticker() {
      const done = voted || replay;
      const picked = done ? (Number.isInteger(ctx.chosen) ? ctx.chosen : pickedIndex) : -1;
      const share = (i) => (i === picked ? 64 : Math.round(36 / Math.max(1, options.length - 1)));
      return el('div', { class: 'st-poll' },
        block.poll.question ? el('p', { class: 'st-poll-q', text: ctx.text(block.poll.question) }) : null,
        el('div', { class: 'st-poll-options' }, options.map((o, i) => el('button', {
          type: 'button', class: i === picked ? 'picked' : '', disabled: done ? true : undefined,
          vars: done ? { '--share': `${share(i)}%` } : undefined,
          onclick: () => vote(i),
        }, el('span', { text: ctx.text(o.text) }), done ? el('span', { class: 'st-pct', text: `${share(i)}%` }) : null))),
      );
    }

    let pickedIndex = -1;
    function vote(i) {
      if (voted) return;
      voted = true;
      pickedIndex = i;
      show();
      status.textContent = `투표: ${ctx.text(options[i].text)}`;
      window.setTimeout(() => {
        leave();
        ctx.onChoose?.(i);
      }, ctx.reduceMotion ? 300 : 1100);
    }

    function go(next) {
      if (next < 0) next = 0;
      // 투표 전에는 투표 장을 지나갈 수 없음 (닫기 단추로는 나갈 수 있음)
      if (options.length && !voted && !replay && slides[index].poll && next > index) return;
      if (next >= slides.length) return leave();
      index = next;
      show();
    }

    function leave() {
      clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
      view.remove();
      if (!ctx.authorPreview) document.body.classList.remove('no-scroll');
      openButton.focus({ preventScroll: true });
      if (options.length && !voted && !replay) {
        status.textContent = '투표하려면 눌러서 다시 열어요';
        return;
      }
      card.dataset.seen = '1';
      if (!options.length && !replay) {
        status.textContent = '스토리를 봤어요';
        finishWatching();
      }
    }

    if (!ctx.authorPreview) document.body.classList.add('no-scroll');
    ctx.stage.append(view);
    document.addEventListener('keydown', onKey);
    show();
    close.focus({ preventScroll: true });
  }
}

function svgIcon(d) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '24');
  svg.setAttribute('height', '24');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d);
  svg.append(p);
  return svg;
}
