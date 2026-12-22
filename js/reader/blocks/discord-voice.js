import { fillRich, typeRich } from '../styled-text.js?v=ppr1';
const h=(tag,options={},children=[])=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(options)){if(k==='class')n.className=v;else if(k==='text')n.textContent=v;else n.setAttribute(k,v);}n.append(...children);return n;};
const svgPaths={
 speaker:'<path d="M2 9h4l5-4v14l-5-4H2z"/><path d="M15 8a5 5 0 0 1 0 8m3-11a9 9 0 0 1 0 14"/>',
 mic:'<rect x="9" y="2.5" width="6" height="13" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V22m-4 0h8"/>',
 muted:'<path d="M3 3l18 18M9 8V5.5a3 3 0 1 1 6 0V13m-9.5-2a6.5 6.5 0 0 0 10.4 5.2M12 18v4m-4 0h8"/>',
 headset:'<path d="M3 14v-3a9 9 0 0 1 18 0v3"/><rect x="3" y="12" width="4" height="8" rx="2"/><rect x="17" y="12" width="4" height="8" rx="2"/>',
 screen:'<rect x="2.5" y="3.5" width="19" height="14" rx="2"/><path d="M8 21h8m-4-3.5V21"/>',
 phone:'<path d="M3 12a16 16 0 0 1 18 0l.5 4.5-4.9.8-1.7-3a11 11 0 0 0-5.8 0l-1.7 3-4.9-.8Z"/>'
};
const icon=(name)=>{const el=document.createElementNS('http://www.w3.org/2000/svg','svg');el.setAttribute('viewBox','0 0 24 24');el.setAttribute('aria-hidden','true');el.setAttribute('fill','none');el.setAttribute('stroke','currentColor');el.setAttribute('stroke-width','1.7');el.setAttribute('stroke-linecap','round');el.setAttribute('stroke-linejoin','round');el.innerHTML=svgPaths[name];return el;};
const button=(label,opts={},kids=[])=>h('button',{type:'button',...opts,...(label?{text:label}:{})},kids);
export function drawDiscordVoice(block,ctx){
 const instant=Boolean(ctx.instant), readAll=Boolean(ctx.readAll)&&!instant;
 let deafen=false,dead=false,playing,cueAudio;
 const byId=new Map(block.members.map(m=>[m.id,m]));
 const isDistant=(i)=>block.lines[i]?.cue;
 const suspense=(i)=>Boolean(block.lines[i]?.pauseWork);
 const me=block.members.find(m=>['me','self','mine'].includes(m.id)||m.name==='나')??block.members.at(-1);
 let muted,sharing=false,ended,idx,clockAt,elapsed,autoT,tickT,sfxT,tileRefs=new Map(),rows=[];
 const tileWrap=h('div',{class:'dvc-tiles','data-count':block.members.length});
 const timeEl=h('span',{class:'dvc-timer'});const status=h('span',{class:'dvc-status',role:'status'});
 const channel=h('div',{class:'dvc-channel-group'},[icon('speaker'),h('span',{class:'dvc-channel-title',text:ctx.text(block.channelName),title:block.channelName}),h('span',{class:'dvc-server-badge',text:ctx.text(block.serverName),title:block.serverName})]);
 const head=h('header',{class:'dvc-voice-top'},[channel,status,timeEl]);
 const feed=h('div',{class:'dvc-scroll-feed',role:'log','aria-label':'지금까지 나온 통화 대사',tabindex:'0'});
 const progress=h('span',{class:'dvc-progress'});
 const replay=button('↺ 처음부터',{class:'dvc-replay'});const next=button('탭해서 다음 대사 ▸',{class:'dvc-next'});
 const feedBox=h('section',{class:'dvc-feed-box'},[h('div',{class:'dvc-feed-head'},[h('span',{text:'통화 내용'}),progress,replay]),feed,next]);
 const mic=button('',{class:'dvc-control'});const phones=button('',{class:'dvc-control'});const share=button('',{class:'dvc-control','aria-label':'화면 공유 연출','aria-pressed':'false'},[icon('screen')]);
 const leave=button('',{class:'dvc-leave'});
 const shareText=h('p',{class:'dvc-share-state',text:'화면 공유 중 · 연출',hidden:''});
 const dock=h('div',{class:'dvc-dock'},[h('div',{class:'dvc-dock-left'},[mic,phones,share]),leave]);
 ctx.append(h('section',{class:'dvc-voice-card b-discord-voice'+(instant?' dv-instant':''),'aria-label':'디스코드 음성 통화'},[head,tileWrap,shareText,h('div',{class:'dvc-feed-wrap'},[feedBox]),dock]));
 for(const m of block.members){
  const a=h('div',{class:'dvc-avatar',text:m.icon});a.style.backgroundColor=m.color;
  const b=h('span',{class:'dvc-mute-badge',text:'🔇',title:'음소거 중',hidden:''});
  const e=h('div',{class:'dvc-equalizer','aria-hidden':'true',hidden:''},Array.from({length:3},()=>h('i')));
  const node=h('div',{class:'dvc-tile','data-member-id':m.id},[e,b,a,h('span',{class:'dvc-member-name',text:ctx.text(m.name),title:m.name})]);tileWrap.append(node);tileRefs.set(m.id,{node,b,e});
 }
 const tStr=()=>String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(elapsed%60).padStart(2,'0');
 function clock(){if(!ended) elapsed=block.initialSeconds+Math.floor((performance.now()-clockAt)/1000);timeEl.textContent=tStr();}
 function quiet(){clearTimeout(sfxT);playing?.stop();playing=null;}
 const canPlay=()=> !dead&&!readAll&&!instant&&!ended&&!deafen&&!suspense(idx)&&!document.hidden;
 function setSound(){
  quiet(); if(block.workSounds===false||!canPlay()||ctx.authorPreview||ctx.reduceMotion)return;
  sfxT=setTimeout(()=>{if(!canPlay())return;setSound();playing=ctx.deskCallSound?.(Math.random()>.43?'keyboard':'mouse',canPlay);},2900+Math.random()*4100);
 }
 function paint(){
  const l=block.lines[idx], active=!instant&&!readAll&&!ended&&l&&!muted.get(l.memberId)?l.memberId:null;
  for(const [id,{node,b,e}] of tileRefs){node.classList.toggle('dvc-speaking',id===active);b.hidden=!muted.get(id);e.hidden=id!==active;}
  rows.forEach(({node,flag},i)=>{const current=!ended&&i===idx;node.classList.toggle('dvc-active',current);flag.hidden=!current||active===null;});
  progress.textContent=(idx+1)+' / '+block.lines.length;
  replay.hidden=instant||readAll||ended;
  phones.disabled=instant||ended;
  leave.hidden=instant||ended;
  next.hidden=instant||(!readAll&&block.playMode!=='tap')||ended;
  next.textContent=idx>=block.lines.length-1?'통화 마치기':'탭해서 다음 대사 ▸';
  status.classList.toggle('dvc-ended',ended);status.textContent=ended?'연결 끊김':'음성 연결됨';
  mic.setAttribute('aria-pressed',String(Boolean(muted.get(me.id))));mic.setAttribute('aria-label',muted.get(me.id)?'마이크 켜기':'마이크 음소거');mic.title=mic.getAttribute('aria-label');mic.replaceChildren(icon(muted.get(me.id)?'muted':'mic'));
  phones.setAttribute('aria-pressed',String(deafen));phones.setAttribute('aria-label',deafen?'헤드셋 소리 켜기':'헤드셋 소리 끄기');phones.title=phones.getAttribute('aria-label');phones.replaceChildren(icon('headset'));
  share.setAttribute('aria-pressed',String(sharing&&!ended));shareText.hidden=!sharing||ended;share.disabled=instant||ended;mic.disabled=ended;
  leave.classList.toggle('dvc-reconnect',ended);leave.replaceChildren(icon('phone'),document.createTextNode(ended?'다시 연결':'나가기'));
 }
 function addLine(play=true){
  const line=block.lines[idx],m=byId.get(line.memberId)??block.members[0];
  const mini=h('div',{class:'dvc-mini',text:m.icon});mini.style.backgroundColor=m.color;
  const flag=h('span',{class:'dvc-speaking-label',text:'말하는 중',hidden:''});
  const typers=[];const words=fillRich(h('p'),line.text,ctx.text,play&&!instant&&!readAll&&!ctx.reduceMotion?typers:undefined);
  const node=h('div',{class:'dvc-line'},[mini,h('div',{},[h('div',{},[h('span',{class:'dvc-line-name',text:ctx.text(m.name)}),flag]),...(isDistant(idx)?[h('small',{class:'dvc-delivery-cue',text:ctx.text(line.cue)})]:[]),words])]);rows.push({node,flag});feed.append(node);
  if(typers.length)typeRich(typers,ctx);
  if(play&&!instant&&!readAll&&line.cueSound){cueAudio?.stop?.();cueAudio=ctx.deskCallCue?.(line.cueSound,()=>!dead&&!ended&&!deafen);}
  if(line.cueAfter)feed.append(h('div',{class:'dvc-quiet-cue',text:ctx.text(line.cueAfter)}));
 }
 function bottom(){if(!instant&&!readAll)feed.scrollTop=feed.scrollHeight;}
 function schedule(){clearTimeout(autoT);if(!dead&&!instant&&!readAll&&!ended&&block.playMode==='auto')autoT=setTimeout(()=>idx<block.lines.length-1?advance():end(),block.lines[idx].delay*1000);}
 function advance(){if(dead||ended||idx>=block.lines.length-1)return;const wasQuiet=suspense(idx);idx++;if(suspense(idx))quiet();else if(wasQuiet)setSound();addLine();paint();bottom();schedule();}
 function end(commit=true){if(ended||dead)return;
  // Leaving skips wait time, not authored dialogue or plot cues.
  if(commit)while(idx<block.lines.length-1){idx++;addLine(false);}
  clock();ended=true;clearTimeout(autoT);clearInterval(tickT);quiet();cueAudio?.stop?.();paint();feed.append(h('div',{class:'dvc-ended-line',text:'통화가 종료되었습니다 · '+tStr()}));bottom();if(commit)ctx.onChoose?.(0);}
 function start(){
  clearTimeout(autoT);clearInterval(tickT);quiet();cueAudio?.stop?.(); muted=new Map(block.members.map(m=>[m.id,m.muted]));sharing=false;ended=false;idx=0;rows=[];feed.replaceChildren();clockAt=performance.now();elapsed=block.initialSeconds;clock();addLine();paint();bottom();if(!instant&&!readAll){tickT=setInterval(clock,1000);schedule();setSound();}
 }
 const interact=(button,fn)=>button.addEventListener('click',e=>{e.stopPropagation();if(dead||instant)return;ctx.awakenDeskCall?.(e);fn();});
 interact(replay,start);interact(next,()=>idx>=block.lines.length-1?end():advance());interact(leave,end);
 interact(mic,()=>{muted.set(me.id,!muted.get(me.id));paint();});
 interact(phones,()=>{deafen=!deafen;if(deafen)cueAudio?.stop?.();paint();setSound();});
 interact(share,()=>{sharing=!sharing;paint();});
 docWatch();
 start();
 if(instant||readAll){while(idx<block.lines.length-1){idx++;addLine(false);}if(instant){end(false);return 0;}paint();feed.scrollTop=0;}
 return 1;
 function docWatch(){
   if(instant)return;
   const hidden=()=>{if(document.hidden){quiet();cueAudio?.stop?.();}else setSound();};
   document.addEventListener('visibilitychange',hidden);
   ctx.onDispose?.(()=>{dead=true;clearTimeout(autoT);clearInterval(tickT);quiet();cueAudio?.stop?.();document.removeEventListener('visibilitychange',hidden);});
 }
}
