import { styleBubble, fillEditable, richMarkup } from '../write/style-bubble.js?v=ppr1';
const colors = ['#5865f2','#eb459e','#23a55a','#f0b232','#ed4245','#3b82f6'];
const icons = ['🎧','🐱','🦊','🌙','⚡','🎮'];
const delays = [1.5,2.2,3,4];
const glyph = { mic:'<path d="M12 2a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3Zm-7 9a7 7 0 0 0 14 0M12 18v4m-3 0h6"/>', off:'<path d="m3 3 18 18M9 9v2a3 3 0 0 0 5 2m1-4V5a3 3 0 0 0-6 0m-4 6a7 7 0 0 0 11 6m3-6a7 7 0 0 1-.4 2.3M12 18v4m-3 0h6"/>', sound:'<path d="M3 9v6h4l5 4V5L7 9H3m13 0a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>', end:'<path d="M3 14v3h4v-4c3-2 7-2 10 0v4h4v-3c0-6-18-6-18 0Z"/>' };
function svg(k){return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+glyph[k]+'</svg>';}
const esc = v => String(v ?? '').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function editable(key,text,hint,row=''){return '<span contenteditable="plaintext-only" class="dv-editable" spellcheck="false" role="textbox" aria-label="'+hint+'" data-edit="'+key+'" data-id="'+esc(row)+'" data-placeholder="'+hint+'">'+esc(text)+'</span>';}
const keyOf = prefix => prefix+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
function safeColor(x){return /^#[0-9a-f]{6}$/i.test(x||'')?x:colors[0];}
const mountedEditors = new WeakMap();
export function mountDiscordVoiceEditor(root,data,onChange,{showTemplate=false,rich=false}={}){
  mountedEditors.get(root)?.abort();
  const events=new AbortController();
  mountedEditors.set(root,events);
  const listen=(name,fn)=>root.addEventListener(name,fn,{signal:events.signal});
  const same=(a,b)=>String(a)===String(b);
  let layout = 'discord';
  let selected = data.members[0]?.id;
  root.classList.add('dv-editor');
  // rich: 대사를 드래그해 고르면 글 꾸미기 풍선 (떨림·타자·글자색…) — 원고에는 {{글꾸: …}}로
  const bubble=rich?styleBubble(root,{field:'.dv-rich',onChange:(n,markup)=>{const l=data.lines.find(x=>same(x.id,n.dataset.id));if(l){l.text=markup;publish();}}}):null;
  if(rich) root.classList.add('dv-rich-on');
  const memberFor = id => data.members.find(m=>same(m.id,id)) || data.members[0];
  function normalize(){
    if (!data.members.length) data.members.push({id:keyOf('member'),name:'참가자 1',icon:icons[0],color:colors[0],muted:false});
    if (!data.lines.length) data.lines.push({id:keyOf('line'),memberId:data.members[0].id,text:'',delay:2.2});
    data.lines.forEach(l=>{if(!data.members.some(m=>m.id===l.memberId))l.memberId=data.members[0].id;});
    if(!data.members.some(m=>same(m.id,selected))) selected=data.members[0].id;
  }
  function publish(){ onChange?.(data); }
  // CSP(style-src 'self'): 색은 style 속성 대신 setProperty로
  function paintColors(){for(const n of root.querySelectorAll('[data-css-member-color]'))n.style.setProperty('--member-color',n.dataset.cssMemberColor);for(const n of root.querySelectorAll('[data-css-swatch]'))n.style.setProperty('--swatch',n.dataset.cssSwatch);for(const n of root.querySelectorAll('[data-css-bg]'))n.style.setProperty('background',n.dataset.cssBg);}
  function render(){renderBody();paintColors();if(!bubble)return;for(const n of root.querySelectorAll('.dv-rich')){const l=data.lines.find(x=>same(x.id,n.dataset.id));fillEditable(n,l?.text||'');}root.append(bubble.node);bubble.reset();}
  function renderBody(){
    normalize();
    const person=memberFor(selected);
    const template=!showTemplate?'':'<div class="dv-template"><label for="dv-format">양식 고르기</label><select id="dv-format"><option value="general"'+(layout==='general'?' selected':'')+'>일반 전화</option><option value="discord"'+(layout==='discord'?' selected':'')+'>디스코드 통화</option></select></div>';
    if(layout==='general'){
      root.innerHTML=template+'<div class="dv-general"><span class="dv-section-label">기존 양식</span><strong>일반 전화</strong><p>이 시안에서는 디스코드 통화 편집만 체험할 수 있어요. 양식을 되돌리면 작성 중인 내용이 남아 있어요.</p></div>';
      return;
    }
    root.innerHTML=template+
      '<div class="dvc-voice-card dv-edit-card">'+
        '<div class="dvc-voice-top"><div class="dvc-channel-group"><span class="dv-channel-icon">'+svg('sound')+'</span><div><div class="dvc-channel-title">'+editable('channelName',data.channelName,'채널 이름')+'</div><div class="dvc-server-badge">'+editable('serverName',data.serverName,'서버 이름')+'</div></div></div><span class="dvc-status"><i></i> 편집 중</span></div>'+
        '<div class="dvc-tiles">'+data.members.map(m=>'<div class="dvc-tile dv-edit-tile" data-css-member-color="'+safeColor(m.color)+'"><span class="dvc-avatar" data-css-bg="'+safeColor(m.color)+'">'+esc(m.icon)+'</span><span class="dvc-member-name">'+editable('name',m.name,'참가자 이름',m.id)+'</span><span class="dvc-mute-badge" aria-label="'+(m.muted?'음소거 상태':'마이크 켜짐')+'">'+svg(m.muted?'off':'mic')+'</span></div>').join('')+'</div>'+
        '<div class="dvc-feed-wrap"><div class="dvc-feed-box"><div class="dvc-feed-head"><span>통화 내용</span><span>'+data.lines.length+'줄</span></div><div class="dv-lines">'+data.lines.map((line,i)=>{const m=memberFor(line.memberId);return '<div class="dv-line" data-line="'+esc(line.id)+'"><button type="button" class="dv-speaker" data-action="speaker" data-css-member-color="'+safeColor(m.color)+'" title="다음 참가자로 바꾸기"><i></i>'+esc(m.name||'참가자')+' <span aria-hidden="true">↻</span></button>'+(rich?'<span contenteditable="true" class="dv-editable dv-rich" spellcheck="false" role="textbox" aria-label="대사 입력 · 드래그하면 글 꾸미기" data-edit="text" data-id="'+esc(line.id)+'" data-placeholder="대사 입력"></span>':editable('text',line.text,'대사 입력',line.id))+'<button type="button" class="dv-delay" data-action="delay" aria-label="대사 '+(i+1)+' 시간 '+line.delay+'초, 바꾸기">'+Number(line.delay).toFixed(1)+'초</button><button type="button" class="dv-remove" data-action="remove-line" aria-label="대사 '+(i+1)+' 삭제"'+(data.lines.length===1?' disabled':'')+'>×</button></div>';}).join('')+'</div><button type="button" class="dv-add-line" data-action="add-line">＋ 대사 추가</button></div></div>'+
      '</div>'+
      '<section class="dv-tools"><header><div><span class="dv-section-label">편집 옵션</span><h2>통화 설정</h2></div><span class="dv-extra">독자 화면에는 보이지 않아요</span></header>'+
      '<div class="dv-play"><span>대사 재생</span><div class="dv-segment" role="group" aria-label="대사 재생">'+[['tap','탭으로 진행'],['auto','자동 재생']].map(([k,label])=>'<button type="button" data-action="mode" data-value="'+k+'" aria-pressed="'+(data.playMode===k)+'">'+label+'</button>').join('')+'</div></div>'+
      '<label class="dv-seconds">표시할 통화 시간 <span><input type="number" min="0" max="359999" inputmode="numeric" id="dv-seconds" value="'+esc(data.initialSeconds||0)+'"> 초부터</span></label>'+
      '<div class="dv-play"><span>키보드 · 마우스 작업음</span><button type="button" data-action="work-sound" aria-pressed="'+(data.workSounds!==false)+'">'+(data.workSounds===false?'꺼짐':'켜짐')+'</button></div>'+
      '<div class="dv-members-label"><strong>참가자</strong><span>'+data.members.length+' / 4</span></div><div class="dv-members">'+data.members.map(m=>'<button type="button" data-action="select-member" data-value="'+esc(m.id)+'" aria-pressed="'+(same(m.id,selected))+'"><i data-css-bg="'+safeColor(m.color)+'">'+esc(m.icon)+'</i>'+esc(m.name||'참가자')+'</button>').join('')+'<button type="button" data-action="add-member"'+(data.members.length===4?' disabled':'')+'>＋ 추가</button></div>'+
      '<div class="dv-person"><div><span>아이콘</span><div class="dv-icons">'+icons.map(k=>'<button type="button" data-action="icon" data-value="'+esc(k)+'" aria-pressed="'+(k===person.icon)+'">'+esc(k)+'</button>').join('')+'</div></div><div><span>컬러</span><div class="dv-swatches">'+colors.map((k,i)=>'<button type="button" data-action="color" data-value="'+k+'" aria-label="색상 '+(i+1)+'" aria-pressed="'+(k===person.color)+'" data-css-swatch="'+k+'"></button>').join('')+'</div></div><footer><button type="button" data-action="mute" aria-pressed="'+person.muted+'">'+svg(person.muted?'off':'mic')+' 시작 시 '+(person.muted?'음소거':'마이크 켜짐')+'</button><button type="button" data-action="remove-member"'+(data.members.length===1?' disabled':'')+'>참가자 삭제</button></footer></div></section>';
  }
  listen('change',e=>{
    if(e.target.id==='dv-format'){layout=e.target.value;render();root.querySelector('#dv-format').focus(); }
    if(e.target.id==='dv-seconds'){data.initialSeconds=Math.max(0,Math.min(359999,Math.round(Number(e.target.value)||0)));e.target.value=data.initialSeconds;publish();}
  });
  listen('input',e=>{
    const field=e.target.closest('[data-edit]'); if(!field)return;
    const {edit,id}=field.dataset;
    const content=field.classList.contains('dv-rich')?richMarkup(field,true):field.textContent;
    if(edit==='text'){const l=data.lines.find(x=>same(x.id,id));if(l)l.text=content;}
    else if(edit==='name'){const m=memberFor(id);if(m)m.name=content;}
    else data[edit]=content;
    publish();
  });
  listen('focusout',e=>{
    if(e.target.dataset.edit!=='name')return;
    const id=e.target.dataset.id, m=memberFor(id), text=m.name||'참가자';
    for(const b of root.querySelectorAll('[data-action=select-member]')){
      if(b.dataset.value===id)b.lastChild.textContent=text;
    }
    for(const line of root.querySelectorAll('.dv-line')){
      if(data.lines.find(x=>same(x.id,line.dataset.line))?.memberId!=null && same(data.lines.find(x=>same(x.id,line.dataset.line))?.memberId,id)){
        line.querySelector('.dv-speaker').childNodes[1].textContent=text+' ';
      }
    }
  });
  listen('keydown',e=>{
    if(e.key==='Enter' && !e.isComposing && e.target.matches('[data-edit]')){e.preventDefault();e.target.blur();}
  });
  listen('paste',e=>{
    if(!e.target.matches('[data-edit]'))return;
    e.preventDefault();
    const t=e.clipboardData?.getData('text/plain').replace(/\r?\n/g,' ')||'';
    if(t) document.execCommand('insertText',false,t);
  });
  listen('click',e=>{
    const b=e.target.closest('[data-action]'); if(!b || !root.contains(b))return;
    const {action,value}=b.dataset;
    const row=b.closest('[data-line]');
    const line=data.lines.find(x=>same(x.id,row?.dataset.line));
    const p=memberFor(selected);
    let focusFor;
    switch(action){
      case 'speaker':line.memberId=data.members[(data.members.findIndex(m=>m.id===line.memberId)+1)%data.members.length].id;break;
      case 'delay':line.delay=delays[(delays.indexOf(Number(line.delay))+1)%delays.length];break;
      case 'remove-line':if(data.lines.length>1)data.lines=data.lines.filter(x=>x.id!==line.id);break;
      case 'add-line':{const id=keyOf('line');data.lines.push({id,memberId:selected,text:'',delay:2.2});focusFor=()=>root.querySelector('[data-edit=text][data-id="'+id+'"]');break;}
      case 'work-sound':if(data.workSounds===false)delete data.workSounds;else data.workSounds=false;break;
      case 'mode':data.playMode=value;break;
      case 'select-member':selected=value;break;
      case 'add-member':if(data.members.length<4){selected=keyOf('member');const i=data.members.length; data.members.push({id:selected,name:'참가자 '+(i+1),color:colors[i],icon:icons[i],muted:false});focusFor=()=>root.querySelector('[data-edit=name][data-id="'+selected+'"]');}break;
      case 'icon':p.icon=value;break;
      case 'color':p.color=value;break;
      case 'mute':p.muted=!p.muted;break;
      case 'remove-member':if(data.members.length>1)data.members=data.members.filter(x=>!same(x.id,selected));break;
      default:return;
    }
    normalize();render();
    (focusFor?.()||[...root.querySelectorAll('[data-action="'+action+'"]')].find(el=>el.dataset.value===value && el.closest('[data-line]')?.dataset.line===row?.dataset.line))?.focus();
    if(action!=='select-member')publish();
  });
  render();
  return ()=>{events.abort();bubble?.dispose();};
}
