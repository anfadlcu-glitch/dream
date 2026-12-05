// 백업: JSON 파일로 저장하기 / 복사하기
import { el, confirmButton } from '../../reader/dom.js';
import { fold, toast } from '../ui.js';
import { previousWork } from '../works.js?v=20261206-1';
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

  const incoming = el('input', { type: 'file', accept: '.json,application/json', class: 'visually-hidden', 'aria-label': '교체할 원고 파일' });
  const feedback = el('p', { class: 'hint', role: 'status' });
  const install = (raw, message) => {
    const result = ctx.replaceDraft(raw);
    if (result.story) toast(message);
    else feedback.textContent = result.errors[0] ?? '원고를 바꾸지 못했어요.';
  };
  let prepared = null;
  const apply = el('button', { type: 'button', class: 'btn', text: '이 파일로 내 원고 바꾸기', hidden: true, onclick: () => {
    if (prepared) install(prepared, '이 브라우저의 원고를 바꿨어요. 발행 전에는 독자 화면이 그대로예요.');
  } });
  incoming.addEventListener('change', async () => {
    const file = incoming.files?.[0];
    incoming.value = '';
    if (!file) return;
    prepared = null;
    apply.hidden = true;
    try {
      const raw = JSON.parse(await file.text());
      if (raw?.meta?.id !== ctx.story.meta.id) {
        feedback.textContent = '이 작품의 백업 파일이 아니에요. 다른 작품은 목록에서 불러와 주세요.';
        return;
      }
      prepared = raw;
      feedback.textContent = `${file.name}: 확인 후 내 원고에만 적용할 수 있어요.`;
      apply.hidden = false;
    } catch {
      feedback.textContent = '파일을 읽을 수 없어요. JSON 백업 파일을 골라 주세요.';
    }
  });
  const previous = previousWork(ctx.storage, ctx.story.meta.id);
  return el('div', { class: 'view' },
    el('section', { class: 'card' },
      el('p', { class: 'view-intro', text: '작품은 이 브라우저에만 저장돼요. 브라우저 기록을 지우거나 다른 기기로 옮기면 사라지니까, 자주 백업해 두세요.' }),
      el('button', { class: 'btn primary big', type: 'button', text: '⬇ JSON 파일로 저장', onclick: download }),
      el('button', { class: 'btn', type: 'button', text: '📋 복사하기', onclick: copy }),
      el('p', { class: 'hint', text: '불러오기는 첫 화면(← 목록)의 「JSON 불러오기」에서 할 수 있어요. 인앱 브라우저에서는 파일 저장이 안 될 수 있어요.' }),
    ),
    el('section', { class: 'card' },
      el('h2', { class: 'view-title', text: '같은 작품의 원고 교체' }),
      el('p', { class: 'hint', text: '같은 작품의 JSON만 쓸 수 있어요. 이전 원고는 자동으로 남고, 발행 탭에서 다시 올려야 독자에게 보입니다.' }),
      incoming,
      el('button', { class: 'btn small', type: 'button', text: '교체 파일 고르기', onclick: () => incoming.click() }),
      feedback,
      apply,
      previous ? confirmButton({
        label: '이전 원고로 되돌리기', confirmLabel: '이전 원고로 바꾸기', className: 'btn ghost',
        onConfirm: () => install(previous, '이전 원고로 돌렸어요. 공개본도 돌리려면 발행 탭에서 다시 올려 주세요.'),
      }) : null,
    ),
    fold('JSON 내용 보기', area),
  );
}
