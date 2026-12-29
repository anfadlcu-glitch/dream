// 한 화면 모드 배경 고르기: 사진 올리기 · 올려 둔 사진 · 기본 그림 (배경 탭과 「배경·글상자」 블록이 같이 써요)
import { el } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';
import { checkbox } from '../ui.js';
import { STAGE_PHOTOS, STAGE_PLACES, STAGE_RANGES, boxLook, cleanStage, photoUrl } from '../../engine/stage.js?v=7';
import { encodeWriterImage, IMAGE_ALT_MAX, newImageId, putImageAsset } from '../write/image-assets.js?v=album1';

const shelfOf = (ctx) => ('assets' in ctx ? ctx.assets : ctx.story.assets) ?? {};
const keepShelf = (ctx, assets) => { if ('assets' in ctx) ctx.assets = assets; else ctx.story.assets = assets; };

/** 배경 이름 (사진 설명 · 기본 사진 이름) */
export function backdropName(ctx, value) {
  if (value?.image) return shelfOf(ctx)[value.image]?.alt || '없는 사진';
  if (value?.place) return STAGE_PLACES[value.place] ?? '';
  return value?.reset ? '처음 배경으로' : '';
}
/** 배경을 그대로 그린 작은 조각 */
export function backdropArt(ctx, value) {
  const src = value?.image ? shelfOf(ctx)[value.image]?.data : photoUrl(value?.place ?? '');
  if (src) return el('img', { src, alt: '', loading: 'lazy' });
  return value?.place ? el('div', { class: `place-bg in-preview place-${value.place}` }) : null;
}
export function backdropThumb(ctx, value) {
  return el('span', { class: 'bgm-thumb', 'aria-hidden': 'true' }, backdropArt(ctx, value) ?? el('span', { text: value?.reset ? '↺' : '없음' }));
}

/** 고른 파일을 줄여 이 작품의 사진 보관함에 넣고 이름표를 돌려줌 */
export async function storeBackdropPhoto(ctx, picked) {
  const { data } = await encodeWriterImage(picked);
  const assets = shelfOf(ctx);
  const same = Object.entries(assets).find(([, asset]) => asset.data === data)?.[0];
  if (same) return same;
  const id = newImageId(assets);
  const alt = (picked.name.replace(/\.[^.]+$/, '').trim() || '배경 사진').slice(0, IMAGE_ALT_MAX);
  keepShelf(ctx, putImageAsset(assets, id, { data, alt }));
  return id;
}
/** 사진 올리기 단추. onStored(id) */
export function uploadButton(ctx, onStored, attrs = {}) {
  const file = el('input', { type: 'file', hidden: true, accept: 'image/png,image/jpeg,image/webp,image/avif', 'aria-label': '배경 사진 파일' });
  const status = el('small', { class: 'hint', role: 'status' });
  const button = el('button', { class: 'btn', type: 'button', text: '사진 올리기', ...attrs, onclick: () => file.click() });
  const work = ctx.story.meta;
  file.addEventListener('change', async () => {
    const picked = file.files?.[0];
    if (!picked) return;
    button.disabled = true;
    status.textContent = '사진을 줄이는 중…';
    try {
      // 줄이는 사이 다른 작품을 열었거나 창을 닫았으면 넣지 않아요
      const alive = () => file.isConnected && ctx.story.meta === work;
      if (!alive()) return;
      const id = await storeBackdropPhoto({ story: ctx.story, get assets() { return shelfOf(ctx); }, set assets(next) { if (alive()) keepShelf(ctx, next); } }, picked);
      if (!alive()) return;
      status.textContent = '';
      ctx.changed();
      onStored(id);
    } catch (error) {
      status.textContent = error?.message || '사진을 넣지 못했어요.';
    } finally {
      file.value = '';
      button.disabled = false;
    }
  });
  return el('div', { class: 'bgm-upload' }, button, file, status);
}

/**
 * 사진을 보면서 배경 고르기
 * @param {any} ctx
 * @param {{ title?: string, current?: any, extra?: { value: any, label: string }[], onPick(value: any): void }} options extra: 사진이 아닌 고르기 (처음 배경으로 · 배경 없음)
 */
export function openBackdropSheet(ctx, { title = '배경 고르기', current = null, extra = [], onPick }) {
  openSheet(title, (close) => {
    const pick = (value) => { close(); onPick(value); };
    const same = (value) => Boolean(current) && ['image', 'place', 'reset'].every((key) => (current[key] ?? '') === (value[key] ?? ''));
    const tile = (value, label) => el('button', { class: 'bgm-tile', type: 'button', 'aria-pressed': String(same(value)), onclick: () => pick(value) },
      backdropThumb(ctx, value), el('span', { text: label }));
    const places = (ids) => el('div', { class: 'bgm-grid' }, ids.map((place) => tile({ place }, STAGE_PLACES[place])));
    const mine = Object.entries(shelfOf(ctx));
    return [
      uploadButton(ctx, (id) => pick({ image: id }), { class: 'btn primary' }),
      extra.length ? el('div', { class: 'bgm-grid' }, extra.map(({ value, label }) => tile(value, label))) : null,
      mine.length ? el('h3', { class: 'bgm-head', text: '내 사진' }) : null,
      mine.length ? el('div', { class: 'bgm-grid' }, mine.map(([image, asset]) => tile({ image }, asset.alt || '사진'))) : null,
      el('h3', { class: 'bgm-head', text: '기본 사진' }),
      places(Object.keys(STAGE_PHOTOS)),
      el('details', { class: 'fold' }, el('summary', { text: '그림 배경' }), places(Object.keys(STAGE_PLACES).filter((id) => !(id in STAGE_PHOTOS)))),
    ].filter(Boolean);
  });
}

/** 지금 배경을 보여 주고, 누르면 고르는 창을 여는 단추. target: { image?, place?, reset? }를 가진 객체 */
export function backdropPicker(ctx, target, { empty, extra = [] }) {
  const button = el('button', { class: 'bgm-current', type: 'button', 'aria-haspopup': 'dialog', onclick: () => openBackdropSheet(ctx, {
    current: target, extra: [{ value: {}, label: empty }, ...extra],
    onPick(value) {
      for (const key of ['image', 'place', 'reset']) delete target[key];
      Object.assign(target, value);
      paint();
      ctx.changed();
    },
  }) });
  function paint() {
    button.replaceChildren(backdropThumb(ctx, target), el('span', {}, el('strong', { text: backdropName(ctx, target) || empty }), el('small', { class: 'hint', text: '눌러서 바꾸기' })));
  }
  paint();
  return button;
}

/** 「이 배경만 따로 조절」: 켜면 어둡게·흐리게를 이 배경에만 (끄면 작품 전체 값) */
export function backdropTune(ctx, target, onChange) {
  const base = () => cleanStage(ctx.story.meta.stage ?? {});
  const sliders = el('div');
  const draw = () => sliders.replaceChildren(...(target.dim === undefined && target.blur === undefined ? [] : tuneSliders({ ...base(), ...target }, (key, value) => { target[key] = value; onChange(); })));
  draw();
  return el('div', {}, checkbox(sliders.childElementCount > 0, (on) => {
    const { dim, blur } = base();
    if (on) Object.assign(target, { dim, blur });
    else { delete target.dim; delete target.blur; }
    draw();
    onChange();
  }, '이 배경만 따로 조절'), sliders);
}
export const tuneSliders = (now, onInput) => [
  slider('배경 어둡게', STAGE_RANGES.dim, now.dim, (v) => (v ? `${v}%` : '그대로'), (v) => onInput('dim', v)),
  slider('배경 흐리게', STAGE_RANGES.blur, now.blur, (v) => (v ? String(v) : '또렷하게'), (v) => onInput('blur', v)),
];

/** 이름 · 지금 값 · 슬라이더 */
export function slider(label, [min, max], value, show, onInput, attrs = {}) {
  const out = el('output', { text: show(value) });
  const input = el('input', { type: 'range', min: String(min), max: String(max), step: '1', 'aria-label': label, ...attrs });
  input.value = String(value);
  input.addEventListener('input', () => { out.textContent = show(Number(input.value)); onInput(Number(input.value)); });
  return el('label', { class: 'stage-slider' }, el('span', { text: label }), out, input);
}
export const spotName = (y) => (y === 0 ? '맨 위' : y === 50 ? '가운데' : y === 100 ? '맨 아래' : `${y}%`);

/**
 * 작은 미리보기. paint()로 지금 설정을 다시 그려요
 * @param {any} ctx
 * @param {any} stage 설정 객체, 또는 지금 설정을 돌려주는 함수
 * @param {() => string} [words] 상자에 넣을 글
 */
export function stageSample(ctx, stage, words = () => '창밖에서 누군가 고개를 숙였다. 나도 얼떨결에 까딱 인사를 했다.') {
  const line = el('p');
  const log = el('div', { class: 'log' }, line);
  const box = el('div', { class: 'stage-sample', role: 'img', 'aria-label': '한 화면 미리보기' }, log);
  let back = null;
  let shown = null;
  function paint() {
    const now = cleanStage(typeof stage === 'function' ? stage() : stage);
    const { ink, halo, vars } = boxLook(now);
    for (const [name, value] of Object.entries({ ...vars, '--stage-y': String(now.y), '--stage-rest': String(100 - now.y) })) box.style.setProperty(name, value);
    Object.assign(log.dataset, { kind: 'text', ink, align: now.align });
    log.toggleAttribute('data-halo', halo);
    log.toggleAttribute('data-fixed', now.lines > 0);
    line.textContent = words();
    const key = now.image ?? now.place ?? '';
    if (key === shown) return;
    shown = key;
    back?.remove();
    back = backdropArt(ctx, now);
    if (back) box.prepend(back);
  }
  paint();
  return { node: box, paint };
}
