import { el } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';
import { PHONE_ARRIVAL_LIMITS, cleanPhoneArrivals, phoneArrivalSetting } from '../../engine/phone-arrivals.js';

export const PHONE_ARRIVAL_EXAMPLE = Object.freeze([
  '[폰]',
  '  시간: 01:20',
  '  날짜: 4월 1일 (화)',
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
  return openSheet('스마트폰 · 알림 팝업',close=>{
    const form=el('form',{class:'stack',novalidate:true},
      field('보낸 사람',sender),field('카톡방 이름 (선택)',room),
      field('이미 와 있던 대화 (이름: 내용)',history),field('새 알림 (한 줄에 하나)',messages),
      field('알림 사이 간격 (초)',interval),
      el('p',{class:'hint',text:'폰 화면을 켠 뒤 새 알림이 순서대로 떠요. 바로 다음에 같은 이름의 카톡 블록을 놓으면 기존 카톡방에서 이야기가 이어져요.'}),
      error,el('button',{class:'btn primary',type:'submit',text:'스마트폰에 적용'}));
    form.addEventListener('submit',e=>{
      e.preventDefault();
      const result=phoneArrivalLines({room:room.value,sender:sender.value,history:history.value,messages:messages.value,interval:interval.value});
      if(!result){error.textContent='보낸 사람, 이전 대화 형식, 새 알림 1~10줄과 간격 0.3~12초를 확인해 주세요.';return;}
      close();onInsert(result);
    });
    return [form];
  });
}

/** Update only popup metadata; preserve existing apps, PIN, and authored chat verbatim. */
export function patchPhonePopup(source, { room, rows }) {
  const list = String(rows ?? '').split(/\r?\n/).filter(line => line.trim()).map(phoneArrivalSetting);
  const title = String(room ?? '').trim();
  if (list.some(row => !row) || list.length > PHONE_ARRIVAL_LIMITS.count ||
      title.length > PHONE_ARRIVAL_LIMITS.room || /[\r\n]/.test(title)) return null;
  const newline = source.includes('\r\n') ? '\r\n' : '\n';
  const keep = source.split(/\r?\n/).filter(line => !/^\s*(?:알림도착|카톡방)\s*[:：]/u.test(line));
  let index = keep.findIndex(line => /^\s*\[폰(?:\s*:|\])/u.test(line));
  if (index < 0) return null;
  const settings = list.length ? [
    ...(title ? [`  카톡방: ${title}`] : []),
    ...list.map(row => `  알림도착: ${row.delayMs / 1000}초 | ${row.from} | ${row.text}`),
  ] : [];
  keep.splice(index + 1, 0, ...settings);
  return keep.join(newline);
}

export function editPhonePopup({ source, block, onSave }) {
  return openSheet('스마트폰 · 알림 팝업', close => {
    const room = el('input', { type:'text', maxlength:48, 'aria-label':'카톡방 이름', value:block.chatRoom || '' });
    const rows = el('textarea', { rows:4, 'aria-label':'알림 팝업 메시지', placeholder:'0.55초 | 이준 | 야\n0.85초 | 이준 | 자?\n0.85초 | 이준 | 자냐고' });
    rows.value = cleanPhoneArrivals(block.arrivals).map(m => `${m.delayMs / 1000}초 | ${m.from} | ${m.text}`).join('\n');
    const field = (label, input) => el('label', { class:'field' }, el('span', { class:'field-label', text:label }), input);
    const error = el('p', { class:'form-error', role:'status' });
    const form = el('form', { class:'stack' }, field('카톡방 이름 (선택)', room),
      field('간격 | 보낸 사람 | 메시지', rows),
      el('p', { class:'hint', text:'한 줄에 알림 하나. 바로 다음에 같은 이름의 카톡 블록을 놓으면 그 방으로 이어져요. 알림을 끄려면 이 칸을 비워 주세요.' }),
      error, el('button', { type:'submit', class:'btn primary', text:'저장' }));
    form.addEventListener('submit', e => {
      e.preventDefault();
      const next = patchPhonePopup(source, { room:room.value, rows:rows.value });
      if (next === null) { error.textContent = '예시처럼 간격·보낸 사람·메시지를 적어 주세요. 최대 10개까지 돼요.'; return; }
      if (onSave(next) !== false) close();
      else error.textContent = '원고가 바뀌었어요. 스마트폰 블록을 다시 열어 주세요.';
    });
    return [form];
  });
}
