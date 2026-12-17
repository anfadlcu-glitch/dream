// Native DREAM visual-novel scene form; static markup only, authored content uses DOM text nodes.
import { makeStoryVnRing } from '../../reader/story-vn-ring.js?v=1';
import { STORY_VN_REJECT_MSG } from '../../engine/story-vn.js?v=2';

const MARKUP = `<header class="top"><div class="top-inner"><div class="identity"><h1>스토리형 블럭</h1></div><div class="actions"><button id="mode" class="btn" type="button">👁 미리보기 모드</button></div></div></header>
<main id="workspace">
<section class="stage-pane" aria-label="스토리 무대">
<div class="strip" id="strip"><span class="help">✏️ 글을 눌러 바로 수정 · 상단 바를 드래그해 이동</span><span id="coords" class="coords"></span></div>
<div class="dsb"><div id="story-stage" class="dsb-stage" aria-label="현재 씬">
<img id="stage-bg" class="dsb-img" alt="" hidden><div id="stage-light-layer" class="dsb-light" aria-hidden="true"></div><div id="stage-dim" class="dsb-dim" aria-hidden="true"></div>
<div id="draggable-box" class="dsb-box">
<div id="drag-handle" class="drag-handle" tabindex="0" role="group" aria-label="글박스 이동, 방향키 지원"><span>⋮⋮ 여기를 잡고 이동</span><span class="mono" id="scene-badge"></span></div>
<div id="stage-content" class="dsb-content"><p id="speaker" class="dsb-speaker" data-placeholder="화자 또는 장면 이름"></p><p id="narrative" class="dsb-body" data-placeholder="여기에 지문이나 대사를 써 주세요"></p><div id="stage-choices" class="dsb-choices"></div></div>
</div>
</div></div>
<nav id="scene-nav" class="scene-nav" aria-label="씬 편집 탐색"><button id="prev" type="button" class="btn">◀ 이전 씬</button><div id="scene-tabs" class="scene-tabs"></div><button id="next" type="button" class="btn">다음 씬 ▶</button><button id="add-scene" type="button" class="btn">+ 새 씬</button></nav>
<div id="preview-nav" class="scene-nav" hidden><button id="restart" type="button" class="btn">↺ 처음부터</button></div>
</section>
<aside id="controls" class="controls" aria-label="씬 설정">
<section class="panel"><div class="panel-head"><h2>1. 뒷배경 이미지</h2><span class="muted-badge">현재 씬 개별 적용</span></div>
<div class="fields"><div class="row upload-row"><label class="btn file-btn">📁 이 씬 배경 올리기<input id="file" type="file" accept="image/png,image/jpeg,image/webp,image/avif"></label><button id="copy-background" type="button" class="btn">모든 씬에 복사</button></div><label class="field-label">프레임 비율 (전체 공통)<select id="ratio"><option value="3/4">3:4 (세로/손그림)</option><option value="4/5">4:5 (카드형)</option><option value="1/1">1:1 (정사각형)</option><option value="16/9">16:9 (가로/유씨노벨)</option></select></label></div></section>
<section class="panel light-panel"><div class="panel-head"><h2>2. 조명 (현재 씬 전용)</h2><button id="light-toggle" class="btn" type="button"></button></div>
<fieldset id="lighting" class="fields" aria-label="조명 설정"><div id="lighting-ranges" class="fields"></div><div class="row swatches"><label for="light-color" class="field-label">빛 색깔</label><input id="light-color" type="color"><div id="swatches" class="swatches"></div></div><label class="check"><input id="flicker" type="checkbox"> ⚡ 깜빡임 기믹 (고장 난 형광등/비상등 연출)</label></fieldset>
</section>
<section class="panel"><div class="panel-head"><h2>3. 글박스 투명도 &amp; 위치</h2><span class="muted-badge">위치는 씬별</span></div><div id="box-ranges" class="fields"></div><div class="positions" id="positions" style="margin-top:11px"><span class="field-label">빠른 위치</span></div></section>
<section class="panel"><div class="panel-head"><h2>4. 씬 옵션 &amp; 선택지</h2><button id="delete-scene" class="btn danger" type="button">씬 삭제</button></div>
<div class="fields"><label class="field-label">씬 유형<select id="scene-type"><option value="">일반 씬</option><option value="ring">전화 착신</option></select></label><label id="reject-field" class="field-label" hidden>거절 경고 문구<input id="reject-msg" type="text" maxlength="240" placeholder="허가되지 않은 행동입니다."></label><p id="ring-tip" class="help" hidden>무대에서 발신 정보를 편집하고 첫 번째 선택지의 이동 씬을 지정하세요. 착신 화면에서는 문구가 ‘통화 연결’로 표시돼요.</p><label class="check"><input id="italic" type="checkbox"> 이 씬 본문 전체를 기울임 지문 스타일로 표시</label><div class="row choice-head"><span class="field-label">선택지 목록</span><button id="add-choice" class="btn" type="button">+ 선택지 추가</button></div><div id="choice-list" class="fields"></div></div>
</section>
</aside>
</main>
<div id="toast" class="toast" role="status" aria-live="polite" hidden></div>
`;
const STYLE = `
.dsb,.dsb *{box-sizing:border-box}
.dsb{font:inherit;margin:0 auto;width:100%;max-width:520px;color:#f8fafc;text-align:left}
.dsb-stage{isolation:isolate;position:relative;overflow:hidden;width:100%;aspect-ratio:var(--dsb-ratio,3/4);border:1px solid #ffffff26;border-radius:18px;background:radial-gradient(ellipse at 30% 20%,#263341 0%,#16202c 38%,#080c13 90%);box-shadow:0 24px 64px #0006}
.dsb-img,.dsb-light,.dsb-dim{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;transition:filter .35s,opacity .35s,background .35s}
.dsb-img{object-fit:cover;object-position:center;display:block}
.dsb [hidden]{display:none!important}
.dsb-light{background:radial-gradient(ellipse at 40% 26%,var(--glow,transparent),transparent 72%)}
.dsb-dim{background:rgba(0,0,0,var(--dsb-dim,.12))}
.dsb-box{position:absolute;left:clamp(var(--dsb-half-w),var(--dsb-x),calc(100% - var(--dsb-half-w)));top:clamp(var(--dsb-half-h,0px),var(--dsb-y),calc(100% - var(--dsb-half-h,0px)));transform:translate(-50%,-50%);width:var(--dsb-width);max-height:94%;display:flex;flex-direction:column;border:1px solid #fff4;border-radius:14px;background:rgba(10,12,16,var(--dsb-alpha,.68));backdrop-filter:blur(var(--dsb-blur,8px));box-shadow:0 12px 40px #0004;transition:left .23s,top .23s,background .23s;overflow:hidden;color:#fff}
.dsb-box.is-light{background:rgba(250,247,240,var(--dsb-alpha,.68));color:#111827;border-color:#39352b45}
.dsb-content{min-height:0;overflow:auto;padding:clamp(10px,3.4vw,20px);overscroll-behavior:contain;scrollbar-width:thin}
.dsb-speaker{margin:0 0 .6em;font-family:inherit;font-size:.75rem;font-weight:800;line-height:1.35;letter-spacing:.04em;color:#fcd477;white-space:pre-wrap;overflow-wrap:anywhere}
.is-light .dsb-speaker{color:#723e05}
.dsb-body{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.67;font-size:.94rem;font-weight:500}
.dsb-choices{display:grid;gap:7px;margin-top:13px}
.dsb-choices:empty{display:none}
.dsb-choice{width:100%;display:block;border:1px solid #fff3;border-radius:8px;background:#9b815126;color:inherit;text-align:left;padding:8px 10px;font:inherit;font-size:.82rem;line-height:1.35;overflow-wrap:anywhere;white-space:pre-wrap;cursor:pointer}
.dsb-choice:hover,.dsb-choice:focus-visible{border-color:#fbbf24;background:#fbbf2432;outline:0}
.is-light .dsb-choice{border-color:#4f442842}
.dsb-flicker{animation:dsbFlicker 3.2s infinite}
@keyframes dsbFlicker{0%,19%,21%,54%,56%,100%{opacity:1}20%,55%{opacity:.18}72%{opacity:.62}74%{opacity:.3}76%{opacity:.95}}
@media(prefers-reduced-motion:reduce){.dsb *{transition:none!important}.dsb-flicker{animation:none}}


*{box-sizing:border-box}:host{display:block;background:#0b0e14;color:#f8fafc;font:14px/1.55 "Noto Sans KR",system-ui,sans-serif;color-scheme:dark}button,input,select{font:inherit}button{cursor:pointer}button:disabled{opacity:.42;cursor:not-allowed}[hidden]{display:none!important}button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid #fbbf24;outline-offset:2px}a{color:#fbbf24}.mono,.badge,.coords,.sceneTab,output{font-family:"IBM Plex Mono","Noto Sans KR",monospace}
header.top{position:sticky;top:0;z-index:5;background:#0f131cf5;backdrop-filter:blur(12px);border-bottom:1px solid #fff2}
.top-inner{max-width:1152px;margin:auto;padding:12px 20px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.identity,.actions,.row,.scene-nav,.positions,.swatches{display:flex;align-items:center;gap:8px}.identity{flex-wrap:wrap}h1,h2,p{margin:0}h1{font-size:clamp(15px,3.4vw,19px);font-weight:800;letter-spacing:-.04em}.help{color:#94a3b8;font-size:.74rem}.badge{font-size:.68rem;font-weight:600;padding:2px 6px;border-radius:5px;letter-spacing:.08em;color:#201403;background:#fbbf24}
.btn{padding:7px 11px;border-radius:8px;border:1px solid #ffffff26;background:#171d29;color:#e9eef6;font-size:.77rem;font-weight:700;white-space:nowrap;min-height:36px}.btn:not(:disabled):hover{border-color:#fbbf24;background:#252537}.btn.primary,.btn.active{background:#fbbf24;color:#251804;border-color:#fbbf24}.btn.primary:hover,.btn.active:hover{background:#f5b041;color:#251804}
main{max-width:1152px;margin:auto;padding:22px 20px 48px;display:grid;grid-template-columns:minmax(0,1fr);gap:20px;align-items:start}
@container(min-width:740px){main{grid-template-columns:repeat(12,minmax(0,1fr))}.stage-pane{grid-column:span 7}.controls{grid-column:span 5}}
main.previewing{display:block}.stage-pane{width:100%;max-width:566px;margin:auto;min-width:0}.strip{display:flex;justify-content:space-between;gap:6px;margin:0 auto 10px;max-width:520px;align-items:center}.coords{white-space:nowrap;color:#f8d18a;font-size:.73rem}.scene-nav{justify-content:center;margin:13px auto 0;flex-wrap:wrap;max-width:520px}.scene-tabs{display:flex;overflow:auto;min-width:0;gap:5px;max-width:100%;scrollbar-width:thin}.sceneTab{min-width:34px;padding-inline:7px}.controls{display:grid;gap:12px;min-width:0}
.panel{margin:0;border:1px solid #ffffff26;background:#151a24;border-radius:12px;padding:13px 14px;min-width:0}.panel.light-panel{border-color:#fbbf244d}.panel h2{font-size:.94rem;font-weight:800;margin:0}.panel-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:7px;margin-bottom:10px}
.muted-badge{font-size:.66rem;color:#cbd5e1;background:#0d1118;border:1px solid #fff2;border-radius:40px;padding:3px 7px;white-space:nowrap}.fields{display:grid;gap:9px}.range-row{display:grid;gap:3px}.range-row span{display:flex;justify-content:space-between;gap:8px}.range-row output{color:#fbd682}.field-label,.range-row,label.check{font-size:.76rem;color:#cbd5e1;font-weight:600}input[type=range]{margin:0;accent-color:#fbbf24;width:100%;min-height:20px}input[type=text],select{width:100%;min-height:36px;border:1px solid #ffffff26;border-radius:7px;background:#0d1118;color:#f8fafc;padding:7px 9px;font-size:.78rem}input[type=checkbox]{accent-color:#fbbf24;min-width:16px;min-height:16px}.disabled-light{opacity:.45;pointer-events:none}.upload-row,.swatches,.positions{flex-wrap:wrap}input[type=color]{width:35px;height:32px;border:1px solid #ffffff26;border-radius:8px;background:#0d1118;padding:3px;cursor:pointer}.swatch{width:24px;height:24px;border:1px solid #fff9;border-radius:50%}label.check{display:flex;align-items:center;gap:7px}fieldset{border:0;padding:0;margin:0;min-width:0}.choice-head{justify-content:space-between;margin:4px 0}.choice-row{display:grid;grid-template-columns:minmax(0,1fr) 84px 34px;gap:5px;align-items:center}.choice-row .btn{padding-inline:5px}.danger{color:#fda4af;background:transparent}.file-btn{display:inline-flex;align-items:center;cursor:pointer}.file-btn:focus-within{outline:2px solid #fbbf24;outline-offset:2px}.file-btn input{position:absolute;width:1px;height:1px;overflow:hidden;opacity:0}.drag-handle{display:flex;justify-content:space-between;align-items:center;gap:6px;background:#111827d9;color:#fff;flex:none;cursor:grab;touch-action:none;user-select:none;font-size:.69rem;padding:6px 9px}.drag-handle:active{cursor:grabbing}.dsb-box.dragging{outline:2px dashed #fbbf24;outline-offset:-2px;transition:none}
[contenteditable]{min-height:1.4em;border-radius:8px;cursor:text}.dsb [contenteditable]:hover{outline:1px dashed #fbbf24;background:#fbbf2415}.dsb [contenteditable]:focus{outline:1.5px solid #fbbf24;background:#fbbf2417}.dsb [contenteditable]:empty:before{content:attr(data-placeholder);opacity:.6;pointer-events:none}.inline-choice{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px;align-items:center}
.jump{color:#ffe097;background:#2b2015;border:1px solid #f5b04155;border-radius:7px;padding:3px 5px;font-size:.64rem;white-space:nowrap;min-height:32px}
.toast{position:sticky;z-index:9;bottom:6px;width:max-content;margin:0 auto;max-width:calc(100% - 24px);padding:10px 14px;border-radius:10px;background:#202738;color:#fff;border:1px solid #ffffff26;box-shadow:0 8px 24px #0009;pointer-events:none;font-size:.82rem}
@media(max-width:520px){.top-inner{padding:9px 12px;gap:7px}.top-inner .help{display:none}main{padding:13px 10px 24px}.strip{padding-inline:4px}.strip .help{font-size:.67rem}.coords{font-size:.64rem}.scene-nav{gap:5px}.scene-nav .btn{font-size:.69rem;min-height:35px;padding-inline:7px}.actions .btn{font-size:.72rem;padding-inline:8px}.panel{padding:12px}}

:host{container-type:inline-size;border-radius:12px;overflow:hidden} header.top{position:relative}.top-inner{padding:10px 12px}.stage-pane{max-width:560px} main{padding:11px 10px 16px} .previewing{padding-bottom:14px}
`;

export function mountStoryVnEditor(container, block, onChange, options={}) {
  const host=document.createElement('div');
  const shadow=host.attachShadow({mode:'open'});
  shadow.innerHTML=MARKUP;
  const style=document.createElement('style');
  style.textContent=STYLE;
  const ringStyle=document.createElement('link');
  ringStyle.rel='stylesheet';
  ringStyle.href=new URL('../../../css/story-vn-ring.css?v=1',import.meta.url).href;
  shadow.prepend(style,ringStyle);container.append(host);
  const $ = id => shadow.getElementById(id);
  const make = (tag, cls='', text) => { const n=document.createElement(tag); if(cls)n.className=cls; if(text!==undefined)n.textContent=text; return n; };
  const presets=[['따뜻한 스탠드','#f5b041'],['붉은 비상등','#ef4444'],['차가운 새벽','#38bdf8'],['형광등 초록','#a3e635'],['몽환적인 보라','#c084fc']];
  const data=structuredClone(block);
  const emit=()=>onChange?.(structuredClone(data));
  const maxScenes=options.maxScenes??12,maxChoices=options.maxChoices??8;
  let active=0, editBeforePreview=0, isPreview=false, toastTimer, drag=null, ringPreview=null;
  const scene=()=>data.scenes[active];
  const stage=$('story-stage'), box=$('draggable-box'), img=$('stage-bg'), lightLayer=$('stage-light-layer'), speaker=$('speaker'), body=$('narrative');
  const inline=[], side=[], sliders=[];
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  function toast(text){const n=$('toast');n.textContent=text;n.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>n.hidden=true,2500);}
  function editable(el,onEdit,single=false){
   el.setAttribute('contenteditable','plaintext-only'); if(el.contentEditable!=='plaintext-only')el.contentEditable='true'; el.setAttribute('role','textbox'); el.setAttribute('aria-multiline',String(!single)); el.spellcheck=false;
   el.oninput=()=>onEdit(single?el.textContent:el.innerText.replace(/\r\n/g,'\n'));
   el.onkeydown=e=>{if(single&&e.key==='Enter'&&!e.isComposing){e.preventDefault();el.blur();}};
   el.onpaste=e=>{if(el.contentEditable==='plaintext-only'&&!single)return;e.preventDefault();const v=(e.clipboardData?.getData('text/plain')||'').replace(/\r\n/g,'\n');document.execCommand('insertText',false,single?v.replace(/\n/g,' '):v);};
  }
  function disableEditing(el){el.removeAttribute('contenteditable');el.removeAttribute('role');el.removeAttribute('aria-multiline');el.oninput=el.onkeydown=el.onpaste=null;}
  function button(text,fn,cls='btn'){const b=make('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;}
  function styleScene(s,settings,nodes){
   const {stage,box,img,light}=nodes;
   const color=s.light.color, c=color.match(/^#[0-9a-f]{6}$/i)?color:'#f5b041';
   const rgb=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)).join(',');
   const url=options.imageSource?.(s.bgSrc) ?? s.bgSrc;
   const studioImage=['assets/story-vn/radio-booth.svg','./assets/story-vn/radio-booth.svg'].includes(url);
   const publicImage=studioImage||typeof url==='string'&&/^(?:https?:\/\/|blob:|data:image\/(?:png|jpeg|webp|avif);base64,)/i.test(url);
   img.hidden=!publicImage;
   if(!img.hidden&&img.getAttribute('src')!==url)img.setAttribute('src',url);
   if(img.hidden&&img.hasAttribute('src'))img.removeAttribute('src');
   img.style.filter=s.light.on?'brightness('+s.light.brightness+'%) saturate('+s.light.saturation+'%)':'none';
   light.style.setProperty('--glow','rgba('+rgb+','+(s.light.glow/100)+')');
   light.style.opacity=s.light.on?'1':'0';
   light.classList.toggle('dsb-flicker',s.light.on&&s.light.flicker);
   stage.style.setProperty('--dsb-ratio',settings.ratio);
   stage.style.setProperty('--dsb-dim',String(settings.dim/100));
   box.style.setProperty('--dsb-width',settings.width+'%');
   box.style.setProperty('--dsb-half-w',(settings.width/2+.35)+'%');
   box.style.setProperty('--dsb-x',s.posX+'%');
   box.style.setProperty('--dsb-y',s.posY+'%');
   box.style.setProperty('--dsb-alpha',String(settings.opacity/100));
   box.style.setProperty('--dsb-blur',settings.blur+'px');
   box.classList.toggle('is-light',settings.boxColor==='light');
  }
  img.addEventListener('error',()=>{img.hidden=true;});
  function sizeBox(){box.style.setProperty('--dsb-half-h',(box.offsetHeight/2+2)+'px');}
  const resize=typeof ResizeObserver==='function'?new ResizeObserver(sizeBox):null;resize?.observe(box);
  function applyLook(){styleScene(scene(),data.config,{stage,box,img,light:lightLayer});sizeBox();$('coords').textContent='X: '+Math.round(scene().posX)+'% · Y: '+Math.round(scene().posY)+'%';}
  function go(i,focus=false){shadow.activeElement?.blur();active=clamp(i,0,data.scenes.length-1);render();if(focus){if(ringPreview)ringPreview.focus();else{$('stage-content').tabIndex=-1;$('stage-content').focus({preventScroll:true});}}}
  function render(){
   const s=scene(), settings=data.config;
   const isRing=s.type==='ring';
   ringPreview?.node.remove();
   ringPreview=null;
   box.hidden=isPreview&&isRing;
   if(box.hidden){
    ringPreview=makeStoryVnRing(s,{onConnect:target=>go(target,true)});
    stage.append(ringPreview.node);
   }
   $('scene-type').value=isRing?'ring':'';
   $('reject-field').hidden=$('ring-tip').hidden=!isRing;
   $('reject-msg').value=s.rejectMsg || '';
   $('controls').hidden=$('strip').hidden=$('scene-nav').hidden=$('drag-handle').hidden=isPreview;
   $('preview-nav').hidden=!isPreview;
   $('workspace').classList.toggle('previewing',isPreview);
   $('mode').textContent=isPreview?'✏️ 편집 모드로':'👁 미리보기 모드'; $('mode').setAttribute('aria-pressed',String(isPreview));
   $('scene-badge').textContent='S'+(active+1)+' / S'+data.scenes.length;
   if(shadow.activeElement!==speaker)speaker.textContent=s.speaker;
   if(shadow.activeElement!==body)body.textContent=s.text;
   body.style.fontStyle=s.italicAll?'italic':'normal';
   speaker.hidden=isPreview&&!s.speaker;
   if(isPreview){disableEditing(speaker);disableEditing(body);}
   else{editable(speaker,v=>{s.speaker=v;emit();},true);editable(body,v=>{s.text=v;emit();});}
   inline.length=0;side.length=0;
   const stageChoices=$('stage-choices'), choiceList=$('choice-list'); stageChoices.replaceChildren();choiceList.replaceChildren();
   s.choices.forEach((c,i)=>{
    if(isPreview){if(!isRing)stageChoices.append(button(c.label||'다음 장면',()=>go(c.target,true),'dsb-choice'));return;}
    const label=make('div','dsb-choice',c.label);label.dataset.placeholder='선택지 문구';label.setAttribute('aria-label','선택지 '+(i+1)+' 문구');inline[i]=label;
    editable(label,v=>{c.label=v;if(side[i]&&shadow.activeElement!==side[i])side[i].value=v;emit();},true);
    const jump=button('S'+(c.target+1)+'로 이동 →',()=>go(c.target),'jump');
    const row=make('div','inline-choice');row.append(label,jump);stageChoices.append(row);
    const field=make('input');field.type='text';field.value=c.label;field.setAttribute('aria-label','선택지 '+(i+1)+' 문구 입력');side[i]=field;
    field.oninput=()=>{c.label=field.value;if(shadow.activeElement!==label)label.textContent=field.value;emit();};
    const target=make('select');target.setAttribute('aria-label','선택지 '+(i+1)+' 이동할 씬');
    data.scenes.forEach((_,n)=>{const o=make('option','','→ S'+(n+1));o.value=n;target.append(o);});
    target.value=c.target; target.onchange=()=>{c.target=Number(target.value);jump.textContent='S'+(c.target+1)+'로 이동 →';emit();};
    const del=button('✕',()=>{s.choices.splice(i,1);emit();render();$('add-choice').focus();},'btn danger');del.setAttribute('aria-label','선택지 '+(i+1)+' 삭제');
    const choiceRow=make('div','choice-row');choiceRow.append(field,target,del);choiceList.append(choiceRow);
   });
   if(!isPreview){
    const tabs=$('scene-tabs');tabs.replaceChildren(...data.scenes.map((_,i)=>{const b=button('S'+(i+1),()=>go(i),'btn sceneTab'+(i===active?' active':''));b.setAttribute('aria-current',i===active?'step':'false');b.setAttribute('aria-label','씬 '+(i+1));return b;}));
    $('prev').disabled=active===0;$('next').disabled=active===data.scenes.length-1;
    $('add-scene').disabled=data.scenes.length>=maxScenes;$('add-choice').disabled=s.choices.length>=maxChoices;$('delete-scene').disabled=data.scenes.length<=1; $('copy-background').disabled=data.scenes.length<=1;
    $('ratio').value=settings.ratio;$('italic').checked=s.italicAll;$('light-color').value=s.light.color;$('flicker').checked=s.light.flicker;
    $('light-toggle').textContent=s.light.on?'💡 ON':'⚫ OFF';$('light-toggle').setAttribute('aria-pressed',String(s.light.on));$('lighting').disabled=!s.light.on;$('lighting').classList.toggle('disabled-light',!s.light.on);
    $('box-theme').textContent=settings.boxColor==='light'?'박스: 라이트':'박스: 다크';$('box-theme').setAttribute('aria-pressed',String(settings.boxColor==='light'));
    sliders.forEach(({input,value,get,unit})=>{input.value=get();value.textContent=get()+unit;});
   }
   applyLook();$('stage-content').scrollTop=0;
  }
  function slider(target,id,label,min,max,unit,get,set){
   const f=make('label','range-row'), head=make('span'), text=make('b','',label), value=make('output'), input=make('input');
   input.type='range';input.id=id;input.min=min;input.max=max;input.step='1';input.setAttribute('aria-label',label);value.htmlFor=id;
   input.oninput=()=>{const v=Number(input.value);set(v);value.textContent=v+unit;applyLook();emit();};
   head.append(text,value);f.append(head,input);$(target).append(f);sliders.push({input,value,get,unit});
  }
  [['brightness','조도(밝기)',20,140],['saturation','채도',0,220],['glow','빛 세기',0,75]].forEach(([id,label,min,max])=>slider('lighting-ranges','slider-'+id,label,min,max,'%',()=>scene().light[id],v=>scene().light[id]=v));
  slider('lighting-ranges','slider-dim','배경 어둡게 (전체 공통)',0,80,'%',()=>data.config.dim,v=>data.config.dim=v);
  [['opacity','불투명도',0,100,'%'],['width','박스 너비',45,96,'%'],['blur','배경 블러',0,20,'px']].forEach(([id,label,min,max,unit])=>slider('box-ranges','slider-'+id,label,min,max,unit,()=>data.config[id],v=>data.config[id]=v));
  presets.forEach(([name,color])=>{const b=button('',()=>{scene().light.color=color;$('light-color').value=color;applyLook();emit();},'swatch');b.title=name;b.setAttribute('aria-label',name);b.style.background=color;$('swatches').append(b);});
  [['상단',24],['중앙',52],['하단',76]].forEach(([name,y])=>$('positions').append(button(name,()=>{scene().posX=50;scene().posY=y;applyLook();emit();})));
  const theme=button('박스: 다크',()=>{data.config.boxColor=data.config.boxColor==='light'?'dark':'light';emit();render();});theme.id='box-theme';$('positions').append(theme);
  $('mode').onclick=()=>{if(!isPreview)editBeforePreview=active;isPreview=!isPreview;go(isPreview?active:editBeforePreview);};
  $('restart').onclick=()=>go(0,true);
  $('prev').onclick=()=>go(active-1);$('next').onclick=()=>go(active+1);
  $('add-scene').onclick=()=>{if(data.scenes.length>=maxScenes)return;const s=scene();data.scenes.push({speaker:'',text:'',italicAll:false,bgSrc:s.bgSrc,light:{...s.light},posX:s.posX,posY:s.posY,choices:[]});emit();go(data.scenes.length-1);speaker.focus();};
  $('delete-scene').onclick=()=>{if(data.scenes.length<2)return;const removed=active;data.scenes.splice(removed,1);data.scenes.forEach(s=>s.choices.forEach(c=>{c.target=c.target===removed?0:c.target>removed?c.target-1:c.target;if(c.target>=data.scenes.length)c.target=0;}));emit();go(removed);toast('씬을 삭제했어요. 삭제된 씬으로 향하던 선택지는 S1로 연결돼요.');};
  $('add-choice').onclick=()=>{if(scene().choices.length>=maxChoices)return;scene().choices.push({label:'',target:Math.min(active+1,data.scenes.length-1)});emit();render();side.at(-1)?.focus();};
  $('scene-type').onchange=e=>{
    const s=scene();
    if(e.target.value==='ring'){
     s.type='ring';
     s.rejectMsg ||= STORY_VN_REJECT_MSG;
     if(!s.choices.length)s.choices.push({label:'통화 연결',target:Math.min(active+1,data.scenes.length-1)});
    }else{delete s.type;delete s.rejectMsg;}
    emit();render();
  };
  $('reject-msg').oninput=e=>{scene().rejectMsg=e.target.value;emit();};
  $('italic').onchange=e=>{scene().italicAll=e.target.checked;body.style.fontStyle=e.target.checked?'italic':'normal';emit();};
  $('ratio').onchange=e=>{data.config.ratio=e.target.value;applyLook();emit();};
  $('light-toggle').onclick=()=>{scene().light.on=!scene().light.on;emit();render();};
  $('light-color').oninput=e=>{scene().light.color=e.target.value;applyLook();emit();};
  $('flicker').onchange=e=>{scene().light.flicker=e.target.checked;applyLook();emit();};
  $('copy-background').onclick=()=>{const src=scene().bgSrc;data.scenes.forEach(s=>s.bgSrc=src);emit();toast('현재 배경을 모든 씬에 복사했어요.');};
  $('file').onchange=async e=>{
   const f=e.target.files[0];e.target.value='';if(!f)return;
   if(f.type && !/^image\/(?:png|jpeg|webp|avif)$/.test(f.type))return toast('PNG, JPG, WebP 또는 AVIF 이미지로 올려 주세요.');
   if(!options.addImage)return toast('이 화면에서는 이미지를 올릴 수 없어요.');
   if(f.size>18_000_000)return toast('18MB 이하 이미지를 선택해 주세요.');
   const target=scene();
   try{
    const ref=await options.addImage(f);
    if(typeof ref!=='string'||!/^img-[a-z0-9_-]+$/i.test(ref))throw Error();
    const preview=options.imageSource?.(ref) ?? ref;
    if(typeof preview!=='string'||!(/^(?:https?:\/\/|blob:|data:image\/(?:png|jpeg|webp|avif);base64,)/i.test(preview)))throw Error();
    await new Promise((resolve,reject)=>{const image=new Image();image.onload=resolve;image.onerror=reject;image.src=preview;});
    if(!host.isConnected||!data.scenes.includes(target))return;
    target.bgSrc=ref;emit();if(scene()===target)applyLook();toast('선택한 씬에 배경을 넣었어요.');
   }catch(e){toast(e?.message || '이미지를 불러오지 못했어요.');}
  };
  const handle=$('drag-handle');
  handle.addEventListener('pointerdown',e=>{if(e.button!==0||isPreview)return;e.preventDefault();const r=stage.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,posX:scene().posX,posY:scene().posY,w:r.width,h:r.height};handle.setPointerCapture(e.pointerId);box.classList.add('dragging');});
  handle.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;scene().posX=clamp(drag.posX+(e.clientX-drag.x)*100/drag.w,10,90);scene().posY=clamp(drag.posY+(e.clientY-drag.y)*100/drag.h,10,90);applyLook();});
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(ev,e=>{if(!drag||e.pointerId!==drag.id)return;drag=null;box.classList.remove('dragging');emit();});
  handle.addEventListener('keydown',e=>{const keys={ArrowLeft:[-2,0],ArrowRight:[2,0],ArrowUp:[0,-2],ArrowDown:[0,2]};if(!Object.hasOwn(keys,e.key))return;const d=keys[e.key];e.preventDefault();scene().posX=clamp(scene().posX+d[0],10,90);scene().posY=clamp(scene().posY+d[1],10,90);applyLook();emit();});
  speaker.setAttribute('aria-label','화자 또는 장면 이름');
  body.setAttribute('aria-label','장면 본문');
  render();
  const observer = typeof MutationObserver === 'function' ? new MutationObserver(() => { if (!host.isConnected) release(); }) : null;
  observer?.observe(document.body, { childList:true, subtree:true });
  function release(){ observer?.disconnect();resize?.disconnect();clearTimeout(toastTimer); }
  return { node:host, destroy(){ release();host.remove(); } };
}
