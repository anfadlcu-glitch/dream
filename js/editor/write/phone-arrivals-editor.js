import { el } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';
import { PHONE_ARRIVAL_LIMITS } from '../../engine/phone-arrivals.js';

export const PHONE_ARRIVAL_EXAMPLE = Object.freeze([
  '[폰]',
  '  시간: 01:20',
  '  카톡방: 이준',
  '  이전메시지: 이준: 집 도착하면 말해.',
  '  이전메시지: 나: 응, 먼저 자.',
  '  알림도착: 0.55초 | 이준 | 야',
  '  알림도착: 0.85초 | 이준 | 자?',
  '  알림도착: 0.85초 | 이준 | 자냐고',
]);

export function phoneArrivalLines({ room, sender, history, messages, interval }) {
  const limit=PHONE_ARRIVAL_LIMITS;
  const name=String(sender??'').trim(), title=String(room??'').trim(), seconds=Number(interval);
  const rows = input => String(input??'').split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  const old=rows(history), next=rows(messages);
  if (!name || name.length>limit.from || /[|:：\r\n]/.test(name) ||
    title.length>limit.room || /[\r\n]/.test(title) ||
    !Number.isFinite(seconds) || seconds<.3 || seconds>12 ||
    !next.length || next.length>limit.count || next.some(line=>line.length>limit.text) ||
    old.length>30 || old.some(line=>line.length>limit.text+limit.from+2 || !/^.{1,32}[:：]\s*\S/u.test(line))) return null;
  const delay=Math.round(seconds*1000)/1000;
  return ['[폰]', `  카톡방: ${title||name}`,
    ...old.map(line=>`  이전메시지: ${line}`),
    ...next.map((line,index)=>`  알림도착: ${index===0 ? .55 : delay}초 | ${name} | ${line}`)];
}

export function openPhoneArrivals(onInsert) {
  const field = (label,input) => el('label', { class: 'field' }, el('span', { class: 'field-label', text: label }),input);
  const input = (label,value,options={}) => el('input', { type:'text', 'aria-label':label, value,...options });
  const area = (label,value) => { const node=el('textarea', { 'aria-label':label, rows:3 }); node.value=value; return node; };
  const room=input('카톡방 이름','',{ placeholder:'비워 두면 보낸 사람 이름', maxlength:48 });
  const sender=input('보낸 사람','이준',{ maxlength:32 });
  const interval=input('알림 간격 (초)','0.85',{ type:'number', step:'0.05',min:'0.3',max:'12',inputmode:'decimal' });
  const history=area('이미 와 있던 대화','이준: 집 도착하면 말해.\n나: 응, 먼저 자.');
  const messages=area('새 알림','야\n자?\n자냐고');
  const error=el('p',{ class:'form-error',role:'status' });
  return openSheet('꺼진 폰의 카톡 알림',close=>{
    const form=el('form',{class:'stack',novalidate:true},
      field('보낸 사람',sender),field('카톡방 이름 (선택)',room),
      field('이미 와 있던 대화 (이름: 내용)',history),field('새 알림 (한 줄에 하나)',messages),
      field('알림 사이 간격 (초)',interval),
      el('p',{class:'hint',text:'폰 화면을 켠 뒤 새 알림이 순서대로 떠요. 알림을 먼저 눌러도 나머지는 대화방에서 이어서 도착해요.'}),
      error,el('button',{class:'btn primary',type:'submit',text:'연출 넣기'}));
    form.addEventListener('submit',e=>{
      e.preventDefault();
      const result=phoneArrivalLines({room:room.value,sender:sender.value,history:history.value,messages:messages.value,interval:interval.value});
      if(!result){error.textContent='보낸 사람, 이전 대화 형식, 새 알림 1~10줄과 간격 0.3~12초를 확인해 주세요.';return;}
      close();onInsert(result);
    });
    return [form];
  });
}
