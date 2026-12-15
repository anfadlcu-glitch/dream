import { el } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';
import { toast } from '../ui.js';

export function openWriterBackup(story, hasIssues = false) {
  const json = JSON.stringify(story, null, 2);
  const fileName = `${(story.meta?.title || '').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40) || 'DREAM-원고'}.json`;
  const source = el('textarea', { class: 'code', rows: 6, readonly: true, 'aria-label': '백업 JSON' });
  source.value = json;
  const download = () => {
    try {
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const link = el('a', { href: url, download: fileName });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch {
      toast('파일을 저장하지 못했어요. 아래 JSON을 복사해 보관해 주세요.');
    }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(json); toast('백업 JSON을 복사했어요.'); }
    catch { source.focus(); source.select(); toast('선택한 JSON을 직접 복사해 주세요.'); }
  };
  openSheet('JSON 백업(내보내기)', () => [
    el('p', { class: 'hint', text: hasIssues
      ? '문법 오류가 있는 연출은 백업에 빠질 수 있어요. 원문도 따로 보관해 주세요.'
      : '현재 원고의 작품 데이터예요. JSON 불러오기로 다시 열 수 있어요.' }),
    el('div', { class: 'w-row' },
      el('button', { class: 'btn primary', type: 'button', text: 'JSON 다운로드', onclick: download }),
      el('button', { class: 'btn', type: 'button', text: '복사하기', onclick: copy })),
    source,
  ]);
}
