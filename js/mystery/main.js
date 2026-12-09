// @ts-check
/**
 * 추리게임 (mystery.html?case=043)
 * 도면 조사 → (도면 의심으로 위조 스티커 벗기기) → 형사 질문으로 진술 열기 → 단서 키워드로 추궁
 * → 단서 두 개 합쳐 추론 → 동선 타임라인 → 주관식 최종 조서.
 * 사건 내용은 js/mystery/cases/<번호>.js, 그림은 assets/mystery/<번호>/ (art.js 참고).
 * 글은 모두 textContent로 넣어요 (innerHTML 안 씀).
 */
import { el } from '../reader/dom.js';
import { s, loadCaseImages, portraitSvg, floorArt, stickerArt, mapDefs } from './art.js';
import { CASES, DEFAULT_CASE } from './cases/index.js';

const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const norm = (v) => String(v ?? '').replace(/\s+/g, '').toLowerCase();
const MAP_W = 420, MAP_H = 355;

// ── 효과음 (버튼으로 끄기) ──
let soundOn = true;
let audio = null;
function tone(freq, dur = 0.06, type = 'triangle') {
  if (!soundOn) return;
  try {
    audio ??= new (window.AudioContext || /** @type {any} */ (window).webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, audio.currentTime);
    gain.gain.setValueAtTime(0.05, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    osc.connect(gain); gain.connect(audio.destination); osc.start(); osc.stop(audio.currentTime + dur);
  } catch { /* 소리 못 내는 브라우저 */ }
}

const caseId = new URLSearchParams(location.search).get('case') ?? DEFAULT_CASE;
const C = (await (CASES[caseId] ?? CASES[DEFAULT_CASE])()).default;
const suspectsById = Object.fromEntries(C.suspects.map((p) => [p.id, p]));
const roomFloor = Object.fromEntries(C.floors.flatMap((f) => [...f.rooms, ...(f.sticker ?? [])].map((r) => [r.id, f.id])));
const stickerIds = new Set(C.floors.flatMap((f) => (f.sticker ?? []).map((r) => r.id)));
const NOTE_KEY = `dream_mystery_${C.id}_note`;
const TL = C.timeline;
/** @type {Record<string, string>} 찾은 그림 파일 */
let images = {};

/** 두 사각형이 겹치나 (스티커 아래 숨은 방 찾기) */
const overlaps = ([ax, ay, aw, ah], [bx, by, bw, bh]) => ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;
/** 스티커에 덮인 진짜 방들 */
const covered = new Set(C.floors.flatMap((f) => f.rooms.filter((r) => (f.sticker ?? []).some((k) => overlaps(r.rect, k.rect))).map((r) => r.id)));

/** @type {any} */
let st;
function fresh() {
  st = {
    view: C.startView ?? C.floors[0].id, room: C.startRoom ?? null, mapMsg: null,
    suspect: C.suspects[0].id, picked: null,
    seen: new Set(C.startRoom ? [C.startRoom] : []), clues: new Set(C.startClues),
    asked: new Set(), opened: new Set(C.suspects.flatMap((p) => p.statements.filter((x) => x.open).map((x) => x.id))),
    broken: new Set(), nervous: new Set(),
    left: C.attempts, wary: Object.fromEntries(C.suspects.map((p) => [p.id, 0])), feedback: null,
    doubtMode: false, doubtLeft: C.doubt?.tries ?? 0, peeled: false, peeling: false,
    selected: [], synthLeft: C.synthAttempts ?? 0, synthFeedback: null,
    tl: Object.fromEntries(C.suspects.map((p) => [p.id, TL ? TL.slots.map(() => null) : []])), tlPick: null, tlStatus: null,
    panel: 'panel-map', fresh: new Set(), submitsLeft: C.reportSeal?.submits ?? Infinity, over: false,
  };
}
function addClue(id) { if (id && !st.clues.has(id)) { st.clues.add(id); st.fresh.add(id); } }

// ── 머리 ──
function renderHead() {
  document.title = C.title;
  $('mx-title').textContent = C.title;
  $('mx-subtitle').textContent = C.subtitle;
  $('mx-stamp').textContent = C.stamp;
  $('mx-counts').replaceChildren(
    '확보 단서: ', el('b', { class: 'mx-red', text: String(st.clues.size) }), '개',
    ' · 남은 추궁 ', el('b', { class: 'mx-red', text: String(st.left) }), '회');
  $('mx-timeline-open').hidden = !TL;
}

// ── 도면 ──
function renderMap() {
  const overlay = st.view === 'overlay';
  const shown = overlay ? C.floors : C.floors.filter((f) => f.id === st.view);
  const svg = s('svg', { viewBox: `0 0 ${MAP_W} ${MAP_H}`, class: 'mx-map', role: 'group', 'aria-label': '저택 도면' },
    mapDefs(), s('rect', { width: MAP_W, height: MAP_H, fill: 'url(#mx-vignette)' }));
  /** @type {Element|null} */
  let peelNode = null;
  shown.forEach((floor, i) => {
    const picture = images[`floor-${floor.id}`];
    const hasSticker = Boolean(floor.sticker) && (!st.peeled || st.peeling);
    const layer = s('g', { class: 'mx-layer', opacity: overlay ? (i === 0 ? 0.45 : 0.78) : 1 },
      picture ? s('image', { href: picture, x: 0, y: 0, width: MAP_W, height: MAP_H, preserveAspectRatio: 'xMidYMid meet' }) : floorArt(floor),
      ...floor.rooms.filter((r) => st.peeled || !covered.has(r.id)).map(hotspot));
    if (hasSticker) {
      const patch = s('g', { class: `mx-sticker${st.peeled ? ' peeling' : ''}` }, stickerArt(floor.sticker), ...floor.sticker.map(hotspot));
      layer.append(patch);
      if (st.peeled) peelNode = patch;
    }
    svg.append(layer);
  });
  $('mx-map-box').replaceChildren(svg);
  if (peelNode) requestAnimationFrame(() => requestAnimationFrame(() => peelNode?.classList.add('peeled')));
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(/** @type {HTMLElement} */ (b).dataset.view === st.view));
  $('mx-map-frame').classList.toggle('doubting', st.doubtMode);
  $('mx-map-hint').textContent = st.doubtMode ? '🔍 도면 의심 중: 덧붙인 흔적이 의심되는 구역을 누르세요' : (C.mapHint ?? '');
  renderDoubt();
  renderRoom();
}

function renderDoubt() {
  const btn = /** @type {HTMLButtonElement} */ ($('mx-doubt'));
  const D = C.doubt;
  const unlocked = D && D.unlockClues.filter((c) => st.clues.has(c)).length >= D.need;
  btn.hidden = !unlocked;
  if (!unlocked) return;
  btn.className = `mx-doubt${st.peeled ? ' done' : st.doubtLeft <= 0 ? ' off' : st.doubtMode ? ' on' : ''}`;
  btn.disabled = st.peeled || st.doubtLeft <= 0;
  btn.setAttribute('aria-pressed', String(st.doubtMode));
  btn.textContent = st.peeled ? '✓ 위조 도면 벗겨냄' : st.doubtLeft <= 0 ? '도면 의심 소진 (0)' : st.doubtMode ? `의심 취소 (${st.doubtLeft})` : `🔍 도면 의심 (${st.doubtLeft})`;
}

function renderRoom() {
  const box = $('mx-room');
  box.classList.toggle('empty', !st.room);
  const msg = st.mapMsg ? el('p', { class: 'mx-feedback bad', text: st.mapMsg }) : null;
  if (!st.room) {
    box.replaceChildren(...[msg, el('p', { class: 'mx-muted', text: '도면에서 조사할 구역을 눌러 보세요.' })].filter(Boolean));
    return;
  }
  const room = C.rooms[st.room];
  box.replaceChildren(...[msg,
    el('div', { class: 'mx-room-head' }, el('h3', { class: 'mx-serif', text: room.name }), el('span', { class: 'mx-done', text: '조사 완료' })),
    el('p', { text: room.desc }),
    ...(room.clues.length ? room.clues.map((id) => el('div', { class: 'mx-clue-found' }, el('b', { text: `[단서 확보] ${C.clues[id].title}` }), `: ${C.clues[id].text}`))
      : [el('p', { class: 'mx-muted', text: '이 구역에서는 특별한 물적 단서가 발견되지 않았습니다.' })])].filter(Boolean));
}

/** 방 누르는 자리 (그림 위에 투명하게 얹힘) */
function hotspot(room) {
  const [x, y, w, h] = room.rect;
  return s('g', { class: `mx-hot${st.room === room.id ? ' active' : ''}${st.seen.has(room.id) ? ' seen' : ''}`,
    tabindex: 0, role: 'button', 'aria-label': room.label, 'data-room': room.id },
  s('rect', { x, y, width: w, height: h, class: 'mx-hot-area' }),
  s('circle', { cx: x + 10, cy: y + (room.small ? 9 : 10), r: room.small ? 4 : 4.5, class: 'mx-badge' }));
}

function visit(id) {
  st.room = id;
  st.seen.add(id);
  for (const c of C.rooms[id].clues) addClue(c);
}

function clickRoom(id) {
  st.mapMsg = null;
  const D = C.doubt;
  if (st.doubtMode && !st.peeled && D) {
    if (stickerIds.has(id)) {
      st.peeled = true; st.peeling = true; st.doubtMode = false;
      st.view = D.floor;
      visit(D.reveal);
      tone(720, 0.16);
      renderAll();
      setTimeout(() => { st.peeling = false; renderMap(); }, 900);
      return;
    }
    if (roomFloor[id] === D.floor) {
      st.doubtLeft = Math.max(0, st.doubtLeft - 1);
      st.doubtMode = false;
      visit(id);
      st.mapMsg = D.miss;
      tone(220, 0.12, 'sawtooth');
      renderAll();
      return;
    }
  }
  visit(id);
  tone(520, 0.05);
  renderAll();
}

// ── 심문 ──
function portrait(p) {
  const nervous = st.nervous.has(p.id);
  const picture = (nervous && images[`${p.id}-nervous`]) || images[p.id];
  if (!picture) return el('span', { class: 'mx-portrait' }, portraitSvg(p.look, nervous));
  return el('span', { class: `mx-portrait${nervous && !images[`${p.id}-nervous`] ? ' sweat' : ''}` }, el('img', { src: picture, alt: `${p.name} 초상화` }));
}

function chipLabel(c) { return c.kind === 'testimony' ? c.chip : `#${c.chip}`; }

function renderSuspect() {
  $('mx-tabs').replaceChildren(...C.suspects.map((p) => el('button', { type: 'button', class: 'mx-tab', 'aria-pressed': String(p.id === st.suspect),
    text: p.name, onclick: () => { st.suspect = p.id; st.picked = null; st.feedback = null; tone(440, 0.04); renderSuspect(); } })));
  const p = suspectsById[st.suspect];
  const wary = st.wary[p.id];
  const silent = wary >= C.patience;
  const mood = ['여유', '경계 중', `위험 (${C.patience - 2}회 남음)`][wary] ?? '묵비권 행사';
  $('mx-suspect').replaceChildren(portrait(p), el('div', { class: 'mx-suspect-info' },
    el('div', { class: 'mx-row' },
      el('h3', { class: 'mx-serif', text: p.name }),
      silent ? el('span', { class: 'mx-tag dark', text: '입 닫음' }) : st.nervous.has(p.id) ? el('span', { class: 'mx-tag', text: '동요함' }) : null,
      el('span', { class: `mx-wary${silent ? ' mx-red' : ''}`, text: `경계심 ${wary}/${C.patience} (${silent ? '묵비권 행사' : mood})` })),
    el('p', { class: 'mx-muted', text: p.role }),
    el('div', { class: 'mx-bar' }, el('i', { class: `w${Math.min(wary, 3)}`, vars: { '--w': `${Math.min(100, Math.round(wary / C.patience * 100))}%` } }))));

  const asking = Object.fromEntries((p.questions ?? []).map((q) => [q.unlocks, q]));
  $('mx-statements').replaceChildren(...p.statements.filter((x) => st.opened.has(x.id)).map((line) => {
    const broken = st.broken.has(line.id);
    const q = asking[line.id];
    return el('button', { type: 'button', class: `mx-stmt${broken ? ' broken' : st.picked === line.id ? ' picked' : ''}`, 'aria-pressed': String(st.picked === line.id), 'data-stmt': line.id,
      onclick: () => { st.picked = line.id; st.feedback = null; tone(480, 0.04); renderSuspect(); if (!input.disabled) input.focus(); } },
    q ? el('span', { class: 'mx-asked', text: `형사: "${q.prompt}"` }) : null,
    el('span', { text: `${broken ? '💥 ' : ''}${line.text}` }),
    broken ? el('span', { class: 'mx-reply', text: `↳ ${p.name}: "${line.lie.reply}"` }) : null);
  }));

  const ready = (p.questions ?? []).filter((q) => !st.asked.has(q.id) && (!q.after || st.asked.has(q.after)));
  $('mx-question-box').hidden = silent || !ready.length;
  $('mx-questions').replaceChildren(...ready.map((q) => el('button', { type: 'button', class: 'mx-question', text: `▶ "${q.prompt}"`, onclick: () => ask(p, q) })));

  const picked = p.statements.find((x) => x.id === st.picked);
  const [msg, tone_, open] = st.left <= 0 ? [`⏱ 추궁 횟수(${C.attempts}회)를 모두 썼습니다. 확보한 단서로 최종 조서를 제출하세요.`, 'mx-red', false]
    : silent ? [`🤐 ${p.name}이(가) 경계심을 품고 완전히 입을 닫았습니다. 더 이상 추궁할 수 없습니다.`, 'mx-red', false]
      : !picked ? ['위 진술문에서 의심스러운 부분을 먼저 고르세요. (헛다리면 경계심 +1)', 'mx-muted', false]
        : st.broken.has(picked.id) ? ['이미 거짓말을 돌파한 진술입니다.', 'mx-green', false]
          : [`고른 진술: "${picked.text}"`, '', true];
  $('mx-picked').className = `mx-picked ${tone_}`;
  $('mx-picked').textContent = msg;
  input.disabled = !open;
  $('mx-press-go').toggleAttribute('disabled', !open);
  const groups = [['testimony', '증언'], ['deduction', '추론'], [undefined, '물증']];
  $('mx-chips').replaceChildren(...groups.map(([kind, name]) => {
    const ids = [...st.clues].filter((id) => C.clues[id].kind === kind);
    return ids.length ? el('div', { class: 'mx-chip-group' }, el('small', { text: name }), ...ids.map((id) => el('button', { type: 'button', class: `mx-chip${kind ? ` ${kind}` : ''}`, text: chipLabel(C.clues[id]),
      onclick: () => { if (input.disabled) return; input.value = C.clues[id].chip; input.focus(); tone(600, 0.03); } }))) : null;
  }).filter(Boolean));
  const fb = $('mx-press-feedback');
  fb.hidden = !st.feedback;
  if (st.feedback) { fb.className = `mx-feedback ${st.feedback.kind}`; fb.textContent = st.feedback.text; }
}

function ask(p, q) {
  if (st.wary[p.id] >= C.patience) return;
  st.asked.add(q.id);
  st.opened.add(q.unlocks);
  const line = p.statements.find((x) => x.id === q.unlocks);
  addClue(line?.clue);
  st.feedback = null;
  tone(580, 0.06);
  renderAll();
  const list = $('mx-statements');
  list.scrollTop = list.scrollHeight;
}

const input = /** @type {HTMLInputElement} */ ($('mx-press-input'));
function press(event) {
  event.preventDefault();
  const p = suspectsById[st.suspect];
  const line = p.statements.find((x) => x.id === st.picked);
  const raw = input.value.trim();
  const word = norm(raw);
  if (!line || !word || st.left <= 0 || st.wary[p.id] >= C.patience || st.broken.has(line.id)) return;
  st.left -= 1;
  const hit = line.lie && line.lie.keywords.some((k) => word.includes(norm(k)) || norm(k).includes(word));
  if (hit) {
    tone(680, 0.12);
    st.broken.add(line.id);
    st.nervous.add(p.id);
    addClue(line.lie.clue);
    input.value = '';
    st.feedback = { kind: 'good', text: '거짓말 돌파 성공! 용의자가 당황해 숨겨온 비밀을 털어놓았습니다.' };
  } else {
    tone(220, 0.12, 'sawtooth');
    st.wary[p.id] = Math.min(C.patience, st.wary[p.id] + 1);
    const shut = st.wary[p.id] >= C.patience;
    st.feedback = { kind: 'bad', text: !line.lie
      ? (shut ? `헛다리 추궁! ${p.name}이(가) 경계심을 품고 완전히 입을 닫았습니다.` : `모순이 아닌 문장입니다! (남은 추궁 -1, ${p.name} 경계심 ${st.wary[p.id]}/${C.patience})`)
      : (shut ? `"${raw}" 추궁 실패! ${p.name}이(가) 화를 내며 입을 닫았습니다.` : `"${raw}"(으)론 부족합니다! (남은 추궁 -1, ${p.name} 경계심 ${st.wary[p.id]}/${C.patience})`) };
  }
  renderAll();
}

// ── 수첩: 단서 카드 · 추론 합쳐보기 ──
function renderNotebook() {
  $('mx-clues').replaceChildren(...[...st.clues].reverse().map((id) => {
    const c = C.clues[id];
    const on = st.selected.includes(id);
    return el('button', { type: 'button', class: `mx-clue${c.kind ? ` ${c.kind}` : ''}${on ? ' selected' : ''}${st.fresh.has(id) ? ' fresh' : ''}`, 'aria-pressed': String(on), title: c.text,
      onclick: () => pickClue(id) }, el('b', { text: c.title }), el('span', { text: c.text }));
  }));
  const total = C.synthAttempts ?? 0;
  $('mx-synth-left').textContent = `합쳐보기 기회: ${st.synthLeft}/${total}`;
  [0, 1].forEach((i) => {
    const slot = $(`mx-slot-${i + 1}`);
    const id = st.selected[i];
    slot.textContent = id ? C.clues[id].title : `단서 ${i + 1}`;
    slot.classList.toggle('filled', Boolean(id));
  });
  $('mx-synth-go').toggleAttribute('disabled', st.selected.length !== 2 || st.synthLeft <= 0);
  const fb = $('mx-synth-feedback');
  fb.hidden = !st.synthFeedback;
  if (st.synthFeedback) { fb.className = `mx-feedback ${st.synthFeedback.kind}`; fb.textContent = st.synthFeedback.text; }
}

function pickClue(id) {
  st.synthFeedback = null;
  st.fresh.delete(id);
  const i = st.selected.indexOf(id);
  if (i !== -1) st.selected.splice(i, 1);
  else { if (st.selected.length >= 2) st.selected.shift(); st.selected.push(id); }
  tone(500, 0.03);
  renderNotebook();
}

function synth() {
  if (st.selected.length !== 2 || st.synthLeft <= 0) return;
  const [a, b] = st.selected;
  const recipe = (C.recipes ?? []).find((r) => r.pair.includes(a) && r.pair.includes(b));
  if (recipe && st.clues.has(recipe.result)) {
    st.synthFeedback = { kind: 'plain', text: '이미 완성한 추론입니다. (기회 차감 없음)' };
    renderNotebook();
    return;
  }
  st.synthLeft = Math.max(0, st.synthLeft - 1);
  st.selected = [];
  if (recipe) {
    addClue(recipe.result);
    tone(720, 0.14);
    st.synthFeedback = { kind: 'deduce', text: `추론 성공! [${C.clues[recipe.result].title}] 확보!` };
  } else {
    tone(230, 0.1, 'sawtooth');
    st.synthFeedback = { kind: 'bad', text: st.synthLeft <= 0 ? '연결고리가 없습니다. (추론 합쳐보기 기회 소진)' : `연결고리가 없습니다. (남은 기회 ${st.synthLeft}/${C.synthAttempts})` };
  }
  renderAll();
}

// ── 동선 타임라인 ──
const placeById = TL ? Object.fromEntries(TL.places.map((x) => [x.id, x])) : {};
const placeLabel = (id) => (placeById[id].found && st.peeled ? placeById[id].found : placeById[id].label);
let dragging = null;

function renderTimeline() {
  if (!TL) return;
  $('mx-timeline-title').textContent = TL.title;
  $('mx-tl-palette').replaceChildren(...TL.places.map((pl) => el('button', { type: 'button', draggable: 'true', 'data-place': pl.id,
    class: `mx-tl-card${pl.tone ? ` ${pl.tone}` : ''}${st.tlPick === pl.id ? ' picked' : ''}`, 'aria-pressed': String(st.tlPick === pl.id), text: `⠿ ${placeLabel(pl.id)}` })));
  $('mx-tl-head').replaceChildren(el('tr', {}, el('th', { text: '용의자' }),
    ...TL.slots.map((sl) => el('th', { class: sl.hot ? 'hot' : '' }, sl.time, el('br'), el('small', { text: sl.note })))));
  $('mx-tl-body').replaceChildren(...C.suspects.map((p) => el('tr', {}, el('th', { text: p.name }),
    ...st.tl[p.id].map((val, i) => el('td', {}, el('button', { type: 'button', class: `mx-tl-cell${val ? ` filled ${placeById[val].tone ?? ''}` : ''}`,
      'data-sid': p.id, 'data-slot': String(i), text: val ? placeLabel(val) : '여기에 놓기' }))))));
  const status = $('mx-tl-status');
  status.className = st.tlStatus ? `mx-tl-status ${st.tlStatus}` : 'mx-tl-status';
  status.textContent = st.tlStatus === 'good' ? TL.ok : st.tlStatus === 'bad' ? TL.bad : '진술과 단서를 바탕으로 4명의 동선을 배치한 뒤 검증해 보세요.';
}

function placeInto(sid, slot, place) {
  st.tl[sid][slot] = place;
  st.tlStatus = null;
  tone(place ? 600 : 420, 0.04);
  renderTimeline();
}

function checkTimeline() {
  const ok = Object.entries(TL.answer).every(([sid, want]) => Object.entries(want).every(([slot, place]) => st.tl[sid][Number(slot)] === place));
  st.tlStatus = ok ? 'good' : 'bad';
  tone(ok ? 680 : 260, ok ? 0.12 : 0.08, ok ? 'triangle' : 'sawtooth');
  renderTimeline();
}

// ── 조서 (봉인 → 칸마다 열림 → 제출 기회) ──
function buildReport() {
  $('mx-report-fields').replaceChildren(...C.report.map((q) => el('label', { class: 'mx-field', id: `mx-field-${q.id}` },
    el('span', { id: `mx-label-${q.id}` }), el('input', { id: `mx-ans-${q.id}`, type: 'text', autocomplete: 'off' }))));
}

/** 'clue:id' / 'broken:id' 하나라도 해냈나 */
const reached = (keys) => keys.some((k) => {
  const [kind, id] = k.split(':');
  return kind === 'clue' ? st.clues.has(id) : kind === 'broken' ? st.broken.has(id) : false;
});
function reportState() {
  const seal = C.reportSeal;
  const sealed = Boolean(seal) && (st.clues.size < seal.clues || st.broken.size < seal.broken);
  const open = C.report.map((q) => !sealed && (!q.unlock?.length || reached(q.unlock)));
  return { seal, sealed, open, ready: !sealed && open.every(Boolean) && st.submitsLeft > 0 && !st.over };
}

function renderReport() {
  const { seal, sealed, open, ready } = reportState();
  $('mx-report').classList.toggle('sealed', sealed);
  const sealLine = $('mx-seal');
  if (sealed) {
    sealLine.hidden = false;
    sealLine.className = 'mx-seal';
    sealLine.replaceChildren(el('b', { text: '[초동 수사 진행 중 — 보고서 봉인]' }),
      el('span', { text: `단서 ${Math.min(st.clues.size, seal.clues)}/${seal.clues} · 돌파 ${Math.min(st.broken.size, seal.broken)}/${seal.broken}` }));
  } else if (!open.every(Boolean)) {
    sealLine.hidden = false;
    sealLine.className = 'mx-seal partial';
    sealLine.replaceChildren(el('span', { text: `열린 항목 ${open.filter(Boolean).length}/${open.length} · 모든 항목이 열려야 제출할 수 있습니다.` }));
  } else sealLine.hidden = true;
  C.report.forEach((q, i) => {
    const input = /** @type {HTMLInputElement} */ ($(`mx-ans-${q.id}`));
    $(`mx-label-${q.id}`).textContent = open[i] ? q.label : sealed ? `${i + 1}. ???` : `${i + 1}. ??? (관련 단서 미확보)`;
    $(`mx-field-${q.id}`).classList.toggle('locked', !open[i]);
    input.disabled = !open[i] || st.over;
    input.placeholder = open[i] ? q.placeholder : '';
  });
  $('mx-report-go').toggleAttribute('disabled', !ready);
  const total = seal?.submits;
  $('mx-submits').textContent = total ? `남은 제출: ${st.submitsLeft}/${total}` : '직접 타이핑';
  $('mx-submits').className = `mx-small ${total && st.submitsLeft <= 1 ? 'mx-red' : 'mx-muted'}`;
}

function submitReport(event) {
  event.preventDefault();
  if (!reportState().ready) return;
  const fb = $('mx-verdict');
  const given = C.report.map((q) => norm(/** @type {HTMLInputElement} */ ($(`mx-ans-${q.id}`)).value));
  fb.hidden = false;
  if (given.some((v) => !v)) {
    fb.className = 'mx-feedback bad';
    fb.textContent = `${C.report.length}칸을 모두 입력해 주세요.`;
    return;
  }
  const ok = C.report.map((q, i) => q.answers.some((a) => norm(a) === given[i]));
  if (ok.every(Boolean)) {
    tone(660, 0.15);
    fb.hidden = true;
    openSolved();
    return;
  }
  tone(210, 0.12, 'sawtooth');
  st.submitsLeft = Math.max(0, st.submitsLeft - 1);
  fb.className = 'mx-feedback warn';
  fb.replaceChildren(el('b', { text: `보고서 반려: (남은 제출 ${st.submitsLeft}회)` }),
    ...C.report.map((q, i) => el('span', { text: `${ok[i] ? '✓' : '✗'} ${i + 1}. ${q.short ?? q.label} ${ok[i] ? '일치' : '불일치'}` })));
  if (st.submitsLeft <= 0 && C.failed) {
    st.over = true;
    openFailed();
  }
  renderReport();
}

function openFailed() {
  tone(140, 0.4, 'sawtooth');
  $('mx-failed-stamp').textContent = C.failed.stamp;
  $('mx-failed-title').textContent = C.failed.title;
  $('mx-failed-story').replaceChildren(...C.failed.story.map((t) => el('p', { text: t })));
  $('mx-failed').hidden = false;
  $('mx-failed-replay').focus();
}

function openSolved() {
  $('mx-solved-stamp').textContent = C.solved.stamp;
  $('mx-solved-title').textContent = C.solved.title;
  $('mx-solved-story').replaceChildren(...C.solved.story.map((t) => el('p', { text: t })));
  $('mx-solved').hidden = false;
  $('mx-solved-close').focus();
}

// ── 화면 전환 (휴대폰·태블릿은 한 칸씩) ──
function renderPanels() {
  for (const b of document.querySelectorAll('[data-panel]')) b.setAttribute('aria-pressed', String(/** @type {HTMLElement} */ (b).dataset.panel === st.panel));
  for (const id of ['panel-map', 'panel-interrogate', 'panel-notebook']) $(id).classList.toggle('mx-off', id !== st.panel);
}

function renderAll() { renderHead(); renderMap(); renderSuspect(); renderNotebook(); renderReport(); renderPanels(); if (!$('mx-timeline').hidden) renderTimeline(); }

function reset() {
  fresh();
  for (const q of C.report) /** @type {HTMLInputElement} */ ($(`mx-ans-${q.id}`)).value = '';
  input.value = '';
  $('mx-verdict').hidden = true;
  $('mx-solved').hidden = true;
  $('mx-failed').hidden = true;
  $('mx-timeline').hidden = true;
  renderAll();
}

// ── 연결 ──
fresh();
buildReport();
$('mx-views').replaceChildren(...[...C.floors.map((f) => [f.id, f.label]), ['overlay', '겹쳐보기']].map(([id, label]) =>
  el('button', { type: 'button', class: 'mx-view', 'data-view': id, text: label, onclick: () => { st.view = id; tone(460 + (id === 'overlay' ? 160 : 80), 0.04); renderMap(); } })));
$('mx-doubt').addEventListener('click', () => {
  if (st.peeled || st.doubtLeft <= 0) return;
  st.doubtMode = !st.doubtMode;
  if (st.doubtMode && C.doubt && st.view !== C.doubt.floor && st.view !== 'overlay') st.view = C.doubt.floor;
  tone(560, 0.05);
  renderMap();
});
$('mx-map-box').addEventListener('click', (e) => {
  const spot = /** @type {Element} */ (e.target).closest('.mx-hot');
  if (spot) clickRoom(/** @type {HTMLElement} */ (spot).dataset.room);
});
$('mx-map-box').addEventListener('keydown', (e) => {
  const spot = /** @type {Element} */ (e.target).closest('.mx-hot');
  if (spot && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); clickRoom(/** @type {HTMLElement} */ (spot).dataset.room); }
});
$('mx-press').addEventListener('submit', press);
$('mx-synth-go').addEventListener('click', synth);
$('mx-report').addEventListener('submit', submitReport);

// 타임라인: 끌어다 놓기 + (휴대폰) 카드 누르고 칸 누르기
$('mx-timeline-open').addEventListener('click', () => { renderTimeline(); $('mx-timeline').hidden = false; $('mx-timeline-close').focus(); });
$('mx-timeline-close').addEventListener('click', () => { $('mx-timeline').hidden = true; });
$('mx-tl-check').addEventListener('click', checkTimeline);
const palette = $('mx-tl-palette'), grid = $('mx-tl-body');
palette.addEventListener('dragstart', (e) => {
  const card = /** @type {HTMLElement|null} */ (/** @type {Element} */ (e.target).closest('[data-place]'));
  if (!card || !e.dataTransfer) return;
  dragging = card.dataset.place;
  e.dataTransfer.effectAllowed = 'copy';
  e.dataTransfer.setData('text/plain', dragging ?? '');
});
palette.addEventListener('click', (e) => {
  const card = /** @type {HTMLElement|null} */ (/** @type {Element} */ (e.target).closest('[data-place]'));
  if (!card) return;
  st.tlPick = st.tlPick === card.dataset.place ? null : card.dataset.place;
  tone(540, 0.03);
  renderTimeline();
});
const cellOf = (e) => /** @type {HTMLElement|null} */ (/** @type {Element} */ (e.target).closest('.mx-tl-cell'));
grid.addEventListener('dragover', (e) => { const c = cellOf(e); if (!c) return; e.preventDefault(); c.classList.add('over'); });
grid.addEventListener('dragleave', (e) => { cellOf(e)?.classList.remove('over'); });
grid.addEventListener('drop', (e) => {
  const c = cellOf(e);
  if (!c) return;
  e.preventDefault();
  const place = dragging ?? e.dataTransfer?.getData('text/plain');
  dragging = null;
  if (place && placeById[place]) placeInto(c.dataset.sid, Number(c.dataset.slot), place);
});
grid.addEventListener('click', (e) => {
  const c = cellOf(e);
  if (!c) return;
  const sid = c.dataset.sid, slot = Number(c.dataset.slot);
  if (st.tlPick) placeInto(sid, slot, st.tlPick);
  else if (st.tl[sid][slot]) placeInto(sid, slot, null);
});

for (const b of document.querySelectorAll('[data-panel]')) b.addEventListener('click', () => { st.panel = /** @type {HTMLElement} */ (b).dataset.panel; renderPanels(); });
$('mx-sound').addEventListener('click', () => {
  soundOn = !soundOn;
  $('mx-sound').replaceChildren(el('span', { class: 'ico', text: soundOn ? '🔊' : '🔇' }), el('span', { class: 'txt', text: soundOn ? '효과음 ON' : '효과음 OFF' }));
  $('mx-sound').setAttribute('aria-label', soundOn ? '효과음 끄기' : '효과음 켜기');
});
$('mx-reset').addEventListener('click', reset);
// 작품 글의 [링크] 단추로 들어왔으면 '작품으로' 돌아가기 (뒤로 가기라서 읽던 자리 그대로)
try {
  const from = document.referrer ? new URL(document.referrer) : null;
  if (from && from.origin === location.origin && !from.pathname.endsWith('/mystery.html')) {
    $('mx-back').hidden = false;
    $('mx-back').addEventListener('click', () => history.back());
  }
} catch { /* 주소를 못 읽으면 단추 없이 */ }
$('mx-replay').addEventListener('click', reset);
$('mx-failed-replay').addEventListener('click', reset);
$('mx-solved-close').addEventListener('click', () => { $('mx-solved').hidden = true; });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('mx-timeline').hidden) $('mx-timeline').hidden = true;
  else if (!$('mx-solved').hidden) $('mx-solved').hidden = true;
});
const pad = /** @type {HTMLTextAreaElement} */ ($('mx-pad'));
try { pad.value = localStorage.getItem(NOTE_KEY) ?? ''; } catch { /* 저장 못 하는 브라우저 */ }
pad.addEventListener('input', () => { try { localStorage.setItem(NOTE_KEY, pad.value); } catch { /* 무시 */ } });
renderAll();

// 직접 그린 그림 파일이 있으면 찾아서 바꿔 끼움
images = await loadCaseImages(C);
if (Object.keys(images).length) renderAll();
