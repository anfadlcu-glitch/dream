// Only this public work has an approved spoiler-free excerpt. Do not pull later
// scenes, player substitutions, names or ending data into the shared image.
import { el } from '../reader/dom.js';
import { drawRulesCard, showCardSheet } from '../reader/card-image.js';
import { workHref } from './transition.js';

export const RULES_WORK_ID = 'd9e98ff8-12ea-4c56-9b53-d7586eea0c79';
const POSTER_TITLE = '지하 3층 유실물 보관소 야간 근무 수칙';

export function pickShareableRules(work, story) {
  if (work?.id !== RULES_WORK_ID || work.visibility !== 'public' || work.blinded) return null;
  const poster = story?.scenes?.s_apply?.blocks?.find((b) => b.type === 'poster' && b.title === POSTER_TITLE);
  if (!poster || !Array.isArray(poster.lines) || poster.lines.length !== 4) return null;
  const rules = poster.lines.map((line, i) => {
    const m = typeof line === 'string' && line.match(/^(\d{1,2})[.)]\s+(.+)$/);
    return m && Number(m[1]) === i + 1 && m[2].length <= 92
      ? m[2].replace(/\*([^*]+)\*/g, '$1') : '';
  });
  return rules.every(Boolean) ? { poster, rules } : null;
}

export function rulesShareControl(selection) {
  const status = el('span', { class: 'ps-share-status', role: 'status' });
  const button = el('button', { class: 'btn ghost ps-share-btn', type: 'button', text: '근무 수칙 공유' });
  let busy = false;
  button.addEventListener('click', async (event) => {
    event.stopPropagation();
    if (busy) return;
    busy = true;
    button.setAttribute('aria-busy', 'true');
    status.textContent = '';
    try {
      const card = await drawRulesCard(selection.rules);
      if (!button.isConnected) return;
      button.focus({ preventScroll: true });
      await showCardSheet(card, {
        title: '야간 근무 수칙',
        fileName: 'DREAM-야간-근무-수칙.png',
        shareUrl: new URL(workHref(RULES_WORK_ID), location.href).href,
        alt: `지하 3층 유실물 보관소 야간 근무 수칙. ${selection.rules.map((s, i) => `${i + 1}. ${s}`).join(' ')}`,
      });
    } catch {
      status.textContent = '이미지를 만들지 못했어요. 다시 시도해 주세요.';
    } finally {
      busy = false;
      button.removeAttribute('aria-busy');
    }
  });
  return el('div', { class: 'ps-share' }, button, status);
}
