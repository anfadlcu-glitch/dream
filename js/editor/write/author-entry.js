import { el } from '../../reader/dom.js';
import { formatDate } from '../ui.js';
import { importWork } from '../works.js?v=stg19';

export const MAX_WRITER_JSON = 5 * 1024 * 1024;
const SIZE_ERROR = '5MB 이하의 작품 JSON을 불러올 수 있어요.';

export function importWriterJSON(storage, source) {
  if (typeof source !== 'string') return { story: null, errors: ['작품 JSON을 넣어 주세요.'] };
  if (source.length > MAX_WRITER_JSON || new TextEncoder().encode(source).length > MAX_WRITER_JSON) {
    return { story: null, errors: [SIZE_ERROR] };
  }
  const json = source.trim(); // also ignores UTF-8 BOM
  if (!json) return { story: null, errors: ['작품 JSON을 붙여 넣어 주세요.'] };
  let raw;
  try { raw = JSON.parse(json); } catch {
    return { story: null, errors: ['작품 JSON을 읽지 못했어요. 백업 전체를 골랐는지 확인해 주세요.'] };
  }
  return importWork(storage, raw, Date.now(), { persistentOnly: true });
}

export function writingEntryRoute(search) {
  const query = new URLSearchParams(search);
  const importOpen = query.get('mode') === 'json';
  const id = query.get('id');
  if (importOpen || query.has('entry')) return { id: null, importOpen, missing: false };
  const valid = id && /^[a-zA-Z0-9_-]{1,60}$/.test(id);
  return { id: valid ? id : null, importOpen: false, missing: Boolean(id && !valid) };
}

export function recentWriting(lastId, drafts, available) {
  return drafts.find((draft) => draft.id === lastId && available(draft.id)) ??
    drafts.find((draft) => available(draft.id)) ?? null;
}

function readFile(file) {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => resolve(String(reader.result)));
    reader.addEventListener('error', reject);
    reader.readAsText(file);
  });
}

export function authorEntryView({ recent, missing = false, importOpen = false, onNew, onPlain, onExample, onContinue, onList, onImport, onImported }) {
  const pick = el('input', { type: 'file', class: 'visually-hidden', accept: '.json,.txt,application/json,text/plain', 'aria-label': 'JSON 파일 선택', tabindex: '-1' });
  const choose = el('button', { type: 'button', class: 'btn', text: '파일 고르기', onclick: () => pick.click() });
  const paste = el('textarea', {
    class: 'author-entry-paste', rows: 5, autocapitalize: 'off', spellcheck: 'false',
    'aria-label': 'JSON 내용 붙여넣기', placeholder: '작품 JSON 전체를 붙여 넣으세요.',
  });
  const note = el('p', { class: 'author-entry-message', role: 'status' });
  const form = el('form', { class: 'author-entry-form' },
    el('label', { class: 'author-entry-field' }, el('span', { text: 'JSON 붙여넣기' }), paste),
    el('button', { type: 'submit', class: 'btn primary', text: '붙여넣은 JSON 열기' }));

  const setBusy = (busy) => {
    choose.disabled = paste.disabled = form.querySelector('button').disabled = busy;
    form.setAttribute('aria-busy', String(busy));
  };
  async function load(read) {
    setBusy(true);
    note.textContent = '작품을 확인하는 중…';
    try {
      const result = onImport(await read());
      if (result.story) {
        note.textContent = result.copied ? '기존 원고는 그대로 두고 사본을 열어요.' : '스튜디오에서 작품을 열어요.';
        onImported(result.story);
        return;
      }
      note.textContent = result.errors?.[0] ?? '작품을 열 수 없어요.';
    } catch {
      note.textContent = '파일을 읽지 못했어요. 파일을 다시 고르거나 내용 전체를 붙여 넣어 주세요.';
    }
    setBusy(false);
  }

  pick.addEventListener('change', () => {
    const file = pick.files?.[0];
    pick.value = '';
    if (!file) return;
    if (file.size > MAX_WRITER_JSON) { note.textContent = SIZE_ERROR; return; }
    void load(() => readFile(file));
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void load(() => paste.value);
  });

  const panel = el('section', { class: 'author-entry-import', id: 'author-json-import', hidden: !importOpen },
    el('h2', { text: '작품 JSON 가져오기' }),
    el('p', { class: 'hint', text: '파일을 고르거나 내용을 붙여 넣으세요. 장면과 연출을 그대로 가져와 글쓰기에서 열어요. 아직 발행되지는 않아요.' }),
    choose, pick, el('p', { class: 'hint', text: '.json 또는 .json.txt · 최대 5MB' }), form, note);
  const importButton = el('button', {
    type: 'button', class: 'author-entry-choice', 'aria-controls': panel.id, 'aria-expanded': String(importOpen),
    onclick: () => {
      panel.hidden = !panel.hidden;
      importButton.setAttribute('aria-expanded', String(!panel.hidden));
      if (!panel.hidden && choose.getBoundingClientRect().bottom > innerHeight) panel.scrollIntoView({ block: 'nearest' });
    },
  }, el('strong', { text: 'JSON 불러오기' }), el('span', { text: '백업 파일 · 붙여넣기' }));
  return el('main', { class: 'author-entry' },
    el('div', { class: 'author-entry-top' },
      el('a', { class: 'author-entry-back', href: './', text: '‹ DREAM 홈' })),
    el('p', { class: 'author-entry-kicker', text: 'DREAM 작가 공간' }),
    el('h1', { text: '글쓰기' }),
    el('p', { class: 'author-entry-intro', text: '어떻게 시작할까요?' }),
    missing ? el('p', { class: 'hint', role: 'status', text: '이 브라우저에서 그 원고를 찾지 못했어요.' }) : null,
    el('div', { class: 'author-entry-grid' },
      el('button', { class: 'author-entry-choice is-primary', type: 'button', onclick: onPlain },
        el('strong', { text: '일반 글 쓰기' }), el('span', { text: '제목과 본문만 · 스크롤로 읽기' })),
      el('button', { class: 'author-entry-choice', type: 'button', onclick: onNew },
        el('strong', { text: '인터랙티브 글 쓰기' }), el('span', { text: '대사·연출·선택지 넣기' })),
    ),
    el('div', { class: 'author-entry-import-jump' }, importButton),
    panel,
    recent ? el('button', { class: 'author-entry-recent btn', type: 'button', onclick: () => onContinue(recent.id) },
      el('strong', { text: '최근 원고 이어 쓰기' }), el('span', { text: recent.title || '제목 없음' }),
      Number.isFinite(recent.updatedAt) ? el('small', { class: 'hint', text: formatDate(recent.updatedAt) }) : null) : null,
    el('div', { class: 'author-entry-links' },
      el('button', { class:'btn ghost', type:'button', onclick:onList, text:'내 작품 목록' }),
      el('button', { class: 'btn ghost', type: 'button', text: '샘플로 연습하기', onclick: onExample })),
  );
}
