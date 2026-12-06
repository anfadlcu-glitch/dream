// 캐릭터 시트: 이름, 아바타 색, 메신저 표시 이름
import { el, avatar, confirmButton } from '../../reader/dom.js?v=chatprofile1';
import { usedImageIds } from '../../engine/image-assets.js?v=chatprofile1';
import { encodeWriterImage, newImageId, putImageAsset } from '../write/image-assets.js?v=chatprofile1';
import { textInput, field, smallButton, toast } from '../ui.js';
import { addCharacter, removeCharacter, characterUsage, addAffection } from '../model.js';

export function charactersView(ctx) {
  const story = ctx.story;
  const list = el('div', { class: 'cards' });

  for (const [id, c] of Object.entries(story.characters)) {
    const makeAvatar = () => avatar(c, story.assets?.[c.avatarAsset]);
    const file = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/avif', 'aria-label': `${c.name} 프로필 사진` });
    file.hidden = true;
    const openPhoto = () => file.click();
    const preview = el('button', { type: 'button', class: 'char-preview', onclick: openPhoto });
    const changePhoto = el('button', { type: 'button', class: 'btn small ghost', onclick: openPhoto });
    const refreshAvatar = () => {
      preview.replaceChildren(makeAvatar());
      const label = c.avatarAsset ? '프사 바꾸기' : '프사 설정';
      preview.setAttribute('aria-label', `${c.name || '캐릭터'} ${label}`);
      changePhoto.textContent = label;
    };
    refreshAvatar();
    const photoStatus = el('small', { class: 'hint char-photo-status', role: 'status' });
    const stillEditing = () => ctx.story === story && story.characters[id] === c;
    function setPhoto(asset) {
      const old = c.avatarAsset;
      const id = asset ? newImageId(story.assets ?? {}) : null;
      if (id) c.avatarAsset = id; else delete c.avatarAsset;
      try {
        const assets = { ...story.assets };
        if (old && !usedImageIds(story).has(old)) delete assets[old];
        story.assets = id ? putImageAsset(assets, id, asset) : assets;
        if (!Object.keys(story.assets).length) delete story.assets;
      } catch (error) {
        if (old) c.avatarAsset = old; else delete c.avatarAsset;
        throw error;
      }
      refreshAvatar();
      removePhoto.hidden = !c.avatarAsset;
      ctx.changed();
    }
    const removePhoto = el('button', { type: 'button', class: 'btn small ghost', hidden: !c.avatarAsset, text: '프로필 사진 빼기',
      onclick: () => { if (stillEditing()) { setPhoto(null); photoStatus.textContent = '기본 글자 아이콘으로 돌아갔어요.'; } } });
    file.addEventListener('change', async () => {
      const picked = file.files?.[0];
      if (!picked || !stillEditing()) return;
      file.disabled = removePhoto.disabled = preview.disabled = changePhoto.disabled = true;
      photoStatus.textContent = '사진을 줄이는 중…';
      try {
        const { data } = await encodeWriterImage(picked, { avatar: true });
        if (!stillEditing() || !file.isConnected) return;
        setPhoto({ data, alt: `${c.name || '캐릭터'} 프로필 사진` });
        photoStatus.textContent = '이 캐릭터의 카톡에 같은 사진을 사용해요.';
      } catch (error) {
        photoStatus.textContent = error?.message || '사진을 넣지 못했어요.';
      } finally {
        file.value = '';
        file.disabled = removePhoto.disabled = preview.disabled = changePhoto.disabled = false;
      }
    });
    const color = el('input', { type: 'color', 'aria-label': '아바타 색' });
    color.value = c.color ?? '#8a8a9a';
    color.addEventListener('input', () => { c.color = color.value; refreshAvatar(); ctx.changed(); });

    const messengerInput = textInput(c.messengerName, (v) => { c.messengerName = v; ctx.changed(); }, { placeholder: '비우면 이름과 같아요' });
    const affection = Object.entries(story.variables).find(([, v]) => v.character === id);
    const used = characterUsage(story, id);

    list.append(el('section', { class: 'card' },
      el('div', { class: 'card-row char-card-head' }, preview, el('strong', { class: 'grow', text: c.name || '(이름 없음)' }),
        el('div', { class: 'char-appearance' }, changePhoto, el('label', { class: 'color-pick' }, color, el('span', { text: '색' })))),
      file,
      photoStatus,
      field('이름', textInput(c.name, (v) => {
        // 메신저 이름을 따로 안 정했으면(이름과 같으면) 같이 바꿔 줌
        if (!c.messengerName || c.messengerName === c.name) {
          c.messengerName = v;
          messengerInput.value = v;
        }
        c.name = v;
        list.querySelector(`[data-name="${id}"]`)?.replaceChildren(v || '(이름 없음)');
        refreshAvatar();
        ctx.changed();
      })),
      field('메신저에 보이는 이름', messengerInput),
      el('div', { class: 'row-tools' },
        removePhoto,
        affection
          ? el('span', { class: 'badge', text: `♥ ${affection[1].label} 있음` })
          : smallButton('♥ 호감도 만들기', () => {
            addAffection(story, id);
            ctx.changed();
            ctx.refresh();
            toast('호감도 변수를 만들었어요. 선택지의 「호감도·기억 바꾸기」에서 쓸 수 있어요.');
          }),
        confirmButton({ label: '삭제', confirmLabel: used ? `${used}곳에서 쓰는 중. 정말?` : '정말 삭제?', className: 'btn small ghost', onConfirm: () => {
          removeCharacter(story, id);
          ctx.changed();
          ctx.refresh();
        } }),
      ),
    ));
    list.lastElementChild.querySelector('strong').dataset.name = id;
  }

  return el('div', { class: 'view' },
    el('p', { class: 'view-intro', text: '대사와 메신저에 나오는 인물이에요. 드림주(독자)는 따로 만들지 않아도 "나 (드림주)"로 고를 수 있어요.' }),
    list,
    el('button', { class: 'btn primary', type: 'button', text: '+ 캐릭터 추가', onclick: () => {
      addCharacter(story);
      ctx.changed();
      ctx.refresh({ focus: '.cards .card:last-child input[type=text]' });
    } }),
  );
}
