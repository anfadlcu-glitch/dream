import { makeStoryVnRing } from '../story-vn-ring.js?v=1';
import { el } from '../dom.js';
import { normalizeStoryVn, STUDIO_BG } from '../../engine/story-vn.js?v=2';
import { validateImageAsset } from '../../engine/image-assets.js?v=storyvn1';

export function drawStoryVn(block, ctx) {
  const { config: c, scenes } = normalizeStoryVn({ ...block });
  const [aw, ah] = c.ratio.split('/');
  const live = !ctx.instant && typeof ctx.onChoose === 'function';
  let ended = !live;
  let index = Number.isInteger(ctx.storyVnScene) && scenes[ctx.storyVnScene] ? ctx.storyVnScene : 0;
  let generation = 0;
  const frame = el('div', { class:'vn-frame', vars:{'--vn-ratio':aw+' / '+ah} });
  const bg = el('img', { class:'vn-bg', alt:'', hidden:true, 'aria-hidden':'true' });
  const light = el('div', { class:'vn-light','aria-hidden':'true' });
  const dim = el('div', { class:'vn-dim','aria-hidden':'true' });
  const box = el('div', { class:'vn-box'+(c.boxColor==='light'?' vn-light-box':''),
    vars:{'--vn-width':c.width+'%','--vn-opacity':c.opacity/100,'--vn-blur':c.blur+'px'} });
  let ring = null;
  const speaker = el('p', { class:'vn-speaker' });
  const content = el('p', { class:'vn-text' });
  const choices = el('div', { class:'vn-options' });
  const counter = el('span', { class:'vn-count' });
  const finish = el('button', { type:'button',class:'vn-exit',text:'본문 이어 읽기',hidden:!live });
  const asset = id => id === STUDIO_BG ? STUDIO_BG : Object.hasOwn(ctx.story?.assets ?? {},id) ? validateImageAsset(ctx.story.assets[id])?.data : '';
  const safeText = v => ctx.text?.(v) ?? v;
  function complete(event) {
    event?.stopPropagation();
    if (ended) return;
    ended = true;
    finish.hidden = true;
    light.classList.remove('vn-flicker');
    choices.replaceChildren();
    ring?.setInactive();
    ctx.onChoose(0,{storyVnScene:index});
  }
  finish.addEventListener('click',complete);
  function paint(moveFocus = false) {
    const s = scenes[index];
    const ticket = ++generation;
    const src = asset(s.bgSrc);
    if (src) { if (bg.getAttribute('src') !== src) bg.setAttribute('src', src); bg.hidden = false; }
    else { bg.removeAttribute('src'); bg.hidden = true; }
    bg.style.filter = s.light.on ? `brightness(${s.light.brightness}%) saturate(${s.light.saturation}%)` : 'none';
    const color = s.light.color;
    const rgb = [1,3,5].map(i=>parseInt(color.slice(i,i+2),16)).join(',');
    light.style.background = `radial-gradient(ellipse at 54% 30%, rgba(${rgb},${s.light.glow/100}), transparent 70%)`;
    light.style.opacity = s.light.on ? '1' : '0';
    light.classList.toggle('vn-flicker', s.light.on && s.light.flicker && !ended && !ctx.reduceMotion);
    dim.style.opacity = String(c.dim/100);
    box.hidden = s.type === 'ring';
    ring?.node.remove();
    ring = null;
    counter.textContent = `S${index+1} / S${scenes.length}`;
    if (box.hidden) {
      ring = makeStoryVnRing(s,{
        text:safeText, active:!ended, reduceMotion:ctx.reduceMotion,
        onConnect:target => {
          if (ended || ticket!==generation) return;
          index = target;
          paint(true);
        },
        onReject:event => {
          if (!ended && ticket===generation) ctx.playStoryVnReject?.(event);
        },
      });
      frame.append(ring.node);
      if (moveFocus) ring.focus();
      return;
    }
    speaker.textContent = safeText(s.speaker);
    speaker.hidden = !s.speaker;
    content.textContent = safeText(s.text);
    content.hidden = !s.text;
    content.classList.toggle('vn-italic', s.italicAll);
    choices.replaceChildren(...(ended ? [] : s.choices.map((opt,i) => el('button', {
      type:'button',text:safeText(opt.label.trim() || `선택지 ${i+1}`),onclick:event=>{
        event.stopPropagation();
        if (ended || ticket!==generation) return;
        index = opt.target;
        paint(true);
      },
    }))));
    box.style.setProperty('--vn-x',s.posX+'%');
    box.style.setProperty('--vn-y',s.posY+'%');
    if (moveFocus) {
      box.scrollTop = 0;
      if (content.hidden && speaker.hidden) (choices.querySelector('button') ?? finish).focus({preventScroll:true});
      else (content.hidden ? speaker : content).focus({preventScroll:true});
    }
  }
  content.tabIndex = speaker.tabIndex = -1;
  box.append(speaker,content,choices);
  frame.append(bg,light,dim,box);
  const root = el('section',{ class:'b-story-vn', 'aria-label':'스토리형 블럭' },frame,
    el('div',{ class:'vn-footer' },counter,finish));
  // Clamp the rendered center against actual box edges independently of author coordinates.
  const clampBox = () => {
    const half = box.offsetHeight / 2 + 6;
    box.style.setProperty('--vn-half',half+'px');
    box.style.setProperty('--vn-half-x',(box.offsetWidth / 2 + 6)+'px');
  };
  paint();
  ctx.append(root);
  clampBox();
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(clampBox);
    ro.observe(box);
    ctx.onDispose?.(()=>ro.disconnect());
  }
  ctx.onDispose?.(()=>{ended=true;ring?.setInactive();});
  return 1;
}
