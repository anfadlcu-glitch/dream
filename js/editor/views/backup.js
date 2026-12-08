// 백업: JSON 파일로 저장하기 / 복사하기
import { el, confirmButton } from '../../reader/dom.js';
import { fold, toast } from '../ui.js';
import { previousWork } from '../works.js?v=paperfont1';
import { parseReplacement, publishedReplacement, readReplacementFile } from '../backup-restore.js';
import * as api from '../../platform/api.js?v=feedback1';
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
      toast('다운로드를 요청했어요. 안 보이면 복사하기나 최신 발행본 가져오기를 이용해 주세요.');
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

  const incoming = el('input', { type: 'file', accept: '.json,.txt,application/json,text/plain', class: 'visually-hidden', 'aria-label': '교체할 원고 파일' });
  const paste = el('textarea', { rows: 4, class: 'code', 'aria-label': '교체할 JSON 붙여넣기', placeholder: '백업 JSON 전체를 붙여 넣으세요.' });
  const feedback = el('p', { class: 'hint', role: 'status' });
  const install = (raw, message) => {
    const result = ctx.replaceDraft(raw);
    if (result.story) toast(message);
    else feedback.textContent = result.errors[0] ?? '원고를 바꾸지 못했어요.';
  };
  let prepared = null;
  let version = 0;
  const clear = () => {
    prepared = null;
    apply.hidden = true;
    feedback.textContent = '';
    return ++version;
  };
  const apply = el('button', { type: 'button', class: 'btn primary', text: '이 원고로 교체하기', hidden: true, onclick: () => {
    if (prepared) install(prepared, '이 기기 원고를 바꿨어요. 공개본은 그대로예요.');
  } });
  const ready = (story, message) => {
    prepared = story;
    feedback.textContent = message + ' 확인 후 눌러야 원고가 바뀌어요.';
    apply.hidden = false;
  };
  incoming.addEventListener('change', async () => {
    const file = incoming.files?.[0];
    incoming.value = '';
    if (!file) return;
    const token = clear();
    try {
      const raw = parseReplacement(await readReplacementFile(file), ctx.story.meta.id);
      if (token === version) ready(raw, file.name);
    } catch (e) {
      if (token === version) feedback.textContent = e.message || '파일을 열 수 없어요. JSON 붙여넣기로 시도해 주세요.';
    }
  });
  const preparePaste = el('button', { type: 'button', class: 'btn', text: '붙여넣은 JSON 확인', onclick: () => {
    clear();
    try { ready(parseReplacement(paste.value, ctx.story.meta.id), '붙여넣은 JSON을 읽었어요.'); }
    catch (e) { feedback.textContent = e.message; }
  } });
  paste.addEventListener('input', clear);
  const latest = el('button', { type: 'button', class: 'btn', text: '최신 발행본 가져오기', onclick: async () => {
    const token = clear();
    latest.disabled = true;
    feedback.textContent = '발행본을 확인하는 중…';
    try {
      const { story } = await publishedReplacement(api, ctx.storage, ctx.story.meta.id);
      if (token === version) ready(story, '같은 작품의 최신 발행본을 찾았어요.');
    } catch (e) {
      if (token === version) feedback.textContent = e.message || '발행본을 가져오지 못했어요.';
    } finally { latest.disabled = false; }
  } });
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
      latest,
      el('p', { class: 'hint', text: '파일이 안 받아지면 최신 발행본을 바로 가져오세요. 내 계정의 같은 작품만 가능해요.' }),
      incoming,
      el('button', { class: 'btn small', type: 'button', text: '교체 파일 고르기', onclick: () => incoming.click() }),
      fold('JSON 붙여넣기로 교체', el('div', {}, paste, preparePaste)),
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
