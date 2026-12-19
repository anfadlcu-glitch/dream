/**
 * 저승 전화접수처 (desk.html)
 * 진행은 이 기기(localStorage 'inovel:desk')에만 저장해요. 소리는 녹음 없이 Web Audio로 만들어요.
 */
import { C, FIRST, HAND0 } from './cases.js';

// 지난 근무 결과가 인수인계 말에 섞임. 내가 한 말을 다음 판에서 그대로 듣게 됨
const HAND=o=>o?[...HAND0.slice(0,-1),...(o.bad?[`저는 ${o.bad}명 잘못 보냈어요.`]:[]),o.caught?'대기 1은 비워 뒀어요.':'대기 1은… 그냥 두세요. 아직 통화 중이에요.','그럼 전 가볼게요.']:HAND0;
const DAY=[0,4,8,13],LAST=12,day=i=>i<4?0:i<8?1:2;   // 하룻밤 4·4·5통
// 착오가 쌓일수록 무거워지는 조치. 1·2는 다음 새 통화의 재질문, 3은 마이크에 실제로 적용됨
const PEN=[
['주의','다음 새 통화에서 재질문은 2번까지만 할 수 있습니다.'],
['경고','다음 새 통화에서 재질문은 1번만 할 수 있습니다.'],
['마이크 사용 제한','오늘 근무가 끝날 때까지 마이크를 끌 수 없습니다.'],
['인사 기록 등재','오늘 발생한 착오 4건을 인사 기록에 남깁니다.'],
['비용 청구','잘못 보낸 5명의 이송 비용을 급여에서 공제합니다.']];
const L={n:'성명',k:'접수번호',r:'정정',t:'사망 일시',p:'사망 장소',c:'사인',w:'동행·목격',s:'특이사항',d:'예정지'};
const Q={n:'성함을 다시 말씀해 주세요.',k:'접수번호 불러 주시겠어요?',r:'정정하신 적 있으세요?',t:'언제였는지 다시 말씀해 주세요.',p:'어디였는지 다시 말씀해 주세요.',c:'어떻게 돌아가셨어요?',w:'옆에 누가 있었나요?',s:'특이사항에 적힌 건 뭔가요?',d:'예정지는 알고 계세요?'};

const $=i=>document.getElementById(i),num=i=>String(i+1).padStart(2,'0');
const fresh=prev=>({prev:prev||null,intro:false,t0:Date.now(),n:0,pen:0,mic:[],rec:{},qa:{},rep:0,late:null,i:0,held:null,back:false,heard:[],asked:[],v:[],obj:[]});
let S=fresh(),busy=true,left=3,pickd=null,skip=false,sec=0,clock=0,idle=0,run=0,rate=1,snd=true;
const wait=ms=>{const r=run;return new Promise(ok=>setTimeout(()=>r===run&&ok(),ms*rate))};

// ── 소리: 녹음 파일 없이 전화 너머 웅얼거림을 합성 ──────────────
let A=null,out=null,amb=null,noise=null,ringer=0;
const audio=()=>{try{
  if(!A){A=new (window.AudioContext||window.webkitAudioContext)();out=A.createGain();out.gain.value=snd?.8:0;out.connect(A.destination);
    noise=A.createBuffer(1,A.sampleRate*3,A.sampleRate);const d=noise.getChannelData(0);for(let k=0;k<d.length;k++)d[k]=Math.random()*2-1}
  A.resume()?.catch?.(()=>{})}catch(e){A=null}};
const V=[[800,1300],[550,1900],[780,1500],[540,1950],[600,1000],[500,1950],[590,1200],[490,2000],[430,800],[760,1200],[530,1700],[450,1600],[420,900],[340,800],[580,1050],[490,1750],[320,1900],[330,950],[360,1400],[330,1800],[290,2250]];
const speak=(ch,pitch,up)=>{if(!A)return;const c=ch.charCodeAt(0)-0xAC00;if(c<0||c>11171)return;
  const t=A.currentTime,o=A.createOscillator(),g=A.createGain(),p=pitch*(.94+(c%13)/100)*(up?1.28:1);
  o.type='sawtooth';o.frequency.setValueAtTime(p,t);o.frequency.linearRampToValueAtTime(p*(up?1.12:.95),t+.1);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.5,t+.018);g.gain.linearRampToValueAtTime(0,t+.11);g.connect(out);
  for(const F of V[Math.floor(c%588/28)]){const b=A.createBiquadFilter();b.type='bandpass';b.frequency.value=F;b.Q.value=7;o.connect(b);b.connect(g)}
  o.start(t);o.stop(t+.12)};
const hiss=(freq,q,vol,dur)=>{if(!A)return null;const s=A.createBufferSource(),b=A.createBiquadFilter(),g=A.createGain();s.buffer=noise;s.loop=true;b.type='bandpass';b.frequency.value=freq;b.Q.value=q;g.gain.value=vol;s.connect(b);b.connect(g);g.connect(out);s.start();
  if(dur){g.gain.linearRampToValueAtTime(0,A.currentTime+dur);s.stop(A.currentTime+dur)}return s};
const tone=(f,vol,dur,at=0,type='sine')=>{if(!A)return null;const o=A.createOscillator(),g=A.createGain(),t=A.currentTime+at;o.type=type;o.frequency.value=f;g.gain.setValueAtTime(vol,t);o.connect(g);g.connect(out);o.start(t);if(dur){g.gain.linearRampToValueAtTime(0,t+dur);o.stop(t+dur)}return o};
let beep=0;const hush=()=>{clearInterval(beep);try{amb?.stop()}catch(e){}amb=null};
const room=k=>{hush();if(k==='ward'){const b=()=>tone(880,.07,.12);b();beep=setInterval(b,1500*rate)}amb=k==='ward'?tone(120,.05,0):k==='rain'?hiss(2400,.5,.13):k==='road'?hiss(240,.8,.22):k==='wind'?hiss(520,1.6,.17):k==='hum'?tone(120,.035,0):null};
const thud=()=>{tone(72,.9,.16);hiss(420,.8,.5,.07)};
const click=()=>{hiss(1700,2,.5,.04);tone(420,.12,.35,.12);tone(420,.12,.35,.75)};
const bell=on=>{clearInterval(ringer);if(!on)return;const r=()=>{for(let k=0;k<16;k++)tone(k%2?860:1080,.07,.06,k*.055,'triangle')};r();ringer=setInterval(r,2600)};

// ── 날짜: 첫 전화를 받은 날이 1일차. 위 대사의 12월 18·19·20일은 1·2·3일차로 바뀌어 나옴
const at=n=>{const d=new Date(S.t0);return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n)};
const long=n=>`${at(n).getMonth()+1}월 ${at(n).getDate()}일`,short=n=>`${at(n).getMonth()+1}. ${at(n).getDate()}.`;
const dated=t=>t.replace(/12월 (\d\d)일/g,(_,d)=>long(d-18));

// ── 화면 ────────────────────────────────────────────────
const show=id=>['ring','call','book','mail'].forEach(x=>$(x).hidden=x!==id),pickup=on=>$('app').classList.toggle('off',on);
const cur=()=>S.back?S.held:S.i;
const mm=()=>String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
const tick=()=>{clearInterval(clock);sec=0;$('stat').textContent='통화 중 00:00';clock=setInterval(()=>{sec++;$('stat').textContent='통화 중 '+mm()},1000)};
const air=on=>{$('l1').classList.toggle('on',on);$('app').classList.toggle('air',on)};
const lamps=()=>{air(S.last?S.last!=='지옥':S.i<LAST||$('call').hidden);$('l2').classList.toggle('on',S.held!==null&&!S.back)};
const add=(cls,txt,tag='p')=>{const e=document.createElement(tag);e.className=cls;e.textContent=txt;$('log').append(e);$('log').scrollTop=1e6;return e};
const say=async(txt,pitch,live)=>{
  const e=add('you','','button'),r=run;if(S.intro&&S.i<=LAST&&(cur()!==LAST||!S.fin))(S.rec[cur()]??=[]).push(txt);skip=false;const hot=txt.includes('!');e.onclick=()=>{if(busy){skip=true;return}choose(e.dataset.q?{f:e.dataset.q,line:e}:{line:e})};
  for(let k=0;k<txt.length;k++){if(r!==run)return new Promise(()=>{});if(live&&!live())return;e.textContent=txt.slice(0,k+1);$('log').scrollTop=1e6;
    if(skip)continue;speak(txt[k],pitch*(hot?1.16:1),txt.slice(k+1).match(/^.?\?/));await wait(/[.,…]/.test(txt[k])?190:hot?50:72)}
  await wait(260)};
let dr=0,tapped='';
const choose=p=>{if(C[cur()].nomic){if(p?.f)tapped=p.f;return}if(busy)return;const same=pickd&&p&&(pickd.f?pickd.f===p.f:pickd.line===p.line);pickd=same?null:p;bar()};
const bar=()=>{
  document.querySelectorAll('.sel').forEach(e=>e.classList.remove('sel'));
  const b=$('ask'),o=!S.obj.includes(cur());b.className='';
  const f=pickd?.f,was=f&&(S.qa[cur()]||[]).includes(f),can=!!pickd&&(was||!f);
  let t=`재질문 ${left}, 추궁 ${o?1:0}`;
  if(f){document.querySelector(`[data-f=${f}]`).classList.add('sel');if(left){t=was?`다시 묻기 (${left})`:`‘${L[f]}’ 묻기 (${left}번 남음)`;b.className='go'}else t='재질문 없음'}
  pickd?.line?.classList.add('sel');
  $('obj').hidden=!can;$('mic').hidden=$('rec').hidden=can;$('obj').disabled=busy||!o;$('obj').textContent=o?'추궁하기 (1)':'추궁 끝';
  b.textContent=t;b.disabled=b.className!=='go'||busy;$('mic').disabled=busy||S.n>2||C[cur()].nomic||S.mic.includes(cur());$('rec').disabled=busy;$('mic').textContent=C[cur()].nomic?'마이크 고장':S.n>2?'마이크 회수됨':S.mic.includes(cur())?'마이크 씀':'마이크 끄기';
  if(C[cur()].nomic){$('ask').textContent='이쪽 소리가 나가지 않습니다';$('ask').className='';$('ask').disabled=true;$('mic').hidden=$('rec').hidden=$('obj').hidden=true}
  const[a,h,z]=$('v').children;a.disabled=z.disabled=busy;h.disabled=busy||S.i===0||S.i===LAST||S.back||S.held!==null};
// 11번 전용: 화면을 눌러도 아무 반응이 없는데, 다음 대답은 방금 누른 칸에 대한 것
const drone=async c=>{const id=++dr,live=()=>id===dr,left=S.back?c.auto.filter(x=>!x[0]):[...c.auto];tapped='';let t0=Date.now();
  for(;;){await wait(Math.max(900,3000-(Date.now()-t0)/rate));if(!live())return;t0=Date.now();
    let line;if(tapped){const i=left.findIndex(x=>x[0]===tapped);line=i<0?'그건 아까 말씀드렸어요.':left.splice(i,1)[0][1];tapped=''}else line=left.shift()?.[1];
    if(line)await say(line,c.pitch,live)}};
const free=()=>{busy=false;bar();clearTimeout(idle);const c=C[cur()];if(c.nomic){drone(c);return}if(c.idle&&left===3&&!S.back)idle=setTimeout(async()=>{if(busy||pickd||left<3)return;busy=true;bar();await say(c.idle,c.pitch);busy=false;bar()},9000*rate)};
const paper=k=>{const c=C[k];$('led').innerHTML=c.led.map(x=>`<span>${x}</span>`).join('');$('seal').hidden=true;
  $('f').innerHTML=[...'ndrktpcws'].map(x=>`<button data-f="${x}" class="${(S.qa[k]||[]).includes(x)?'asked ':''}${'ps'.includes(x)?'w':'ktcw'.includes(x)?'h':''}"><small>${L[x]}</small><span>${dated(c.f[x])}</span></button>`).join('');
  $('paper').classList.remove('in');void $('paper').offsetWidth;$('paper').classList.add('in');$('paper').scrollTop=0};

const RULE=$('rule').textContent;
const ring=()=>{save();pickup(false);run++;busy=true;hush();clearInterval(clock);show('ring');lamps();const k=cur();
  const hand=S.i===0&&!S.intro;$('no').textContent=hand?'00':num(k);$('who').textContent=S.back?'대기 2 복귀':hand?'저승 전화접수처':'새 전화';$('stat').textContent=S.back?C[k].f.n:hand?'첫 출근':`${day(S.i)+1}일차 야간 근무`;$('zero').hidden=S.i===0;
  $('app').classList.remove('ringing');void $('hs').getBoundingClientRect();$('app').classList.add('ringing');
  $('pick').textContent=S.back?'다시 연결하기':'전화 받기';bell(true)};

const handover=async()=>{S.t0=Date.now();audio();bell(false);run++;show('call');pickup(true);$('app').classList.remove('ringing');$('log').replaceChildren();$('paper').hidden=true;busy=true;tick();
  $('who').textContent='전임 관리인';ends(true);$('end').textContent='건너뛰기';$('end').className='skip';room('hum');hiss(1700,2,.4,.04);
  const done=async()=>{$('end').onclick=null;run++;S.intro=true;ends(false);$('end').textContent='끊기';$('end').className='';$('ask').hidden=$('mic').hidden=$('rec').hidden=$('v').hidden=true;await hangup();go()};
  $('end').onclick=done;await wait(700);for(const t of HAND(S.prev)){await say(t,152);await wait(650)}done()};
// 마지막: 내가 다음 관리인에게 거는 인수인계 전화 → 끊으면 다시 첫 출근
const tell=async t=>{const e=add('me',''),r=run;skip=false;for(let k=0;k<t.length;k++){if(r!==run)return new Promise(()=>{});e.textContent=t.slice(0,k+1);$('log').scrollTop=1e6;if(skip)continue;speak(t[k],152,t.slice(k+1).match(/^.?\?/));await wait(/[.,…]/.test(t[k])?170:60)}await wait(550)};
const passOn=async()=>{audio();run++;busy=true;const prev={bad:C.filter((c,k)=>k&&S.v[k]!==c.ok).length,caught:S.last==='지옥'};
  show('call');pickup(true);$('log').replaceChildren();$('paper').hidden=true;$('no').textContent='00';$('who').textContent='다음 관리인';$('stat').textContent='거는 중';ends(true);$('end').textContent='건너뛰기';$('end').className='skip';
  const bye=async()=>{$('end').onclick=null;run++;ends(false);$('ask').hidden=$('mic').hidden=$('rec').hidden=$('v').hidden=true;$('end').textContent='끊기';$('end').className='';await hangup(true);
    pickup(false);$('log').replaceChildren();$('app').classList.add('still');air(false);$('no').textContent='';$('who').textContent='';$('stat').textContent='';await wait(2600);$('app').classList.remove('still');S=fresh(prev);ring()};
  $('end').onclick=bye;
  for(let k=0;k<2;k++){tone(440,.1,1,0);tone(480,.1,1,0);await wait(2100)}
  hiss(1700,2,.4,.04);tick();room('hum');await say('여보세요?',188);
  const L=HAND(prev);await tell('오늘 처음 온 관리인이죠?');await say('네? 네, 맞는데요.',188);for(const t of L.slice(1))await tell(t);
  await wait(500);await say('저기요, 어디로 가시는데요?',188);$('end').textContent='끊기';$('end').className=''};
const start=async()=>{if(S.i===0&&!S.intro)return handover();audio();bell(false);run++;show('call');pickup(true);$('app').classList.remove('ringing');const k=cur(),c=C[k];$('log').replaceChildren();$('end').hidden=true;$('ask').hidden=$('mic').hidden=$('rec').hidden=$('v').hidden=false;
  left=S.back?1:3-S.pen;if(!S.back)S.pen=0;pickd=null;busy=true;if(!S.back)S.asked=[];lamps();$('app').classList.toggle('flick',!!c.fx&&!S.back);$('rule').textContent=k>7?'본인이면 예정지로, ‘감면 대상’이면 천국으로. 본인이 아니거나 거짓을 말하면 지옥으로.':RULE;
  $('no').textContent=num(k);$('who').textContent=c.f.n;tick();paper(k);$('paper').hidden=true;bar();room(c.amb);hiss(1700,2,.4,.04);await wait(650);
  const leaked=S.back&&S.heard.length;
  if(c.fx&&!S.back){const z=()=>hiss(1500,.8,.3,.12);z();beep=setInterval(z,2300*rate)}
  if(c.nomic&&!S.back){add('sys','마이크 고장. 이쪽 소리가 나가지 않습니다');await wait(1300);add('me','여보세요? 들리세요?');await wait(1500)}
  const lines=!S.back?(typeof c.say==='function'?c.say(S):c.say):S.heard.includes('w')&&c.backW||leaked&&c.backL||c.back;
  for(const t of lines)await say(t,c.pitch);$('paper').hidden=false;hiss(3000,.6,.25,.12);$('log').scrollTop=1e6;free()};

const ask=async()=>{if(busy||!pickd?.f||!left)return;const f=pickd.f,k=cur(),c=C[k],qa=S.qa[k]??=[],was=qa.includes(f);busy=true;pickd=null;clearTimeout(idle);
  left--;S.asked.push(f);if(!was)qa.push(f);document.querySelector(`[data-f=${f}]`).classList.add('asked');bar();add('me',was?'한 번 더 말씀해 주세요. '+Q[f]:Q[f]);await wait(650);
  await say((was&&c.again||'')+(S.back&&S.heard.includes(f)&&c.leak?.[f]||c.q[f]),c.pitch);$('log').lastElementChild.dataset.q=f;free()};
// 추궁: 물어본 칸을 다시 누르거나 대사를 눌러서. 한 사람당 한 번
const object=async()=>{const k=cur(),c=C[k];if(busy||!pickd||S.obj.includes(k))return;const f=pickd.f,hit=f?!c.key||c.key.includes(f):!c.lineNo;busy=true;pickd=null;clearTimeout(idle);S.obj.push(k);bar();
  add('me',hit?c.om||(f?`‘${L[f]}’ 답이 이상한데요.`:'방금 하신 말씀, 이상한데요.'):c.nm||`${f?`‘${L[f]}’ 답`:'방금 하신 말씀'}, 정말입니까?`);await wait(1300);await say(hit?c.o:c.no,c.pitch);free()};

// 마이크를 끄면 상대는 혼잣말을 함 (통화당 한 번)
const mic=async()=>{const k=cur();if(busy||S.mic.includes(k))return;S.mic.push(k);busy=true;pickd=null;clearTimeout(idle);bar();$('mic').textContent='마이크 꺼짐';click();add('sys','마이크를 껐습니다');
  await wait(2200);await say(C[k].mute,C[k].pitch);await wait(500);free()};

// 도장 그림에 날짜만 그 자리에서 찍어 넣음
const INK={천국:['h','#1c3e7a'],지옥:['x','#b21c16'],보류:['w','#46403a']},TILT=[9,12,7],seals={};
for(const v in INK)for(const d of[0,1,2])(seals[v+d]=new Image()).src=`assets/desk/seal-${INK[v][0]}${18+d}.webp`;
const stamp=v=>{const s=$('seal'),d=day(cur()),g=s.getContext('2d'),im=seals[v+d],t=document.createElement('canvas').getContext('2d');t.canvas.width=t.canvas.height=400;
  t.translate(200,200);t.rotate(-TILT[d]*Math.PI/180);t.font='48px ChosunGs,Gungsuh,serif';t.textAlign='center';t.fillStyle=t.strokeStyle=INK[v][1];t.lineWidth=2.6;t.globalAlpha=.92;t.fillText(short(d),0,117);t.globalAlpha=.75;t.strokeText(short(d),0,117);
  t.globalAlpha=1;t.globalCompositeOperation='destination-out';for(let k=0;k<150;k++){t.globalAlpha=Math.random()*.7;t.beginPath();t.arc(Math.random()*170-85,70+Math.random()*55,Math.random()*1.5+.3,0,7);t.fill()}
  const put=()=>{g.clearRect(0,0,400,400);g.drawImage(im,0,0,400,400);g.drawImage(t.canvas,0,0)};
  if(im.complete)put();else im.onload=put;
  s.setAttribute('role','img');s.setAttribute('aria-label',`${v} 도장, ${short(d)}`);s.hidden=false;$('paper').scrollTop=0;thud()};
const ends=on=>{$('ask').hidden=$('mic').hidden=$('rec').hidden=$('v').hidden=on;$('obj').hidden=true;$('end').hidden=!on};
const hangup=async mine=>{pickup(false);clearInterval(clock);hush();click();$('stat').textContent='통화 종료 '+mm();add('sys',mine?'내가 끊었습니다':'상대가 끊었습니다');await wait(1500)};

const judge=async v=>{if(busy)return;busy=true;dr++;pickd=null;clearTimeout(idle);bar();const k=cur(),c=C[k];
  if(k===LAST)return finale(v);
  stamp(v);await wait(950);
  if(v==='보류'){await say(c.hold,c.pitch);hush();S.held=k;S.heard=[];lamps();$('stat').textContent='대기 2로 넘김';add('sys','대기 2로 넘겼습니다');await wait(1500);
    if(DAY.includes(k+1))S.back=true;else S.i++;return ring()}
  S.v[k]=v;for(const t of S.back&&S.heard.includes('w')&&c.byeL?.[v]||c.bye[v])await say(t,c.pitch);
  if(c.you===v)await new Promise(ok=>{ends(true);$('end').onclick=()=>{$('end').onclick=null;ends(false);ok()}});
  else if(c.cut!==v)await wait(500);await hangup(c.you===v);$('app').classList.remove('flick');
  const bad=k&&v!==c.ok?{k,v,held:S.back}:null;
  if(S.back){S.back=false;S.held=null;S.i++}
  else if(S.held!==null){S.back=true;S.heard=[...S.asked]}
  else S.i++;
  if(bad&&k===11){S.late=bad;return go()}   // 진짜 이정미의 통지서는 마지막 통화 뒤에 옴
  bad?mail(bad):go()};
// 다음에 무엇을 보여줄지: 밀린 통지서 → 근무 평가서 → 다음 전화
const go=()=>{if(S.i>LAST&&S.late){const b=S.late;S.late=null;return mail(b)}
  !S.back&&S.held===null&&DAY.indexOf(S.i)>0&&S.rep!==S.i?book():ring()};

// ── 착오 통보: 소리가 전부 멎고, 위에서 봉투가 내려옴 ─────────────
const mail=async({k,v,held})=>{run++;busy=true;hush();bell(false);clearInterval(clock);const c=C[k];S.n++;S.pen=S.n<3?S.n:0;const pen=PEN[S.n-1];
  show('mail');$('env').hidden=$('letter').hidden=true;$('env').className=S.n>3?'late':'';$('app').classList.add('still');
  $('no').textContent='';$('who').textContent='회선 정지';$('stat').textContent='';
  const w=c.why,date=short(day(k));
  $('lt').textContent='통화 처리 착오 통보'+(S.n>1?` (${S.n}차)`:'');$('ln').textContent=`시행  감찰과-${c.f.k.slice(3).replace('I','1')} (${date})`;
  $('ltb').innerHTML=[['접수 건',`${c.f.n} (${c.led[0]})`],['처리 내용',`${v}으로 보냄 <b>(${c.ok}이 맞음)</b>`],['서류 확인',w.d],['통화 확인',w.t],['확인 결과',w.r+(held&&c.leak?' 대기 중에 바뀐 말은 옆 통화를 듣고 한 말입니다.':'')],['이후 경과',w.a],['조치 사항',`<b>${pen[0]}</b> ${pen[1]}`]].map(x=>`<tr><th>${x[0]}</th><td>${x[1]}</td></tr>`).join('');
  $('ls').hidden=true;
  await wait(1900);$('env').hidden=false;hiss(900,.5,.22,.55);await wait(620);tone(95,.5,.1);hiss(500,.8,.3,.05);$('env').disabled=false;$('env').focus({preventScroll:true})};
const unseal=async()=>{const e=$('env');if(e.disabled)return;e.disabled=true;e.classList.add('open');hiss(3200,.7,.45,.28);await wait(620);
  e.hidden=true;$('letter').hidden=false;$('lb').scrollTop=0;$('got').disabled=true;hiss(2200,.5,.2,.2);await wait(1300);$('ls').hidden=false;thud();await wait(500);$('got').disabled=false};
const accept=async()=>{if($('got').disabled)return;$('got').disabled=true;hiss(1800,.6,.25,.15);$('letter').hidden=true;await wait(1100);$('app').classList.remove('still');go()};

// ── 마지막 통화: 도장을 찍은 뒤 10초 ──────────────────────────
const finale=async v=>{S.fin=true;S.v[LAST]=v;
  stamp(v);                                   // 0초  평소와 똑같은 도장
  await wait(1000);hush();                    // 1초  작별 인사가 와야 할 자리, 아무 말 없음
  await wait(2500);room('ward');              // 3.5초 첫 통화의 병실 소리와 목소리가 그대로
  const t0=Date.now();await say(FIRST,C[0].pitch);busy=true;
  await wait(Math.max(0,2300-(Date.now()-t0)));
  $('no').textContent='01';$('who').textContent=C[0].f.n;document.querySelector('[data-f=n] span').textContent=C[0].f.n;document.querySelector('[data-f=k] span').textContent=C[0].f.k;$('led').firstElementChild.textContent=C[0].f.k; // 번호만 바뀜
  await wait(1500);
  await say(v==='지옥'?'네…? 왜요…?':'감사합니다! 감사합니다!',v==='지옥'?C[0].pitch:C[LAST].pitch);busy=true;
  await wait(2400);                           // 아무도 끊지 않음
  ends(true);$('end').onclick=async()=>{$('end').onclick=null;S.last=v;await hangup(true);
    if(S.held!==null){S.back=true;S.heard=[...S.asked]}else S.i++;go()}};

// 맞힌 비율별 평가 문구 (위에서부터 처음 맞는 줄)
const GRADE=[
[100,'이상 없음','모두 바르게 처리하셨습니다. 두 번 세어 확인했습니다. 다음에도 같은 자리로 출근하시기 바랍니다.'],
[70,'양호','대체로 잘 처리하셨습니다. 잘못 보내진 분들께는 ‘대체로’라는 말을 쓰지 마시기 바랍니다.'],
[40,'주의','동전을 던져도 이 정도는 맞습니다. 동전은 급여를 받지 않습니다.'],
[1,'부적격','반대로만 누르셨어도 우수한 접수원이셨을 것입니다.'],
[0,'조사 대상','한 건도 맞지 않았습니다. 모르고 하기는 어려운 일이라 고의인지 확인하겠습니다.']];
const book=()=>{run++;clearInterval(clock);hush();hiss(1700,2,.5,.04);show('book');const end=S.i>LAST,d=DAY.indexOf(S.i),a=end?0:DAY[d-1],part=C.slice(a,S.i);
  $('no').textContent='';$('who').textContent=`${d}일차 근무 종료`;$('stat').textContent=`${S.i-DAY[d-1]}통화`;lamps();
  const good=part.map((c,x)=>!(a+x)||S.v[a+x]===c.ok),n=good.filter(Boolean).length,pct=Math.round(n/part.length*100),g=GRADE.find(x=>pct>=x[0]);
  $('bt').textContent=end?'최종 근무 평가서':`${d}일차 근무 평가서`;$('pct').textContent=pct+'%';$('cnt').textContent=`${part.length}건 중 ${n}건`;$('gt').textContent=g[1];
  $('gd').textContent=g[2]+(end?S.last==='지옥'?' 대기 1은 비어 있습니다.':' 대기 1은 아직 통화 중입니다.':'');
  // 마지막 평가서에서만 LINE 01의 정체가 드러남
  $('rows').innerHTML=part.map((c,x)=>{const k=a+x,v=S.v[k],twist=end&&!k;return `<div class="${twist?'hit':''}"><span>LINE ${num(k)}</span><span>${twist?'신원 불명':c.f.n}${good[x]?'':'<small>착오</small>'}</span><span>${twist?`<s class="${v}">${v}</s><em class="${S.last}">${S.last}</em>`:`<em class="${v}">${v}</em>`}</span></div>`}).join('');
  $('re').textContent=end?'다음 사람에게 인수인계하기':`${d+1}일차 출근`;$('book').scrollTop=0;$('app').classList.remove('ringing','flick');save()};

// 진행은 이 기기에만 저장 (통화 단위)
const KEY='inovel:desk';
const save=()=>{try{S.i>LAST?localStorage.removeItem(KEY):localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const sheet=(html,btn,then)=>{$('pl').innerHTML=html;$('pc').textContent=btn;$('past').hidden=false;$('pl').scrollTop=0;$('pc').onclick=()=>{$('past').hidden=true;then?.()};$('pc').focus()};
const NOTICE='<h2>사후기록원</h2><p>수신  야간접수과 관리인<br>제목  감면 대상자 처리 기준 변경 알림</p><h3></h3><p>1. 12월 20일 접수분부터 아래와 같이 처리 기준이 바뀌어 알려드립니다.</p><table><tr><th>대상</th><td>확인서 특이사항에 ‘감면 대상’이라고 적힌 사람</td></tr><tr><th>기존</th><td>예정지대로 보냄</td></tr><tr><th>변경</th><td>예정지가 지옥이어도 천국으로 보냄</td></tr><tr><th>제외</th><td>본인이 아니거나 거짓말을 한 경우</td></tr></table><p>2. 오늘 근무부터 바로 적용하시기 바랍니다.  끝.</p><h2>사후기록원장</h2>';

$('pick').onclick=start;$('rec').onclick=()=>{const k=cur();let d=-1;sheet('<h2>통화 기록</h2><h4>첫 출근</h4><h3>인수인계</h3>'+HAND(S.prev).map(t=>`<p>${t}</p>`).join('')+Object.keys(S.rec).filter(x=>+x!==k).map(x=>{const h=day(+x)!==d?`<h4>${(d=day(+x))+1}일차</h4>`:'';return h+`<h3>LINE ${num(+x)} ${C[x].f.n}</h3>`+S.rec[x].map(t=>`<p>${t}</p>`).join('')}).join(''),'기록 덮기')};
$('env').onclick=unseal;$('got').onclick=accept;$('ask').onclick=ask;$('obj').onclick=object;$('mic').onclick=mic;
$('f').onclick=e=>{const b=e.target.closest('[data-f]');if(b)choose({f:b.dataset.f})};
$('v').onclick=e=>{const b=e.target.closest('button');if(b&&!b.disabled)judge(b.textContent)};
$('log').onclick=e=>{if(busy&&e.target===$('log'))skip=true};
$('snd').onclick=()=>{snd=!snd;audio();if(out)out.gain.value=snd?.8:0;$('snd').textContent=snd?'소리 켜짐':'소리 꺼짐';$('snd').setAttribute('aria-pressed',snd)};
let peek=0;const tip=t=>{if($('ring').hidden)return;clearTimeout(peek);$('stat').textContent=t;peek=setTimeout(()=>{if(!$('ring').hidden)$('stat').textContent=S.back?C[S.held].f.n:S.i===0&&!S.intro?'첫 출근':`${day(S.i)+1}일차 야간 근무`},1600)};
$('l1').onclick=()=>tip('대기 1: 접수 전');$('l2').onclick=()=>tip(S.held===null?'대기 2: 비어 있음':'대기 2: '+C[S.held].f.n);
$('re').onclick=()=>{audio();if(S.i>LAST)return passOn();else{S.rep=S.i;S.n=S.pen=0}ring();if(S.i===8){bell(false);sheet(dated(NOTICE),'읽었음',()=>bell(true))}};
$('zero').onclick=()=>{S=fresh();ring()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)A?.suspend();else A?.resume()});
// 화면이 길쭉한 폰에서도 전화기가 오른쪽으로 잘리지 않게
const fit=()=>{const b=$('scene').getBoundingClientRect(),k=Math.max(b.width/720,b.height/1025),right=360+b.width/2/k;$('telg').setAttribute('transform',`translate(${Math.min(0,right-672)} 0)`)};
fit();addEventListener('resize',fit);
const boot=()=>{let o;try{o=JSON.parse(localStorage.getItem(KEY))}catch(e){}if(o&&Array.isArray(o.v)&&o.i<=LAST&&!o.fin)S={...fresh(),...o};go()};
boot();


// 작품 글의 [링크] 단추로 들어왔으면 '작품으로'(뒤로 가기라서 읽던 자리 그대로), 아니면 첫 화면으로
let home=()=>{location.href='index.html'};
try{const from=document.referrer?new URL(document.referrer):null;if(from&&from.origin===location.origin&&!from.pathname.endsWith('/desk.html')){$('out').textContent='작품으로';home=()=>history.back()}}catch(e){}
$('out').onclick=()=>home();
