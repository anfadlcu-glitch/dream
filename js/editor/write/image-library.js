import { el, confirmButton } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';
import {
  encodeWriterImage, IMAGE_ALT_MAX, IMAGE_LIBRARY_MAX_ITEMS,
  PHOTO_TREATMENTS, imageIsUsed, imageTag, libraryUsage, newImageId, putImageAsset,
} from './image-assets.js';

/** 파일 후보와 본문 배치 양식을 고르는 시트. 업로드는 브라우저 로컬에만 남겨요. */
export function openImageLibrary({ assets, text, pickedText, isAssigned, onUpdate }) {
  let shelf = { ...assets };
  let selectedId = '';
  let selected = null;
  let decodeToken = 0;
  let pending = false;
  const status = el('p', { class: 'w-photo-status hint', 'aria-live': 'polite' });
  const budget = el('p', { class: 'hint w-photo-budget' });
  const list = el('ul', { class: 'w-photo-items', 'aria-label': '내 사진 보관함' });
  const preview = el('div', { class: 'w-photo-preview' });
  const file = el('input', { class: 'w-photo-file', type: 'file', accept: 'image/png,image/jpeg,image/webp,image/avif', 'aria-label': '기기에서 사진 고르기' });
  const alt = el('input', { type: 'text', maxlength: IMAGE_ALT_MAX, placeholder: '예: 계단 아래 놓인 빨간 우산', required: true });
  const caption = el('input', { type: 'text', maxlength: IMAGE_ALT_MAX, placeholder: '선택 사항', value: String(pickedText ?? '').replace(/\s+/g, ' ').slice(0, IMAGE_ALT_MAX) });
  const preset = el('select', { 'aria-label': '사진 연출' }, PHOTO_TREATMENTS.map((x) => el('option', { value: x.tag, text: x.title })));
  const presetNote = el('p', { class: 'hint w-photo-preset-note' });
  const pickedId = el('input', { type: 'text', readonly: true, 'aria-label': '사진 ID' });
  const copy = el('button', { class: 'btn ghost small', type: 'button', text: 'ID 복사', onclick: async () => {
    try {
      await navigator.clipboard.writeText(pickedId.value);
      report('사진 ID를 복사했어요.');
    } catch {
      pickedId.focus();
      pickedId.select();
      report('사진 ID를 선택했어요. 복사해 주세요.');
    }
  } });
  const insert = el('button', { class: 'btn primary', type: 'button', text: '본문에 넣기', onclick: () => apply(true) });
  const backdrop = el('button', { class: 'btn ghost', type: 'button', text: '여기부터 배경으로', onclick: () => apply('backdrop') });
  const store = el('button', { class: 'btn ghost', type: 'button', text: '보관만 하기', onclick: () => apply(false) });
  const deleteArea = el('div', { class: 'w-photo-remove' });

  const controls = el('section', { class: 'w-photo-controls', hidden: true },
    preview,
    field('사진 대체 설명 (필수)', alt, '눈에 보이는 단서를 한 문장으로 적어 주세요.'),
    field('본문 설명', caption, '독자에게 적어 보여 줄 문장이 있으면 적어 주세요.'),
    field('사진 연출', preset),
    presetNote,
    el('div', { class: 'w-photo-id-row', hidden: true }, pickedId, copy),
    el('p', { class: 'hint w-photo-reuse', hidden: true, text: '[기록비교]의 이전사진: 또는 이후사진:에 위 ID를 적어 이 사진을 다시 쓸 수 있어요.' }),
    el('div', { class: 'row-tools' }, insert, backdrop, store),
    el('p', { class: 'hint', text: '「여기부터 배경으로」는 작품 정보에서 읽는 화면을 「한 화면」으로 고른 작품에서 보여요.' }),
    deleteArea,
  );

  const area = el('div', { class: 'w-photo-library' },
    el('p', { class: 'hint', text: '사진은 이 기기에서 다시 압축해요. 원본과 촬영 정보는 저장하지 않아요. 원고에 사용한 사진만 발행·작품 JSON에 들어가요.' }),
    el('label', { class: 'w-photo-file-label' }, el('strong', { text: '파일에서 고르기' }), file),
    el('p', { class: 'hint', text: 'PNG·JPEG·WebP·AVIF · 압축 후 1장 220KB, 작품당 8장 / 1MB까지' }),
    budget, list, controls, status,
  );
  const close = openSheet('사진 넣기', () => [area]);

  function report(message, error = false) {
    status.textContent = message;
    status.classList.toggle('is-error', error);
  }
  function field(label, node, help) {
    return el('label', { class: 'w-photo-field' }, el('strong', { text: label }), node, help ? el('small', { class: 'hint', text: help }) : null);
  }
  function syncBusy() {
    insert.disabled = backdrop.disabled = store.disabled = pending;
    area.setAttribute('aria-busy', String(pending));
  }
  function syncList() {
    const { count, chars } = libraryUsage(shelf);
    budget.textContent = `보관함 ${count} / ${IMAGE_LIBRARY_MAX_ITEMS}장 · ${Math.ceil(chars / 1000).toLocaleString('ko-KR')} / 1,000KB`;
    list.hidden = count === 0;
    list.replaceChildren(...Object.entries(shelf).map(([id, image]) => el('li', {},
      el('button', {
        class: 'w-photo-pick', type: 'button', 'aria-pressed': String(id === selectedId),
        onclick: () => {
          decodeToken += 1;
          pending = false;
          syncBusy();
          select(id, image);
          report('');
        },
      }, el('img', { src: image.data, alt: '', width: 48, height: 48 }),
      el('span', {}, el('strong', { text: image.alt || '설명 없음' }), el('small', { text: id }))))));
  }
  function syncPreview() {
    const effect = PHOTO_TREATMENTS.find(({ tag }) => tag === preset.value) ?? PHOTO_TREATMENTS[0];
    preview.dataset.treatment = effect.tag;
    presetNote.textContent = effect.detail;
  }
  function select(id, image) {
    selectedId = id;
    selected = image;
    alt.value = image?.alt ?? '';
    controls.hidden = !image;
    syncList();
    if (!image) return;
    preview.replaceChildren(el('img', { src: image.data, alt: '선택한 사진 미리보기', decoding: 'async' }));
    pickedId.value = id;
    pickedId.parentElement.hidden = !id;
    controls.querySelector('.w-photo-reuse').hidden = !id;
    store.textContent = id ? '설명 저장' : '보관만 하기';
    syncPreview();
    const used = id && (imageIsUsed(text, id) || isAssigned?.(id));
    deleteArea.replaceChildren();
    if (used) {
      deleteArea.append(el('small', { class: 'hint', text: '이 사진은 현재 원고가 사용 중이에요. 사용한 곳을 지우기 전에는 삭제할 수 없어요.' }));
    } else if (id) {
      deleteArea.append(confirmButton({
        label: '보관함에서 빼기', confirmLabel: '다시 눌러 제거',
        className: 'btn ghost small', onConfirm: () => {
          const next = { ...shelf };
          delete next[id];
          if (!onUpdate(next, '')) return report('원고가 바뀌었어요. 사진 창을 다시 열어 주세요.', true);
          shelf = next;
          select('', null);
          report('이 원고의 사진 보관함에서 뺐어요.');
        },
      }), el('small', { class: 'hint', text: '이전 버전의 원고에서 이 ID를 썼다면 그 사진도 보이지 않을 수 있어요.' }));
    }
  }
  function apply(insertTag) {
    if (!selected || pending) return;
    try {
      const id = selectedId || newImageId(shelf);
      const next = putImageAsset(shelf, id, { data: selected.data, alt: alt.value });
      const tag = insertTag === 'backdrop' ? `[배경: 사진] ${id}` : insertTag ? imageTag(preset.value, id, caption.value) : '';
      if (!onUpdate(next, tag)) return report('원고가 바뀌었어요. 사진 창을 다시 열어 주세요.', true);
      if (insertTag) return close();
      shelf = next;
      select(id, next[id]);
      report('이 원고의 사진 보관함에 저장했어요.');
    } catch (error) {
      report(error.message, true);
      if (!alt.value.trim()) alt.focus();
    }
  }
  preset.addEventListener('change', syncPreview);
  file.addEventListener('change', async () => {
    const source = file.files?.[0];
    file.value = '';
    if (!source) return;
    const token = ++decodeToken;
    pending = true;
    syncBusy();
    report('이 기기에서 사진 압축 중…');
    try {
      const { data, width, height } = await encodeWriterImage(source);
      if (token !== decodeToken || !area.isConnected) return;
      const duplicate = Object.entries(shelf).find(([, image]) => image.data === data);
      if (duplicate) {
        select(...duplicate);
        report('이미 보관한 사진이라 같은 ID를 쓸게요.');
      } else {
        select('', { data, alt: '' });
        report(`사진 준비됨 · ${width} × ${height}px · ${Math.ceil(data.length / 1000)}KB (저장 기준)`);
      }
    } catch (error) {
      if (token === decodeToken && area.isConnected) report(error.message, true);
    } finally {
      if (token === decodeToken) {
        pending = false;
        syncBusy();
      }
    }
  });
  syncList();
}
