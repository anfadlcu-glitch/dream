import { el } from './dom.js';
import { STORY_VN_REJECT_MSG } from '../engine/story-vn.js?v=2';

// Shared by the reader and the visual editor's playback preview.
export function makeStoryVnRing(scene, { text = value => value, active = true, reduceMotion = false, onConnect, onReject } = {}) {
  const label = el('p', { class:'vn-ring-label', text:text(scene.speaker) });
  const body = el('p', { class:'vn-ring-text', text:text(scene.text) });
  const icon = el('span', { class:'vn-ring-icon', text:'☎️', 'aria-hidden':'true' });
  const card = el('div', { class:'vn-ring-card', tabindex:'-1' }, icon, label, body);
  const node = el('div', { class:'vn-ring-wrap'+(reduceMotion?' vn-ring-reduced':'') }, card);
  // The two buttons are separate from the outer reader's tap-to-progress surface.
  const target = scene.choices?.[0]?.target;
  const connect = el('button', { class:'vn-ring-connect',type:'button',text:'통화 연결',disabled:!Number.isInteger(target) });
  const reject = el('button', { class:'vn-ring-reject',type:'button',text:'거절' });
  const warning = el('div', { class:'vn-ring-warning',role:'status','aria-live':'polite','aria-atomic':'true' });
  const actions = el('div', { class:'vn-ring-actions' }, connect,reject);
  const setInactive = () => {
    active = false;
    card.classList.remove('vn-ring-active','vn-ring-shake');
    actions.hidden = true;
    warning.replaceChildren();
  };
  card.append(actions, warning);
  if (active) card.classList.add('vn-ring-active');
  else setInactive();
  connect.addEventListener('click',event => {
    event.stopPropagation();
    if (active && Number.isInteger(target)) onConnect?.(target);
  });
  reject.addEventListener('click',event => {
    event.stopPropagation();
    if (!active) return;
    card.classList.remove('vn-ring-shake');
    warning.replaceChildren();
    void card.offsetWidth;
    card.classList.add('vn-ring-shake');
    warning.append(el('p', { text:text(scene.rejectMsg || STORY_VN_REJECT_MSG) }));
    onReject?.(event);
  });
  return { node, setInactive, focus:() => card.focus({preventScroll:true}) };
}
