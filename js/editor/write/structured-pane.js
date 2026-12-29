import { createReader } from '../../reader/renderer.js?v=stg16';
import { newGame } from '../../engine/player.js?v=stg16';
import { resolveNames } from '../../engine/names.js';
import { previewBeat, previewSettings, previewStopIndex } from '../preview-effects.js?v=phone-preview1';
import { el, confirmButton } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';
import { blockCard } from '../views/blocks.js?v=stg16';
import { BLOCK_LABELS, newBlock, addScene, removeScene, sceneUsage } from '../model.js?v=stg16';
import { blockSummary } from '../studio.js?v=stg16';
import { hasBackdrop } from '../backdrops.js?v=4';
import { backdropThumb } from '../views/stage-image.js?v=8';

const fields = {
  headline:'제목', title:'제목', label:'이름', text:'내용', body:'본문', content:'내용', name:'이름', comment:'댓글',
  channel:'채널', channelName:'채널', server:'서버', username:'사용자', category:'분류', message:'메시지', line:'대사',
  author:'작성자', viewers:'시청자 수', views:'조회수', room:'대화방', subject:'제목', prompt:'안내',
  messages:'메시지', lines:'대사', comments:'댓글', pages:'페이지', events:'방송 순서', cues:'연출 순서',
  at:'시각', time:'시각', delay:'간격', ms:'시간 (ms)', count:'개수', duration:'노출 시간', price:'가격',
  season:'시즌', verse:'내용', replies:'답글', items:'항목', question:'질문', options:'선택지', subtitle:'작은 글',
  reason:'설명', value:'값', enabled:'사용', tone:'분위기', caption:'자막', screen:'화면',
  kind:'종류', talks:'대화', tweets:'게시글', tag:'말머리', hashtags:'해시태그', likes:'좋아요', reposts:'재게시',
};
const structural = new Set(['type','id','goto','scene','endingId','if','flag','var','effects','character','from',
  'style','withPrevious','over','asset','next','layout','icon','theme','color','speakerId','memberId','quotedId','parent','kind']);

/** Unknown legacy data is retained; show its editable content without making the author write JSON. */
export function savedBlockFields(block, changed) {
  const walk = (target, depth = 0) => Object.entries(target).flatMap(([key, value]) => {
    if (structural.has(key)) return [];
    const label = fields[key] ?? (Array.isArray(target) ? `${Number(key)+1}번째 항목` : key);
    if (value && typeof value === 'object' && depth < 7) {
      const children = walk(value, depth + 1);
      if (!children.length) return [];
      return [el('details', { class:'w-saved-group', open: depth < 2 }, el('summary', { text:label }), ...children)];
    }
    if (value == null || !['string','number','boolean'].includes(typeof value)) return [];
    const type = typeof value;
    const input = type === 'string' ? el(value.length > 35 || /text|body|content|message/.test(key) ? 'textarea' : 'input',
      { 'aria-label':label, rows: 3 }) : el('input', { type: type === 'number' ? 'number' : 'checkbox', 'aria-label':label });
    if (type === 'boolean') input.checked = value;
    else input.value = value;
    input.addEventListener('input', () => {
      if (type === 'number' && (!input.value || !Number.isFinite(input.valueAsNumber))) return;
      target[key] = type === 'number' ? input.valueAsNumber : type === 'boolean' ? input.checked : input.value;
      changed();
    });
    return [el('label', { class:'ed-field' }, el('span', { class:'ed-label', text:label }), input)];
  });
  const inputs = walk(block);
  return inputs.length ? inputs : [el('p', { class:'hint', text:'이 연출에 입력할 내용은 없어요. 미리보기나 순서를 바꿀 수 있어요.' })];
}

export function savedBlockSheet(ctx, sceneId, index, preview) {
  const draft = structuredClone(ctx.story);
  const scene = draft.scenes[sceneId];
  const block = scene?.blocks[index];
  if (!block) return;
  const info = BLOCK_LABELS[block.type]?.label ?? '연출';
  openSheet(`${info} 보며 고치기`, (close) => {
    let dirty = false, selected = index;
    const form = el('div', { class:'w-saved-block-form' });
    const panelCtx = {
      story: draft,
      changed() { dirty = true; },
      refresh() { draw(); },
      selectBlock(next) { selected = next; draw(); },
    };
    const step = (delta) => { selected += delta; draw(); form.scrollIntoView?.({ block: 'nearest' }); };
    const before = el('button',{class:'btn small ghost',type:'button',text:'‹ 앞 블록',onclick:()=>step(-1)});
    const after = el('button',{class:'btn small ghost',type:'button',text:'다음 블록 ›',onclick:()=>step(1)});
    const place = el('span',{class:'hint','aria-live':'polite'});
    const draw = () => {
      form.replaceChildren(scene.blocks[selected]
        ? blockCard(panelCtx, scene, selected, { studio:true, fallbackEditor:(b, changed)=>savedBlockFields(b, changed) })
        : el('p',{class:'hint',text:'이 장면에 남은 블록이 없어요.'}));
      before.disabled = selected <= 0;
      after.disabled = selected >= scene.blocks.length - 1;
      place.textContent = scene.blocks.length ? `${BLOCK_LABELS[scene.blocks[selected].type]?.label ?? "연출"} · ${selected + 1} / ${scene.blocks.length}` : '';
    };
    const finish = () => { close(); if (dirty) ctx.apply(draft); };
    const screen = el('div',{class:'w-preview w-saved-preview',hidden:true});
    let reader, observer;
    const teardown = () => { reader?.destroy(); reader=null; observer?.disconnect(); };
    function show(event) {
      teardown();
      const sample = structuredClone(draft), target = sample.scenes[sceneId], b = target?.blocks[selected];
      if (!b) return;
      sample.start = sceneId;
      delete sample.meta.installmentMode;
      const beat = previewBeat(target.blocks, selected, b, true);
      const endAt = previewStopIndex(target.blocks, selected);
      sample.endings['writer-single-block']={title:'블록 미리보기 끝'};
      target.blocks=[...beat.blocks.slice(0,endAt),{type:'ending',endingId:'writer-single-block'}];
      const game = newGame(sample);
      game.index=beat.first;
      screen.hidden=false;
      screen.dataset.theme=sample.meta.theme ?? 'default';
      reader=createReader({story:sample,game,names:resolveNames(sample,{}),settings:{...previewSettings({},true,true),vibrateOff:true},
        scroller:screen,authorPreview:true,onMenu:()=>{},onEnding:()=>false,actions:{restart:show,title:()=>{}}});
      screen.replaceChildren(reader.root);
      reader.begin(event);
      observer=new MutationObserver(()=>{if(!screen.isConnected)teardown();});
      observer.observe(document.body,{childList:true,subtree:true});
    }
    draw();
    return [
      el('div',{class:'w-saved-preview-tools'},
        el('button',{class:'btn small',type:'button',text:'여기서부터 미리보기',onclick:(event) => {
          finish(); if (scene.blocks[selected]) preview(selected,event);
        }}),
        el('button',{class:'btn small ghost',type:'button',text:'이 블록만 빠르게 보기',onclick:show})),
      screen,el('nav',{class:'w-saved-steps','aria-label':'블록 옮겨 다니기'},before,place,after),form,
      el('button',{class:'btn primary',type:'button',text:'수정 내용 적용',onclick:finish}),
    ];
  });
}

/** Older structured drafts now use the writer header, shelves and block cards, not a separate page. */
export function savedWriterPane(ctx, opts) {
  const { story } = ctx;
  const { sceneId } = opts;
  const scene = story.scenes[sceneId];
  const sceneSelect = el('select', { 'aria-label':'편집할 장면', onchange:e=>opts.pickScene(e.currentTarget.value) },
    Object.entries(story.scenes).map(([id,s],i)=>el('option',{value:id,text:s.title || `장면 ${i+1}`})));
  sceneSelect.value = sceneId;
  const title = el('input',{ 'aria-label':'작품 제목', maxlength:100, oninput:e=>{ story.meta.title=e.currentTarget.value; ctx.changed(); } });
  title.value = story.meta.title ?? '';
  const label = el('input',{ 'aria-label':'장면 제목', maxlength:100, oninput:e=>{ scene.title=e.currentTarget.value; ctx.changed(); } });
  label.value = scene.title ?? '';
  const insert = (type) => {
    const beforeEnd = scene.blocks.at(-1)?.type === 'ending';
    const at = scene.blocks.length - Number(beforeEnd);
    scene.blocks.splice(at,0,newBlock(type,story));
    ctx.changed(); opts.detail(at);
  };
  const button=(text, action)=>el('button',{type:'button',class:'btn small',text,onclick:action});
  const rows=scene.blocks.map((b,i)=>{
    const summary=blockSummary(b,story);
    return el('article',{class:`wb-unit${b.type==='narration'?' wb-text-unit':''}`,'data-saved-index':i},
      el('button',{type:'button',class:`wb-edit${hasBackdrop(b)?' wb-has-thumb':''}`,onclick:()=>opts.detail(i),'aria-label':`${i+1}번 ${summary.label} 수정`},
        hasBackdrop(b)?backdropThumb(ctx,b):null,el('strong',{text:summary.label}),el('span',{text:summary.excerpt || summary.meta || '내용 열기'})),
      el('div',{class:'wb-actions'},button('미리보기',event=>opts.preview(i,event)),
        ['goto','ending'].includes(b.type)?null:el('button',{class:'btn small',type:'button',text:'+ 연출',
          'aria-label':`${i+1}번 블록 뒤에 연출 추가`,onclick:()=>opts.library(i+1)})));
  });
  return el('section',{class:'w-pane w-write w-saved-pane'},
    el('label',{class:'w-title-field'},el('span',{text:'제목'}),title),
    el('div',{class:'w-saved-scene'},
      sceneSelect,label,button('장면 추가',()=>{const id=addScene(story);ctx.changed();opts.pickScene(id);}),
      button('이 장면부터 미리보기',event=>opts.preview(0,event,false)),
      sceneId===story.start?null:button('시작 장면',()=>{story.start=sceneId;ctx.changed();ctx.refresh();}),
      Object.keys(story.scenes).length>1?confirmButton({label:'장면 삭제',confirmLabel:sceneUsage(story,sceneId).length?'연결도 끊겨요 · 삭제':'정말 삭제',className:'btn small ghost',onConfirm:()=>{removeScene(story,sceneId);ctx.changed();opts.pickScene(story.start);}}):null),
    el('div',{class:'w-board','aria-label':'원고 블록'},rows.length?rows:el('p',{class:'wb-empty',text:'지문이나 연출을 넣어 이 장면을 시작해 보세요.'})),
    el('div',{class:'wb-fastbar',role:'group','aria-label':'빠른 삽입'},
      button('대사',()=>insert('dialogue')),button('지문',()=>insert('narration')),button('채팅창',()=>insert('messenger')),
      button('선택지',()=>insert('choice')),button('배경',opts.backdrop),el('button',{type:'button',class:'btn primary wb-add-effect',text:'+ 연출',onclick:()=>opts.library()})));
}
