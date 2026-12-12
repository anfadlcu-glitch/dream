/**
 * 노래 재생 화면 (실제 소리는 없음): 제목·가수, 재생 막대, 가사 몇 줄
 * { type: 'music', title, artist?, lines: ['가사 한 줄', ...] }
 */
import { el } from '../dom.js';
import { youtubeClip } from '../../engine/youtube-music.js';
import { paper3dOk, frameOf, clipOf, play3d } from '../gl/paper3d.js?v=p3i';
import { turntable } from '../gl/props3d-c.js?v=fate1';

const playing = new WeakMap();
const label = '▶ 한 소절 같이 듣기';
const stamp = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;

export function stopYouTubeMusic(stage) {
  playing.get(stage)?.();
}

export function drawYouTubeMusic(block, ctx, clip) {
  let iframe;
  const status = el('p', { class: 'mu-clip-status', role: 'status', hidden: true });
  function explain(text) {
    status.textContent = text;
    status.hidden = !text;
  }
  function stop() {
    if (!iframe) return;
    iframe.remove();
    iframe = null;
    toggle.textContent = label;
    toggle.setAttribute('aria-expanded', 'false');
    player.hidden = true;
    document.removeEventListener('securitypolicyviolation', blocked);
    if (playing.get(ctx.stage) === stop) playing.delete(ctx.stage);
  }
  function blocked(event) {
    if (!iframe || !/^frame-src/.test(event.effectiveDirective ?? '')
        || !/^https:\/\/www\.youtube-nocookie\.com(?:[/:]|$)/.test(event.blockedURI ?? '')) return;
    stop();
    explain('여기서 재생할 수 없어요. 아래 링크로 들을 수 있어요.');
  }
  function play(event) {
    if (!event.isTrusted) return;
    if (iframe) { stop(); return; }
    if (ctx.isSoundMuted?.()) {
      explain('효과음이 꺼져 있어요. 읽기 설정에서 소리를 켜거나 유튜브에서 열 수 있어요.');
      return;
    }
    stopYouTubeMusic(ctx.stage);
    explain('');
    document.addEventListener('securitypolicyviolation', blocked);
    iframe = el('iframe', {
      src: clip.embedUrl,
      title: `${ctx.text(block.title || '한 소절')} · 유튜브`,
      allow: 'autoplay; encrypted-media; picture-in-picture',
      referrerpolicy: 'strict-origin-when-cross-origin',
      allowfullscreen: true,
    });
    iframe.addEventListener('error', () => {
      stop();
      explain('여기서 재생할 수 없어요. 아래 링크로 들을 수 있어요.');
    }, { once:true });
    if (ctx.stage) playing.set(ctx.stage, stop);
    player.replaceChildren(iframe);
    player.hidden = false;
    toggle.textContent = '재생 닫기';
    toggle.setAttribute('aria-expanded', 'true');
    ctx.scroll?.();
  }
  const player = el('div', { class: 'mu-clip-player', hidden: true });
  const toggle = el('button', { type:'button', class:'mu-clip-toggle', text:label, 'aria-expanded':'false', onclick:play });
  const fallback = el('a', {
    class:'mu-clip-link', text:'유튜브에서 열기', href:clip.watchUrl, target:'_blank',
    rel:'noopener noreferrer',
  });
  ctx.append(el('section', { class:'b-music mu-clip', 'aria-label':'이어폰 나눠 끼기' },
    el('span', { class:'mu-clip-label', text:'이어폰 나눠 끼기' }),
    el('strong', { class:'mu-clip-title', text:ctx.text(block.title || '제목 없는 노래') }),
    el('span', { class:'mu-clip-time', text:`${stamp(clip.startSec)} – ${stamp(clip.endSec)}` }),
    toggle, player, status, fallback));
}


export function drawMusic(block, ctx) {
  const clip = youtubeClip(block.youtubeUrl, block.startSec, block.endSec);
  if (clip) return drawYouTubeMusic(block, ctx, clip);
  const lines = (Array.isArray(block.lines) ? block.lines : []).filter((l) => String(l ?? '').trim());
  // 3D 턴테이블 자리 (못 쓰면 숨겨지고 원래 빙글 도는 원판)
  const deck = el('div', { class: 'mu-deck', 'aria-hidden': 'true' });
  const box = el('section', { class: `b-music${ctx.instant || ctx.reduceMotion ? '' : ' enter playing'}`, 'aria-label': '노래' },
    deck,
    el('div', { class: 'mu-top' },
      el('span', { class: 'mu-disc', 'aria-hidden': 'true', text: '♪' }),
      el('div', {},
        el('strong', { class: 'mu-title', text: ctx.text(block.title || '제목 없는 노래') }),
        block.artist ? el('small', { class: 'mu-artist', text: ctx.text(block.artist) }) : null,
      ),
    ),
    el('span', { class: 'mu-bar', 'aria-hidden': 'true' }, el('span', { class: 'mu-fill' })),
    lines.length ? el('div', { class: 'mu-lyrics' }, lines.map((l) => el('p', { text: ctx.text(l) }))) : null,
  );
  ctx.append(box);
  if (paper3dOk(ctx)) {
    box.classList.add('mu-3d');
    const gl = play3d(turntable({ deck, title: ctx.text(block.title || ''), state: { at: performance.now() } }),
      frameOf(deck, { l: 20, r: 20, t: 20, b: 30 }, clipOf(ctx)), () => box.classList.remove('mu-3d'));
    if (!gl) box.classList.remove('mu-3d');
  }
}
