export const VOICE_LIMITS = Object.freeze({ label: 48, members: 4, lines: 96, text: 600 });
export const VOICE_DELAYS = Object.freeze([1.5, 2.2, 3, 4]);
const text = (v, max) => typeof v === 'string' ? v.trim().slice(0,max) : '';
const rich = v => typeof v === 'string' && v.trim() ? v.slice(0,2500) : '';
const id = (v) => typeof v === 'number' && Number.isFinite(v) ? String(v) : text(v,72);
const count = (v, min, max, fallback) => v !== '' && v != null && Number.isFinite(Number(v)) ? Math.min(max,Math.max(min,Number(v))) : fallback;
const palette = ['#08090a','#5865f2','#23a55a','#eb459e'];
export function normalizeDiscordVoice(block) {
  block.channelName = text(block.channelName,VOICE_LIMITS.label) || '음성 통화';
  block.serverName = text(block.serverName,VOICE_LIMITS.label) || '비공개 서버';
  block.initialSeconds = Math.round(count(block.initialSeconds,0,359999,0));
  block.playMode = block.playMode === 'tap' ? 'tap' : 'auto';
  if(block.workSounds!==false)delete block.workSounds;
  const used = new Set(), rawMembers = Array.isArray(block.members) ? block.members : [];
  const distinct = (value, prefix, i, set) => {
    let key=id(value);
    if (!key || set.has(key)) { key=prefix+(i+1); while(set.has(key))key+='-'; }
    set.add(key);return key;
  };
  block.members = rawMembers.filter(m=>m && typeof m==='object').slice(0,VOICE_LIMITS.members).map((m,i)=>({
    id: distinct(m.id,'member-',i,used), name: text(m.name,VOICE_LIMITS.label)||'참가자 '+(i+1),
    icon:text(m.icon,16), color: /^#[a-f0-9]{6}$/i.test(m.color||'') ? m.color : palette[i],
    muted:m.muted===true,
  }));
  if (!block.members.length) { used.add('member-1'); block.members.push({id:'member-1',name:'나',icon:'🎧',color:palette[1],muted:false}); }
  const usedLines = new Set();
  block.lines = (Array.isArray(block.lines) ? block.lines : []).filter(l=>l && typeof l==='object').slice(0,VOICE_LIMITS.lines)
    .map((l,i)=>({id:distinct(l.id,'line-',i,usedLines),memberId:used.has(id(l.memberId))?id(l.memberId):block.members[0].id,
      text:text(l.text,/\{\{글꾸/.test(l.text||'')?VOICE_LIMITS.text*4:VOICE_LIMITS.text),delay: count(l.delay,0,120,2.2),
      ...(rich(l.cue)?{cue:rich(l.cue)}:{}),...(rich(l.cueAfter)?{cueAfter:rich(l.cueAfter)}:{}),...(l.pauseWork===true?{pauseWork:true}:{}),...(['heartbeat','click'].includes(l.cueSound)?{cueSound:l.cueSound}:{})}));
  if (!block.lines.length) block.lines.push({id:'line-1',memberId:block.members[0].id,text:'',delay:2.2});
  return block;
}
export function defaultDiscordVoice() {
  return normalizeDiscordVoice({type:'discord_voice',channelName:'새벽 통화방',serverName:'비공개 서버',initialSeconds:134,playMode:'auto',
    members:[{id:'kenma',name:'KODZUKEN',icon:'',color:'#08090a',muted:false},{id:'me',name:'나',icon:'🎧',color:'#5865f2',muted:false}],
    lines:[{id:'hello',memberId:'kenma',text:'…여보세요. 아직 안 자고 있었네.',delay:3.4}]});
}

export function writeDiscordVoiceSource(data) {
  if(!data.lines.some(l=>l.text.trim()) || data.members.some(m=>!m.name.trim()))return null;
  const block=normalizeDiscordVoice(structuredClone(data));
  const {channelName,serverName, initialSeconds, playMode, members, lines}=block;
  return '[디코통화]\n  구성: '+JSON.stringify({channelName,serverName,initialSeconds,playMode,members,lines,...(block.workSounds===false?{workSounds:false}:{})});
}
