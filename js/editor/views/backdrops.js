// 배경 탭: 작품에 나오는 배경을 순서대로 보면서 넣고 · 바꾸고 · 옮기고 · 빼고, 어둡기와 사진까지 한곳에서
import { el, confirmButton } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';
import { selectBox, textInput, toast } from '../ui.js';
import { STAGE_RANGES, cleanStage } from '../../engine/stage.js?v=7';
import { IMAGE_ALT_MAX, IMAGE_LIBRARY_MAX_CHARS, IMAGE_LIBRARY_MAX_ITEMS, libraryUsage } from '../write/image-assets.js?v=album1';
import * as edit from '../backdrops.js?v=3';
import { backdropName, backdropPicker, backdropThumb, backdropTune, openBackdropSheet, slider, stageSample, tuneSliders, uploadButton } from './stage-image.js?v=7';

const RESET = { value: { reset: true }, label: '처음 배경으로' };
/** 처음 켤 때 글이 먼저 보이게 배경을 살짝 눌러 둬요 */
const FIRST = { dim: 30 };
/** 다시 그려도 고른 배경이 그대로 (-1 = 처음 배경) */
const picked = { work: '', at: -1 };

/** 글로 쓴 원고면 바뀐 글을 넣고, 카드 원고면 블록을 고친 뒤 저장 */
function run(ctx, listed, onBlocks, onSource) {
  if (ctx.source === null) {
    onBlocks(ctx.story);
    ctx.changed();
    ctx.repaint();
    return true;
  }
  if (ctx.source !== listed) { toast('원고가 바뀌었어요. 다시 골라 주세요.'); return false; }
  ctx.setSource(onSource(ctx.source));
  return true;
}

/** 배경을 넣거나 옮긴 뒤, 그 문단의 배경이 몇 번째인지 (문단 순서는 배경을 고쳐도 그대로예요) */
function cueAt(ctx, spot) {
  const { cues, spots } = edit.listBackdrops(ctx.parsed, ctx.source);
  return cues.indexOf(spots[spot.order]?.cue);
}

/** 어디부터 바꿀지 문단 고르기 */
function openSpotSheet(ctx, { title, sceneId, current = null, onPick }) {
  const source = ctx.source;
  const { spots } = edit.listBackdrops(ctx.parsed, source);
  if (!spots.length) return toast('먼저 글을 써 주세요. 배경은 문단 앞에 넣어요.');
  const scenes = [...new Map(spots.map((spot) => [spot.sceneId, spot.title]))].map(([value, label]) => ({ value, label }));
  let scene = scenes.some(({ value }) => value === sceneId) ? sceneId : scenes[0].value;
  openSheet(title, (close) => {
    const rows = el('div', { class: 'bgm-spots' });
    const search = el('input', { type: 'search', 'aria-label': '문단 찾기', placeholder: '문단 찾기 (예: 성?)', autocomplete: 'off', oninput: () => draw() });
    const where = selectBox(scenes, scene, (v) => { scene = v; search.value = ''; draw(); }, { 'aria-label': '장면' });
    const draw = () => {
      const word = search.value.replace(/\s/g, '').toLowerCase();
      const found = spots.filter((spot) => (word ? spot.text.replace(/\s/g, '').toLowerCase().includes(word) : spot.sceneId === scene));
      rows.replaceChildren(...found.map((spot) => el('button', { type: 'button', class: 'bgm-spot', 'aria-current': spot === current ? 'true' : null,
        onclick: () => { close(); onPick(spot, source); } },
      el('span', { text: spot.text }), spot.cue ? el('small', { text: `지금: ${backdropName(ctx, spot.cue.value)}` }) : null)));
      if (!found.length) rows.append(el('p', { class: 'hint', text: '그런 문단이 없어요.' }));
    };
    draw();
    return [el('p', { class: 'hint', text: '고른 문단부터 배경이 바뀌고, 다음에 바꿀 때까지 이어져요.' }), scenes.length > 1 ? where : null, search, rows].filter(Boolean);
  });
}

/** 배경 탭을 열 때 이 배경부터 보여 줌 */
export function pickBackdrop(ctx, sceneId, index) {
  Object.assign(picked, { work: ctx.story.meta.id, at: edit.listBackdrops(ctx.parsed, ctx.source).cues.findIndex((c) => c.sceneId === sceneId && c.index === index) });
}

/** 배경 넣기: 사진 고르기 → 문단 고르기. onDone(고른 문단) */
export function addBackdrop(ctx, { sceneId = '', onDone = () => {} } = {}) {
  openBackdropSheet(ctx, { title: '넣을 배경 고르기', extra: [RESET], onPick(value) {
    openSpotSheet(ctx, { title: '어느 문단부터 바꿀까요?', sceneId, onPick(spot, listed) {
      if (!run(ctx, listed, (story) => edit.addBlockBackdrop(story, spot, value), (text) => edit.addSourceBackdrop(text, spot, value))) return;
      toast(ctx.story.meta.stage ? '배경을 넣었어요.' : '배경을 넣었어요. 「배경」 탭에서 한 화면을 켜면 보여요.');
      onDone(spot);
    } });
  } });
}

/** 사진 보관함: 올리기 · 이름 · 빼기 */
function photoShelf(ctx, redraw) {
  const assets = ctx.assets ?? {};
  const { count, chars } = libraryUsage(assets);
  return el('section', { class: 'card bgm-shelf' },
    el('h3', { class: 'bgm-head', text: '내 사진' }),
    el('p', { class: 'hint', text: `${count} / ${IMAGE_LIBRARY_MAX_ITEMS}장 · ${Math.ceil(chars / 1000)} / ${IMAGE_LIBRARY_MAX_CHARS / 1000}KB. 본문에 넣은 사진까지 합친 한도예요. 기본 사진은 여기에 들어가지 않아요.` }),
    uploadButton(ctx, () => { redraw(); toast('사진을 올렸어요. 「배경 넣기」에서 골라 쓰세요.'); }),
    ...Object.entries(assets).map(([id, asset]) => el('div', { class: 'bgm-photo' }, backdropThumb(ctx, { image: id }),
      textInput(asset.alt, (v) => { if (v.trim()) { ctx.assets = { ...ctx.assets, [id]: { ...ctx.assets[id], alt: v.trim() } }; ctx.changed(); } }, { 'aria-label': '사진 이름', maxlength: IMAGE_ALT_MAX }),
      ctx.photoUsed(id) ? el('small', { class: 'hint', text: '쓰는 중' }) : confirmButton({ label: '지우기', confirmLabel: '정말 지우기', className: 'btn small ghost', onConfirm: () => {
        const next = { ...ctx.assets };
        delete next[id];
        ctx.assets = next;
        ctx.changed();
        redraw();
      } }))));
}

/** @param {any} ctx main.js의 sideCtx */
export function backdropsView(ctx) {
  const root = el('div', { class: 'view bgm-view' });
  const redraw = () => { if (root.isConnected) root.replaceChildren(...draw()); };
  root.append(...draw());
  return root;

  function draw() {
    const { meta } = ctx.story;
    if (picked.work !== meta.id) Object.assign(picked, { work: meta.id, at: -1 });
    if (!meta.stage) return [el('section', { class: 'card' },
      el('h2', { class: 'bgm-head', text: '배경' }),
      el('p', { text: '배경 사진은 미연시처럼 눌러서 넘기는 「한 화면」 작품에서 보여요. 지금은 스크롤로 읽는 작품이에요.' }),
      el('button', { class: 'btn primary', type: 'button', text: '한 화면으로 바꾸고 배경 넣기', onclick: () => {
        meta.stage = cleanStage(FIRST);
        ctx.changed();
        redraw();
      } }))];

    const source = ctx.source;
    const { cues, spots } = edit.listBackdrops(ctx.parsed, source);
    picked.at = Math.min(picked.at, cues.length - 1);
    const cue = cues[picked.at] ?? null;
    const target = cue ? { ...cue.value } : meta.stage;
    /** 지금 보이는 값: 처음 배경으로 돌아가는 곳은 처음 배경을 그려요 */
    const view = () => {
      const { image, place, ...rest } = meta.stage;
      const back = target.image ? { image: target.image } : target.place ? { place: target.place } : { image, place };
      return { ...rest, ...back, ...(target.dim === undefined ? {} : { dim: target.dim }), ...(target.blur === undefined ? {} : { blur: target.blur }) };
    };
    const sample = stageSample(ctx, view, () => (cue ? cue.text : spots[0]?.text) || '여기에 글이 나와요.');
    const choose = (at) => { picked.at = at; redraw(); };

    /** 고른 배경의 어둡기: 슬라이더를 끄는 동안 다시 그리지 않아요 */
    let live = source;
    const tuneCue = () => {
      sample.paint();
      if (source === null) { edit.setBlockBackdrop(cue, target); ctx.changed(); return; }
      if (ctx.source !== live) { toast('원고가 바뀌었어요. 다시 골라 주세요.'); redraw(); return; }
      const next = edit.setSourceBackdrop(ctx.source, cue, target);
      cue.end += next.length - ctx.source.length;
      cue.raw = next.slice(cue.start, cue.end);
      ctx.setSource(live = next);
    };
    const whole = (key, value) => { meta.stage[key] = value; sample.paint(); ctx.changed(); };

    const editor = el('section', { class: 'card bgm-now' },
      el('div', { class: 'bgm-screen' }, sample.node,
        el('div', { class: 'bgm-steps' },
          el('button', { class: 'btn small', type: 'button', text: '‹', 'aria-label': '앞 배경', disabled: picked.at < 0, onclick: () => choose(picked.at - 1) }),
          el('span', { text: `${picked.at + 2} / ${cues.length + 1}` }),
          el('button', { class: 'btn small', type: 'button', text: '›', 'aria-label': '다음 배경', disabled: picked.at >= cues.length - 1, onclick: () => choose(picked.at + 1) }))),
      el('div', { class: 'bgm-tools' },
        el('small', { class: 'hint', text: cue ? cue.title : '작품을 열면 처음 보이는 배경' }),
        cue ? el('button', { class: 'bgm-current', type: 'button', 'aria-haspopup': 'dialog', onclick: () => openBackdropSheet(ctx, { current: cue.value, extra: [RESET], onPick(value) {
          const next = { ...value, ...(target.dim === undefined ? {} : { dim: target.dim }), ...(target.blur === undefined ? {} : { blur: target.blur }) }; // 방금 조절한 어둡기도 그대로
          if (run(ctx, live, () => edit.setBlockBackdrop(cue, next), (text) => edit.setSourceBackdrop(text, cue, next))) redraw();
        } }) }, backdropThumb(ctx, cue.value), el('span', {}, el('strong', { text: backdropName(ctx, cue.value) }), el('small', { class: 'hint', text: '눌러서 바꾸기' })))
          : backdropPicker({ story: ctx.story, get assets() { return ctx.assets; }, set assets(next) { ctx.assets = next; }, changed() { ctx.changed(); redraw(); } }, meta.stage, { empty: '배경 없음' }),
        cue ? backdropTune(ctx, target, tuneCue) : null,
        cue ? el('div', { class: 'bgm-acts' },
          el('button', { class: 'btn small', type: 'button', text: '여기부터 보기', onclick: (event) => ctx.preview({ sceneId: cue.sceneId, index: source === null ? ctx.story.scenes[cue.sceneId].blocks.indexOf(cue.block) : cue.index, start: cue.start }, event) }),
          el('button', { class: 'btn small', type: 'button', text: '자리 옮기기', onclick: () => openSpotSheet(ctx, { title: '어느 문단부터로 옮길까요?', sceneId: cue.sceneId,
            onPick(spot, listed) {
              // 문단 목록을 새로 읽었으니 배경 자리도 같은 글 기준으로 다시 찾아요
              const now = edit.listBackdrops(ctx.parsed, listed);
              const from = now.cues[picked.at];
              if (!from || !run(ctx, listed, (story) => edit.moveBlockBackdrop(story, from, spot), (text) => edit.moveSourceBackdrop(text, from, spot))) return redraw();
              picked.at = cueAt(ctx, spot);
              redraw();
              toast('배경 자리를 옮겼어요.');
            } }) }),
          confirmButton({ label: '빼기', confirmLabel: '정말 빼기', className: 'btn small ghost', onConfirm: () => {
            if (run(ctx, live, (story) => edit.removeBlockBackdrop(story, cue), (text) => edit.removeSourceBackdrop(text, cue))) picked.at -= 1;
            redraw();
          } })) : null));

    const row = (value, at, text) => el('button', { type: 'button', class: 'bgm-row', 'aria-pressed': String(at === picked.at), onclick: () => { choose(at); root.scrollIntoView({ block: 'start' }); } },
      backdropThumb(ctx, value), el('span', {}, el('strong', { text: backdropName(ctx, value) || '배경 없음' }), el('small', { text })));
    let title = '';
    const list = cues.flatMap((c, at) => {
      const head = c.title !== title ? el('h3', { class: 'bgm-head', text: title = c.title }) : null;
      return [head, row(c.value, at, c.text ? `${c.text}` : '장면 끝')].filter(Boolean);
    });

    return [
      editor,
      el('section', { class: 'card' },
        el('h3', { class: 'bgm-head', text: '모든 배경에 똑같이' }),
        ...tuneSliders(cleanStage(meta.stage), whole),
        slider('글상자 불투명도', STAGE_RANGES.opacity, cleanStage(meta.stage).opacity, (v) => (v ? `${v}%` : '상자 없이 글씨만'), (v) => whole('opacity', v))),
      el('section', { class: 'card bgm-list' },
        el('div', { class: 'bgm-list-head' }, el('h3', { class: 'bgm-head', text: `배경 순서 (${cues.length + 1})` }),
          el('button', { class: 'btn small primary', type: 'button', text: '+ 배경 넣기', onclick: () => addBackdrop(ctx, { sceneId: cue?.sceneId ?? ctx.sceneId, onDone(spot) {
            picked.at = cueAt(ctx, spot);
            redraw();
          } }) })),
        row(meta.stage, -1, '처음 배경'), ...list),
      photoShelf(ctx, redraw),
    ];
  }
}
