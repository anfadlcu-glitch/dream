/**
 * 게임 방송: 위는 방송 화면(LIVE·시청자 수·장면·스트리머 자막·후원 팝업), 아래는 실시간으로 올라가는 채팅
 *   { type: 'live', channel, title, game, viewers, mood, input?, items: [{ from, text } | { screen } | { streamer } | { donate, from, amount, text } | { poll }], poll? }
 *
 * - 작가가 쓴 줄이 순서대로 나오고, 사이사이 분위기(웃김·공포·흥분·평온)에 맞는 군중 채팅이 저절로 섞여요
 * - 후원: 방송 화면에 크게 뜨고 채팅에도 강조돼요
 * - 투표: 채팅 투표에서 고른 보기가 선택지예요 ([선택했다면: 보기]로 이어져요). 고를 때까지 이야기가 멈춰요
 * - 채팅 입력(켜기): 독자도 채팅을 칠 수 있어요. 이 화면에서만 보이고 어디에도 저장하지 않아요
 * - 실제 방송 사이트 이름·로고는 넣지 않은 가상의 방송 화면이에요
 */
import { el } from '../dom.js';
import { applyPaint } from '../block-paint.js?v=ntc1';

const CROWD = {
  fun: ['ㅋㅋㅋㅋㅋㅋ', 'ㅋㅋㅋㅋㅋㅋㅋㅋㅋ 아', '개웃기네', 'ㅋㅋ 미쳤다', '방장 폼 미쳤다', 'ㄹㅇㅋㅋ', '아 배아파', 'ㅋㅋㅋㅋ 이게 되네', '클립각', 'ㅋㅋㅋ 레전드', '아니 ㅋㅋㅋ', '숨 쉬어 방장'],
  scary: ['ㄷㄷ', 'ㄷㄷㄷㄷ', '뒤에 뭐 있음', '소리 뭐야', '아 무서워', '헉', '불 켜 불', 'ㅠㅠㅠ', '저기 저기', '심장 떨어질 뻔', '저 문 열지 마', '방금 지나간 거 뭐임'],
  hype: ['가즈아아아', '와!!!!', 'ㄷㄷㄷ 미쳤다', '지렸다', '이걸 잡네', 'GG', '와 소름', '클립 따라', 'ㄱㄱㄱㄱ', '!!!!!!', '레전드 갱신', '방장 손 미쳤다'],
  calm: ['ㅎㅎ', '오 좋다', '브금 좋네', '힐링된다', '하이요~', '오늘도 잘 보고 갑니다', 'ㅎㅇㅎㅇ', '분위기 좋다', 'ㅋㅋ 귀엽', '잔잔하니 좋네', '물 마시고 해요', '오늘 방송 좋다'],
};
const DONATE_CROWD = ['ㄷㄷ 큰손', '후원 감사합니다~', '와 형님', '돈 냄새', '큰손 등장', '읽어줘 읽어줘'];
const REPLY_CROWD = ['ㅋㅋㅋ', 'ㄹㅇ', '222', '그니까', 'ㅇㅈ', '맞말'];
const NICKS = ['고양이밥', '새벽감성', 'ㅇㅇ', '치킨러버', '민트초코', '잠못드는밤', '감자칩', '랜선집사', '지나가던행인', '눈팅중', '라면왕', '별빛', '도토리', '망고빙수', '퇴근하고옴', '오늘도출첵', '귤껍질', '방구석고수'];
/** 군중 채팅 간격(ms): 분위기마다 빠르기가 달라요 */
const PACE = { fun: [260, 900], scary: [500, 1500], hype: [180, 650], calm: [900, 2200] };
const MAX_ROWS = 60;

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const between = ([a, b]) => a + Math.random() * (b - a);
const fmt = (n) => Number(n || 0).toLocaleString('ko-KR');
/** 닉네임마다 정해진 색 (토큰 8가지 중 하나) */
const nickTone = (nick) => { let h = 0; for (const ch of nick) h = (h * 31 + ch.codePointAt(0)) | 0; return Math.abs(h) % 8; };

function svg(d, cls) {
  const ns = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(ns, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  s.setAttribute('class', cls);
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', d);
  s.append(p);
  return s;
}
const EYE = 'M12 5C6.5 5 2.7 9.4 1.5 12c1.2 2.6 5 7 10.5 7s9.3-4.4 10.5-7C21.3 9.4 17.5 5 12 5zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8z';
const COIN = 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 15.9V19h-2v-1.1c-1.6-.3-2.9-1.3-3-3h2c.1.8.8 1.3 2 1.3 1.3 0 1.8-.6 1.8-1.1 0-.6-.4-1-2.2-1.4-2-.5-3.3-1.2-3.3-2.9 0-1.4 1.1-2.4 2.7-2.7V7h2v1.1c1.5.3 2.5 1.3 2.6 2.8h-2c-.1-.7-.6-1.2-1.6-1.2-1.1 0-1.7.5-1.7 1.1 0 .5.4.9 2.2 1.3 2 .5 3.3 1.2 3.3 3 0 1.4-1.1 2.5-2.8 2.8z';
const SEND = 'M3 20l18-8L3 4v6l12 2-12 2z';

export function drawLive(block, ctx) {
  const items = Array.isArray(block.items) ? block.items : [];
  const options = Array.isArray(block.poll?.options) ? block.poll.options : [];
  const mood = CROWD[block.mood] ? block.mood : 'fun';
  const crowdOn = block.crowd !== false; // 군중 채팅: 끄기면 작가가 쓴 채팅만
  const channel = ctx.text(block.channel || '게임 방송');
  const title = ctx.text(block.title || '');
  const me = ctx.character?.('me')?.name || '나';
  let viewersNow = block.viewers || 0;

  const viewers = el('span', { text: fmt(viewersNow) });
  const sceneText = el('p', { class: 'lv-scene' });
  const sub = el('p', { class: 'lv-sub', 'aria-live': 'polite' });
  const donateLayer = el('div', { class: 'lv-donate-layer', 'aria-live': 'polite' });
  const stream = el('div', { class: 'lv-stream', role: 'img', 'aria-label': '방송 화면' },
    el('div', { class: 'lv-scanlines', 'aria-hidden': 'true' }),
    sceneText, sub, donateLayer,
    el('div', { class: 'lv-top' },
      el('span', { class: 'lv-badge', text: 'LIVE' }),
      block.viewers ? el('span', { class: 'lv-eye', 'aria-label': '시청자 수' }, svg(EYE, 'lv-ico'), viewers) : null),
  );
  const info = el('div', { class: 'lv-info' },
    el('span', { class: 'lv-avatar', 'aria-hidden': 'true', text: Array.from(channel)[0] ?? '?' }),
    el('div', { class: 'lv-meta' },
      title ? el('b', { class: 'lv-title', text: title }) : null,
      el('span', { class: 'lv-channel', text: block.game ? `${channel} · ${ctx.text(block.game)}` : channel })),
  );
  const log = el('ol', { class: 'lv-chat', role: 'log', 'aria-label': '실시간 채팅' });
  const pollBox = el('div', { class: 'lv-poll-box' });
  const field = el('input', { class: 'lv-field', type: 'text', maxlength: '60', placeholder: '채팅을 입력하세요', 'aria-label': '채팅 입력', enterkeyhint: 'send' });
  const form = block.input ? el('form', { class: 'lv-form' }, field,
    el('button', { class: 'lv-send', type: 'submit', 'aria-label': '보내기' }, svg(SEND, 'lv-ico'))) : null;
  const card = el('section', { class: `b-live lv-${mood}${ctx.instant ? '' : ' enter'}`, 'aria-label': `${channel} 방송` },
    stream, info,
    el('div', { class: 'lv-chat-wrap' }, el('div', { class: 'lv-chat-head' }, el('span', { text: '채팅' }), el('small', { text: '실시간' })), pollBox, log, form));
  applyPaint(card, 'live', block.paint);
  ctx.append(card);

  function appendChatRow(row, { trim = false, own = false } = {}) {
    const follow = own || log.scrollHeight - log.clientHeight - log.scrollTop <= 12;
    log.append(row);
    if (trim) while (log.children.length > MAX_ROWS) log.firstElementChild.remove();
    // 지난 채팅을 읽는 중이면 새 줄이나 후원이 와도 스크롤을 빼앗지 않아요.
    if (follow) log.scrollTop = log.scrollHeight;
  }

  /** 채팅 한 줄 올리기 */
  function chat(from, text, kind = '', history = false) {
    const row = el('li', { class: `lv-row${kind ? ` ${kind}` : ''}${ctx.instant || history ? '' : ' in'}` },
      kind === 'mine' ? null : el('b', { class: `lv-nick lv-n${nickTone(from)}`, text: from }),
      kind === 'mine' ? el('b', { class: 'lv-nick lv-me', text: me }) : null,
      el('span', { class: 'lv-text', text }));
    appendChatRow(row, { trim: true, own: kind === 'mine' });
    return row;
  }
  function setScene(text) {
    sceneText.classList.remove('show');
    void sceneText.offsetWidth;
    sceneText.textContent = text;
    sceneText.classList.add('show');
  }
  function donateRow(it) {
    const row = el('li', { class: 'lv-row lv-donated' },
      svg(COIN, 'lv-ico lv-coin'),
      el('span', { class: 'lv-text' }, el('b', { text: `${ctx.text(it.from)}님 ${fmt(it.amount)}원 후원` }), it.text ? el('span', { text: ctx.text(it.text) }) : null));
    appendChatRow(row);
  }
  function donatePop(it) {
    const pop = el('div', { class: 'lv-donate' },
      svg(COIN, 'lv-ico lv-coin'),
      el('b', { text: `${ctx.text(it.from)}님이 ${fmt(it.amount)}원 후원!` }),
      it.text ? el('span', { text: ctx.text(it.text) }) : null);
    donateLayer.replaceChildren(pop);
    setTimeout(() => pop.classList.add('out'), 2600);
    setTimeout(() => pop.remove(), 3100);
  }

  // 첫 줄이 화면이 아니면 게임 이름(또는 방송 제목)을 먼저 띄워 둬요
  if (!items[0]?.screen && (block.game || block.title)) setScene(ctx.text(block.game || block.title));

  // 지난 기록·다시 읽기: 한꺼번에 다 보여 줘요
  if (ctx.instant) {
    const lastScene = [...items].reverse().find((it) => it.screen);
    if (lastScene) setScene(ctx.text(lastScene.screen));
    for (const it of items) {
      if (it.from !== undefined && !it.donate) chat(ctx.text(it.from), ctx.text(it.text));
      else if (it.donate) donateRow(it);
      else if (it.streamer) chat(channel, ctx.text(it.streamer), 'lv-host'); // (정적)은 기록에 안 남김
      else if (it.poll && options.length) pollCard(Number.isInteger(ctx.chosen) ? ctx.chosen : -1, true);
    }
    if (form) bindInput();
    return options.length;
  }

  // 이미 오간 채팅은 첫 화면에 그려 두고, 이후 줄만 원래 템포로 재생해요.
  const start = items[0]?.screen !== undefined && items[0].delay === undefined ? 1 : 0;
  let liveStart = 0;
  if (items[start]?.history) {
    if (start) setScene(ctx.text(items[0].screen));
    liveStart = start;
    while (items[liveStart]?.history) {
      const it = items[liveStart++];
      chat(ctx.text(it.from), ctx.text(it.text), '', true);
    }
  }

  // ── 실시간: 군중 채팅이 계속 섞여 올라가요
  let alive = true;
  let crowdTimer = 0;
  const crowd = () => {
    if (!alive || !crowdOn) return;
    chat(pick(NICKS), pick(CROWD[mood]));
    if (Math.random() < 0.3) { viewersNow += Math.round(Math.random() * 6) - 1; viewers.textContent = fmt(Math.max(0, viewersNow)); }
    crowdTimer = window.setTimeout(crowd, ctx.reduceMotion ? 2400 : between(PACE[mood]));
  };
  const stop = () => { alive = false; clearTimeout(crowdTimer); };
  ctx.onDispose?.(stop);
  if (form) bindInput();
  const pause = (ms) => (ctx.reduceMotion ? ctx.wait(Math.min(ms, 300)) : ctx.wait(ms));

  let finish = () => {};
  const finished = new Promise((resolve) => { finish = resolve; });
  run();
  return options.length ? options.length : finished;

  async function run() {
    crowd();
    let voted = -1;
    // 작가가 정한 시간은 탭해도 줄지 않게 자체 시계로 (연출 효과 끄기면 짧게)
    const hold = (ms) => new Promise((done) => setTimeout(done, ctx.reduceMotion || ctx.skipping?.() ? Math.min(ms, 300) : ms));
    const showSub = (text) => { sub.textContent = text; sub.classList.remove('show'); void sub.offsetWidth; sub.classList.add('show'); };
    for (let i = liveStart; i < items.length; i++) {
      if (!card.isConnected) break;
      const it = items[i];
      // (2초)누구: … → 앞 줄에서 2초 뒤에
      if (it.delay) await hold(it.delay);
      if (!card.isConnected) break;
      // 다음 줄에 시간이 정해져 있으면 그 시간만 기다려요 (기본 간격을 더하지 않음)
      const rest = (ms) => (items[i + 1]?.delay ? Promise.resolve() : pause(ms));
      if (it.screen !== undefined) { setScene(ctx.text(it.screen)); await rest(1200); }
      else if (it.streamer !== undefined) {
        const text = ctx.text(it.streamer);
        if (it.ms) {
          // 스트리머: 말 (2초) → 2초 동안 자막 / (정적) (2초) → 2초 동안 말없음
          if (text) showSub(text); else sub.classList.remove('show');
          await hold(it.ms);
          sub.classList.remove('show');
        } else {
          showSub(text);
          await rest(1100 + Array.from(text).length * 55);
        }
      } else if (it.donate) {
        donatePop(it);
        donateRow(it);
        for (let k = 0; k < 2; k++) if (crowdOn) setTimeout(() => alive && chat(pick(NICKS), pick(DONATE_CROWD)), 350 + k * 420);
        await rest(2800);
      } else if (it.poll) {
        if (!options.length) continue;
        voted = await new Promise((resolve) => pollCard(-1, false, resolve));
        await rest(1100);
      } else {
        chat(ctx.text(it.from), ctx.text(it.text));
        // 군중 채팅을 끄면 작가 채팅이 채팅창처럼 촘촘히 올라가요
        await rest(crowdOn ? between(PACE[mood]) + 450 : between([450, 1100]));
      }
    }
    sub.classList.remove('show');
    // 대본이 끝나면 군중 채팅도 잦아들어요
    setTimeout(stop, 2500);
    if (options.length) ctx.onChoose?.(Math.max(0, voted));
    else finish();
  }

  /** 채팅 투표: 고르면 막대가 차오르고, 고른 보기가 선택지가 돼요 */
  function pollCard(picked, done, onVote) {
    const share = (i) => (i === picked ? 58 : Math.round(42 / Math.max(1, options.length - 1)));
    const render = () => el('div', { class: `lv-poll${picked >= 0 ? ' voted' : ''}` },
      el('p', { class: 'lv-poll-q' }, el('small', { text: '채팅 투표' }), el('b', { text: ctx.text(block.poll.question || '투표') })),
      el('div', { class: 'lv-poll-options' }, options.map((o, i) => el('button', {
        type: 'button', class: i === picked ? 'picked' : '', disabled: picked >= 0 || done ? true : undefined,
        vars: picked >= 0 ? { '--share': `${share(i)}%` } : undefined,
        onclick: () => {
          if (picked >= 0) return;
          picked = i;
          pollBox.replaceChildren(render());
          chat(me, ctx.text(o.text), 'mine');
          onVote?.(i);
        },
      }, el('span', { class: 'lv-poll-text', text: ctx.text(o.text) }), picked >= 0 ? el('span', { class: 'lv-pct', text: `${share(i)}%` }) : null))));
    pollBox.replaceChildren(render());
  }

  function bindInput() {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = field.value.trim().slice(0, 60);
      if (!text) return;
      field.value = '';
      chat(me, text, 'mine');
      // 군중이 맞장구쳐요
      if (crowdOn) setTimeout(() => chat(pick(NICKS), pick(REPLY_CROWD)), 600 + Math.random() * 600);
    });
  }
}
