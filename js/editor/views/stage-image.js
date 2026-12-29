// 한 화면 모드 배경 고르기: 사진 올리기 · 올려 둔 사진 · 기본 그림 (작품 정보와 「배경·글상자」 블록이 같이 써요)
import { el } from '../../reader/dom.js';
import { selectBox } from '../ui.js';
import { STAGE_PHOTOS, STAGE_PLACES, boxLook, cleanStage, photoUrl } from '../../engine/stage.js?v=5';
import { encodeWriterImage, IMAGE_ALT_MAX, newImageId, putImageAsset } from '../write/image-assets.js?v=album1';

/**
 * @param {any} ctx  story · changed() · (있으면) assets: 원고의 사진 보관함
 * @param {any} target  { image?, place?, reset? }를 가진 객체
 * @param {{ empty: { value: string, label: string }[] }} options  사진·그림이 아닌 고르기
 */
export function backdropPicker(ctx, target, { empty }) {
  const story = ctx.story;
  const shelf = () => ('assets' in ctx ? ctx.assets : story.assets) ?? {};
  const keep = (assets) => { if ('assets' in ctx) ctx.assets = assets; else story.assets = assets; };
  const value = () => target.image ? `image:${target.image}` : target.place ? `place:${target.place}` : target.reset ? 'reset' : '';
  const options = () => [...empty,
    ...Object.entries(shelf()).map(([id, asset]) => ({ value: `image:${id}`, label: `사진 · ${asset.alt || id}` })),
    ...Object.entries(STAGE_PLACES).map(([id, label]) => ({ value: `place:${id}`, label: `${id in STAGE_PHOTOS ? '기본 사진' : '그림'} · ${label}` }))];
  const thumb = el('img', { class: 'stage-thumb', alt: '고른 배경', hidden: true });
  const status = el('small', { class: 'hint', role: 'status' });
  const select = selectBox(options(), value(), (v) => {
    const at = v.indexOf(':');
    for (const key of ['image', 'place', 'reset']) delete target[key];
    if (v === 'reset') target.reset = true;
    else if (at > 0) target[v.slice(0, at)] = v.slice(at + 1);
    paint();
    ctx.changed();
  }, { 'aria-label': '배경' });
  function paint() {
    const src = (target.image && shelf()[target.image]?.data) || photoUrl(target.place ?? '');
    thumb.hidden = !src;
    if (src) thumb.src = src;
  }
  const file = el('input', { type: 'file', hidden: true, accept: 'image/png,image/jpeg,image/webp,image/avif', 'aria-label': '배경 사진 파일' });
  const upload = el('button', { class: 'btn small ghost', type: 'button', text: '사진 올리기', onclick: () => file.click() });
  file.addEventListener('change', async () => {
    const picked = file.files?.[0];
    if (!picked) return;
    upload.disabled = true;
    status.textContent = '사진을 줄이는 중…';
    try {
      const { data } = await encodeWriterImage(picked);
      if (!file.isConnected || ctx.story.meta !== story.meta) return;
      const assets = shelf();
      const id = Object.entries(assets).find(([, asset]) => asset.data === data)?.[0] ?? newImageId(assets);
      const alt = (picked.name.replace(/\.[^.]+$/, '').trim() || '배경 사진').slice(0, IMAGE_ALT_MAX);
      if (!assets[id]) keep(putImageAsset(assets, id, { data, alt }));
      delete target.place;
      delete target.reset;
      target.image = id;
      select.replaceChildren(...options().map((o) => el('option', { value: o.value, text: o.label })));
      select.value = value();
      status.textContent = '배경으로 넣었어요.';
      paint();
      ctx.changed();
    } catch (error) {
      status.textContent = error?.message || '사진을 넣지 못했어요.';
    } finally {
      file.value = '';
      upload.disabled = false;
    }
  });
  paint();
  return el('div', { class: 'stage-picker' }, select, el('div', { class: 'inline' }, thumb, upload, file), status);
}

/** 이름 · 지금 값 · 슬라이더 */
export function slider(label, [min, max], value, show, onInput, attrs = {}) {
  const out = el('output', { text: show(value) });
  const input = el('input', { type: 'range', min: String(min), max: String(max), step: '1', 'aria-label': label, ...attrs });
  input.value = String(value);
  input.addEventListener('input', () => { out.textContent = show(Number(input.value)); onInput(Number(input.value)); });
  return el('label', { class: 'stage-slider' }, el('span', { text: label }), out, input);
}
export const spotName = (y) => (y === 0 ? '맨 위' : y === 50 ? '가운데' : y === 100 ? '맨 아래' : `${y}%`);

/** 작은 미리보기. paint()로 지금 설정을 다시 그려요 */
export function stageSample(ctx, stage) {
  const line = el('p', { text: '창밖에서 누군가 고개를 숙였다. 나도 얼떨결에 까딱 인사를 했다.' });
  const log = el('div', { class: 'log' }, line);
  const box = el('div', { class: 'stage-sample', role: 'img', 'aria-label': '글상자 미리보기' }, log);
  let back = null;
  function paint() {
    const now = cleanStage(stage);
    const { ink, halo, vars } = boxLook(now);
    for (const [name, value] of Object.entries({ ...vars, '--stage-y': String(now.y), '--stage-rest': String(100 - now.y) })) box.style.setProperty(name, value);
    Object.assign(log.dataset, { kind: 'text', ink, align: now.align });
    log.toggleAttribute('data-halo', halo);
    log.toggleAttribute('data-fixed', now.lines > 0);
    back?.remove();
    const asset = now.image && (('assets' in ctx ? ctx.assets : ctx.story.assets) ?? {})[now.image];
    const src = asset ? asset.data : photoUrl(now.place ?? '');
    back = src ? el('img', { src, alt: '' }) : now.place ? el('div', { class: `place-bg in-preview place-${now.place}` }) : null;
    if (back) box.prepend(back);
  }
  paint();
  return { node: box, paint };
}
