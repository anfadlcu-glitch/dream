/**
 * 미리보기: 처음부터 / 특정 장면부터 / 변수를 정해 둔 상태로
 * 독자 화면과 똑같은 렌더러를 씁니다. 세이브와 엔딩 도감에는 기록하지 않아요.
 */
import { el } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';
import { selectBox, numberInput, field, fold } from '../ui.js';
import { sceneLabel } from '../model.js?v=meteor1';
import { blockSummary } from '../studio.js?v=meteor1';

export function openPreviewSheet(ctx, { sceneId = '', blockIndex = -1 } = {}) {
  const story = ctx.story;
  const selected = story.scenes[sceneId]?.blocks[blockIndex];
  const options = { sceneId: sceneId || '', blockIndex: selected ? blockIndex : -1, vars: {} };
  for (const [id, v] of Object.entries(story.variables)) options.vars[id] = v.type === 'flag' ? Boolean(v.initial) : Number(v.initial ?? 0);

  const varFields = Object.entries(story.variables).map(([id, v]) => (v.type === 'flag'
    ? field(v.label ?? id, selectBox([{ value: 'false', label: '아니오' }, { value: 'true', label: '예' }], String(options.vars[id]), (val) => { options.vars[id] = val === 'true'; }))
    : field(v.label ?? id, numberInput(options.vars[id], (val) => { options.vars[id] = Number(val) || 0; }))));

  openSheet('미리보기', (close) => [
    field('어디서부터?', selectBox(
      [{ value: '', label: '작품 처음부터' },
        ...(selected ? [{ value: '__current_block', label: `현재 ${blockIndex + 1}번 블록 · ${blockSummary(selected, story).label}` }] : []),
        ...Object.keys(story.scenes).map((id) => ({ value: id, label: sceneLabel(story, id) }))],
      selected ? '__current_block' : options.sceneId,
      (val) => {
        options.sceneId = val === '__current_block' ? sceneId : val;
        options.blockIndex = val === '__current_block' ? blockIndex : -1;
      },
    )),
    varFields.length
      ? fold('변수 값 정해 두기 (예: 호감도 50인 상태로 테스트)', el('div', { class: 'inline wrap' }, varFields), false)
      : null,
    el('button', { class: 'btn primary big', type: 'button', text: '▶ 미리보기 시작', onclick: (event) => {
      close();
      ctx.startPreview({ sceneId: options.sceneId, blockIndex: options.blockIndex, vars: { ...options.vars } }, event);
    } }),
    el('p', { class: 'hint', text: '드림주 이름은 기본값으로 나와요. 미리보기는 세이브·엔딩 도감에 기록되지 않아요.' }),
  ].filter(Boolean));
}
