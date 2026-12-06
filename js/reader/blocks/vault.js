/** Standalone, keyboard-accessible author puzzles. Only the successful choice advances. */
import { el } from '../dom.js';
import { VAULT_LABELS } from '../../engine/vault.js';
import { precision } from './vault-precision.js';
import { visual } from './vault-visual.js';
import { hands } from './vault-hands.js';

const DRAW = {...precision,...visual,...hands};

export function drawVaultPuzzle(block, ctx) {
  const title = ctx.text(block.title || VAULT_LABELS[block.puzzle] || '잠금장치');
  const status = el('p',{class:'vp-status',role:'status','aria-live':'polite'});
  const body = el('div',{class:'vp-body'});
  const success = () => ctx.text(block.success?.text || '철컥, 장치가 열렸다.');
  const say = (text) => { status.textContent = text; };
  const card = el('section',{class:'b-vault-puzzle','aria-label':title},
    el('header',{class:'vp-header'},el('small',{text:'ARCHIVE // PUZZLE'}),el('h3',{text:title})),
    block.prompt ? el('p',{class:'vp-prompt',text:ctx.text(block.prompt)}) : null,body,status);
  let done = ctx.chosen !== undefined;
  if (done) {
    body.hidden = true;
    say(success());
    ctx.append(card);
    return 1;
  }
  if (block.hint) card.append(el('details',{class:'vp-hint'},
    el('summary',{text:'힌트 보기'}),el('p',{text:ctx.text(block.hint)})));
  ctx.append(card);
  const finish = () => {
    if (done) return;
    done = true;
    card.classList.add('vp-solved');
    body.inert = true;
    say(success());
    ctx.onChoose(0);
  };
  if (block.data && DRAW[block.puzzle]) DRAW[block.puzzle](block,{body,ctx,finish,say});
  else {
    // Defensive fallback on a pre-existing malformed draft; publishing also blocks invalid settings.
    say('이 장치의 설정을 읽을 수 없어요.');
    body.append(el('button',{type:'button',class:'btn',text:'계속',onclick:finish}));
  }
  return 1;
}
