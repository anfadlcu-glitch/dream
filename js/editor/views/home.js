// 첫 화면: 내 작품 목록, 새 작품, 샘플로 연습, JSON 불러오기
import { el, confirmButton } from '../../reader/dom.js';
import { formatDate, fold, toast } from '../ui.js';
import { listWorks, deleteWork } from '../works.js?v=meteor1';

export function homeView({ storage, onOpen, onNew, onSample, onImport, importOpen = false }) {
  const works = listWorks(storage);

  const file = el('input', { type: 'file', accept: '.json,.txt,application/json,text/plain', class: 'visually-hidden', 'aria-label': 'JSON 파일 고르기' });
  file.addEventListener('change', () => {
    const f = file.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => onImport(String(reader.result));
    reader.onerror = () => toast('파일을 읽지 못했어요');
    reader.readAsText(f);
    file.value = '';
  });
  const pasteArea = el('textarea', { rows: 5, placeholder: '백업해 둔 JSON 내용을 붙여 넣으세요', 'aria-label': 'JSON 붙여넣기' });

  return el('div', { class: 'screen ed-home' },
    el('p', { class: 'eyebrow', text: '작가 에디터' }),
    el('h1', { class: 'screen-title', text: '내 작품' }),
    storage.isPersistent()
      ? el('p', { class: 'screen-sub', text: '작품은 이 브라우저에만 저장돼요. 백업 탭에서 가끔 JSON으로 저장해 두세요.' })
      : el('p', { class: 'warn-banner', text: '⚠ 이 브라우저에서는 저장이 막혀 있어요. 창을 닫으면 작업이 사라져요! 사파리·크롬에서 열거나, 꼭 백업해 주세요.' }),
    works.length
      ? el('ul', { class: 'work-list' }, works.map((w) => el('li', { class: 'work' },
        el('button', { class: 'work-open', type: 'button', onclick: () => onOpen(w.id) },
          el('strong', { text: w.title || '제목 없음' }),
          el('small', { text: `마지막 수정 ${formatDate(w.updatedAt)}` }),
        ),
        confirmButton({ label: '삭제', confirmLabel: '정말 삭제?', className: 'btn small ghost', onConfirm: () => {
          deleteWork(storage, w.id);
          onOpen(null);
        } }),
      )))
      : el('p', { class: 'empty-note', text: '아직 작품이 없어요. 새로 만들거나 샘플로 연습해 보세요.' }),
    el('div', { class: 'menu-buttons' },
      el('button', { class: 'btn primary big', type: 'button', text: '+ 새 작품 만들기', onclick: onNew }),
      el('button', { class: 'btn', type: 'button', text: '샘플 작품으로 연습하기', onclick: onSample }),
      el('button', { class: 'btn', type: 'button', text: '⬆ JSON 파일 불러오기', onclick: () => file.click() }),
      file,
    ),
    fold('JSON을 붙여 넣어 불러오기', el('div', { class: 'menu-buttons' },
      pasteArea,
      el('button', { class: 'btn', type: 'button', text: '불러오기', onclick: () => onImport(pasteArea.value) }),
    ), importOpen),
    el('a', { class: 'btn ghost', href: './', text: '독자 화면으로 →' }),
  );
}
