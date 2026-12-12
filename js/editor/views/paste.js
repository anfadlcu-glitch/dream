// 원고 붙여넣기 창: 붙여 넣은 글을 블록으로 바꿔 장면 끝에 추가
import { el } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';
import { textArea, toast } from '../ui.js';
import { convertManuscript } from '../convert.js?v=meteor1';
import { BLOCK_LABELS, sceneLabel } from '../model.js?v=meteor1';

export function openPasteSheet(ctx, sceneId) {
  const scene = ctx.story.scenes[sceneId];
  let result = convertManuscript('', ctx.story);
  const summary = el('p', { class: 'paste-summary', 'aria-live': 'polite', text: '아직 붙여 넣은 글이 없어요.' });
  const button = el('button', { class: 'btn primary big', type: 'button', text: `「${sceneLabel(ctx.story, sceneId)}」 끝에 추가`, disabled: true });

  const update = (text) => {
    result = convertManuscript(text, ctx.story);
    const parts = Object.entries(result.counts).map(([t, n]) => `${BLOCK_LABELS[t].label} ${n}`);
    const newNames = Object.values(result.newCharacters).map((c) => c.name);
    summary.textContent = parts.length
      ? `→ ${parts.join(' · ')}${newNames.length ? ` / 새 캐릭터: ${newNames.join(', ')}` : ''}`
      : '아직 붙여 넣은 글이 없어요.';
    button.disabled = result.blocks.length === 0;
  };

  openSheet('원고 붙여넣기', (close) => {
    button.addEventListener('click', () => {
      Object.assign(ctx.story.characters, result.newCharacters);
      // 새 장면에 처음부터 있던 빈 지문 하나는 치워 줌
      if (scene.blocks.length === 1 && scene.blocks[0].type === 'narration' && !scene.blocks[0].text?.trim()) scene.blocks = [];
      scene.blocks.push(...result.blocks);
      ctx.changed();
      close();
      ctx.refresh();
      const dialogues = result.counts.dialogue ?? 0;
      toast(`블록 ${result.blocks.length}개를 추가했어요.${dialogues ? ' 대사의 말하는 사람을 골라 주세요.' : ''}`);
    });
    return [
      el('ul', { class: 'rules' },
        el('li', {}, el('code', { text: '"대사"' }), ' → 대사 (줄 전체를 따옴표로)'),
        el('li', {}, el('code', { text: '[카톡] 이름: 내용' }), ' → 메신저 (이름이 "나"면 드림주)'),
        el('li', {}, el('code', { text: '[시스템] 내용' }), ' → 시스템창'),
        el('li', {}, '나머지 → 지문 (빈 줄로 문단 나눔)'),
      ),
      textArea('', update, { rows: 8, placeholder: '여기에 원고를 붙여 넣으세요', 'aria-label': '원고' }),
      summary,
      button,
    ];
  });
}
