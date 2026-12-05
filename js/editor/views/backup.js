// 백업: JSON 파일로 저장하기 / 복사하기
import { el } from '../../reader/dom.js';
import { fold, toast } from '../ui.js';
import { normalizeStoryImages } from '../../engine/image-assets.js';

export function backupView(ctx) {
  const backup = { ...ctx.story };
  const photos = normalizeStoryImages(ctx.story, ctx.story.assets);
  if (Object.keys(photos).length) backup.assets = photos;
  else delete backup.assets;
  const json = JSON.stringify(backup, null, 2);
  const fileName = `${ctx.story.meta.title.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 40) || 'story'}.json`;
  const area = el('textarea', { class: 'code', rows: 10, readonly: true, 'aria-label': '작품 JSON' });
  area.value = json;

  const download = () => {
    try {
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      const a = el('a', { href: url, download: fileName });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast('파일을 저장했어요. 안 보이면 아래 「복사하기」를 써 주세요.');
    } catch {
      toast('이 브라우저에서는 파일 저장이 막혀 있어요. 「복사하기」를 써 주세요.');
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json);
      toast('복사했어요. 메모장이나 메일에 붙여 넣어 보관하세요.');
    } catch {
      area.closest('details').open = true;
      area.focus();
      area.select();
      toast('자동 복사가 막혀 있어요. 아래 글을 길게 눌러 직접 복사해 주세요.');
    }
  };

  return el('div', { class: 'view' },
    el('section', { class: 'card' },
      el('p', { class: 'view-intro', text: '작품은 이 브라우저에만 저장돼요. 브라우저 기록을 지우거나 다른 기기로 옮기면 사라지니까, 자주 백업해 두세요.' }),
      el('button', { class: 'btn primary big', type: 'button', text: '⬇ JSON 파일로 저장', onclick: download }),
      el('button', { class: 'btn', type: 'button', text: '📋 복사하기', onclick: copy }),
      el('p', { class: 'hint', text: '불러오기는 첫 화면(← 목록)의 「JSON 불러오기」에서 할 수 있어요. 인앱 브라우저에서는 파일 저장이 안 될 수 있어요.' }),
    ),
    fold('JSON 내용 보기', area),
  );
}
