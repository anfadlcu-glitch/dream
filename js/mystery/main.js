// @ts-check
/**
 * 추리게임 (mystery.html?case=043)
 * 도면 대조 → 진술 문장 고르기 → 단서 키워드로 추궁 → 주관식 최종 조서.
 * 사건 내용은 js/mystery/cases/<번호>.js, 그림은 assets/mystery/<번호>/ (art.js 참고).
 * 글은 모두 textContent로 넣어요 (innerHTML 안 씀).
 */
import { el } from '../reader/dom.js';
import { s, loadCaseImages, portraitSvg, floorArt, mapDefs } from './art.js';
import { CASES, DEFAULT_CASE } from './cases/index.js';

const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));
const norm = (v) => String(v ?? '').replace(/\s+/g, '').toLowerCase();
const MAP_W = 420, MAP_H = 355;

// ── 효과음 (기본 꺼짐이 아니라 켜짐, 버튼으로 끄기) ──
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
const allRooms = C.floors.flatMap((f) => f.rooms.map((r) => ({ ...r, floor: f.id })));
const NOTE_KEY = `dream_mystery_${C.id}_note`;
/** @type {Record<string, string>} 찾은 그림 파일 */
let images = {};

/** @type {any} */
let st;
function fresh() {
  st = {
    view: C.floors[0].id, room: C.startRoom, suspect: C.suspects[0].id, picked: null, hiddenFound: false,
    seen: new Set([C.startRoom]), clues: new Set(C.startClues), broken: new Set(), nervous: new Set(),
    left: C.attempts, wary: Object.fromEntries(C.suspects.map((p) => [p.id, 0])), feedback: null, panel: 'panel-map',
  };
}

// ── 머리 ──
function renderHead() {
  document.title = C.title;
  $('mx-title').textContent = C.title;
  $('mx-subtitle').textContent = C.subtitle;
  $('mx-stamp').textContent = C.stamp;
  $('mx-counts').replaceChildren(
    '단서 ', el('b', { class: 'mx-red', text: String(st.clues.size) }), `/${Object.keys(C.clues).length}`,
    ' · 돌파 ', el('b', { class: 'mx-green', text: String(st.broken.size) }), `/${C.suspects.flatMap((p) => p.statements).filter((x) => x.lie).length}`,
    ' · 남은 추궁 ', el('b', { class: 'mx-red', text: String(st.left) }), '회');
}

// ── 도면 ──
function renderMap() {
  const overlay = st.view === 'overlay';
  const shown = overlay ? C.floors : C.floors.filter((f) => f.id === st.view);
  const svg = s('svg', { viewBox: `0 0 ${MAP_W} ${MAP_H}`, class: 'mx-map', role: 'group', 'aria-label': '저택 도면' },
    mapDefs(), s('rect', { width: MAP_W, height: MAP_H, fill: 'url(#mx-vignette)' }));
  shown.forEach((floor, i) => {
    const picture = images[`floor-${floor.id}`];
    const layer = s('g', { class: 'mx-layer', opacity: overlay ? (i === 0 ? 0.45 : 0.78) : 1 },
      picture ? s('image', { href: picture, x: 0, y: 0, width: MAP_W, height: MAP_H, preserveAspectRatio: 'xMidYMid meet' }) : floorArt(floor),
      ...floor.rooms.map((room) => hotspot(room, Boolean(picture))));
    svg.append(layer);
  });
  if (overlay && C.overlay) {
    const [x, y, w, h] = C.overlay.rect;
    svg.append(s('g', { class: 'mx-overlay-mark', 'pointer-events': 'none' },
      s('rect', { x, y, width: w, height: h, fill: 'none', stroke: '#2563eb', 'stroke-width': 3, 'stroke-dasharray': '6,3' }),
      s('circle', { cx: C.overlay.dot[0], cy: C.overlay.dot[1], r: 7, fill: '#2563eb', opacity: 0.85 }),
      s('text', { x: C.overlay.textAt[0], y: C.overlay.textAt[1], 'font-size': 9, 'font-weight': 'bold', 'text-anchor': 'middle', fill: '#1e3a8a' }, C.overlay.text)));
  }
  $('mx-map-box').replaceChildren(svg);
  for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(/** @type {HTMLElement} */ (b).dataset.view === st.view));

  const room = C.rooms[st.room];
  $('mx-room').replaceChildren(
    el('div', { class: 'mx-room-head' }, el('h3', { class: 'mx-serif', text: room.name }), el('span', { class: 'mx-done', text: '조사 완료' })),
    el('p', { text: room.desc }),
    ...(room.clues.length ? room.clues.map((id) => el('div', { class: 'mx-clue-found' }, el('b', { text: `[단서 확보] ${C.clues[id].title}` }), `: ${C.clues[id].text}`))
      : [el('p', { class: 'mx-muted', text: '이 구역에서는 특별한 물적 단서가 발견되지 않았습니다.' })]));
}

/** 방 누르는 자리: 그림 파일이 있으면 투명한 테두리만, 없으면 손그림 위에 얹힘 */
function hotspot(room, overPicture) {
  const [x, y, w, h] = room.rect;
  const label = room.hidden ? (st.hiddenFound ? room.foundLabel : room.label) : room.label;
  return s('g', { class: `mx-hot${room.hidden ? ' mx-hidden-wall' : ''}${st.room === room.id ? ' active' : ''}${st.seen.has(room.id) ? ' seen' : ''}`,
    tabindex: 0, role: 'button', 'aria-label': label, 'data-room': room.id },
  s('rect', { x, y, width: w, height: h, class: 'mx-hot-area' }),
  room.hidden && (!overPicture || st.hiddenFound) ? s('text', { x: x + w / 2, y: y + h / 2 + 4, class: `mx-wall-label${st.hiddenFound ? ' found' : ''}`, 'text-anchor': 'middle' }, label) : null,
  room.hidden ? null : s('circle', { cx: x + w - 10, cy: y + 10, r: 4.5, class: 'mx-badge' }));
}

function enterRoom(id) {
  st.room = id;
  st.seen.add(id);
  if (allRooms.find((r) => r.id === id)?.hidden) { st.hiddenFound = true; tone(680, 0.12); } else tone(520, 0.05);
  for (const c of C.rooms[id].clues) st.clues.add(c);
  renderAll();
}

// ── 심문 ──
function portrait(p) {
  const nervous = st.nervous.has(p.id);
  const picture = (nervous && images[`${p.id}-nervous`]) || images[p.id];
  if (!picture) return el('span', { class: 'mx-portrait' }, portraitSvg(p.look, nervous));
  return el('span', { class: `mx-portrait${nervous && !images[`${p.id}-nervous`] ? ' sweat' : ''}` }, el('img', { src: picture, alt: `${p.name} 초상화` }));
}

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

  $('mx-statements').replaceChildren(...p.statements.map((line) => {
    const broken = st.broken.has(line.id);
    return el('button', { type: 'button', class: `mx-stmt${broken ? ' broken' : st.picked === line.id ? ' picked' : ''}`, 'aria-pressed': String(st.picked === line.id),
      onclick: () => { st.picked = line.id; st.feedback = null; tone(480, 0.04); renderSuspect(); if (!input.disabled) input.focus(); } },
    el('span', { text: `${broken ? '💥 ' : ''}${line.text}` }),
    broken ? el('span', { class: 'mx-reply', text: `↳ ${p.name}: "${line.lie.reply}"` }) : null);
  }));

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
  $('mx-chips').replaceChildren(...[...st.clues].map((id) => el('button', { type: 'button', class: 'mx-chip', text: `#${C.clues[id].chip}`,
    onclick: () => { if (input.disabled) return; input.value = C.clues[id].chip; input.focus(); tone(600, 0.03); } })));
  const fb = $('mx-press-feedback');
  fb.hidden = !st.feedback;
  if (st.feedback) { fb.className = `mx-feedback ${st.feedback.kind}`; fb.textContent = st.feedback.text; }
}

const input = /** @type {HTMLInputElement} */ ($('mx-press-input'));
function press(event) {
  event.preventDefault();
  const p = suspectsById[st.suspect];
  const line = p.statements.find((x) => x.id === st.picked);
  const raw = input.value.trim();
  const word = norm(raw);
  if (!line || !word || st.left <= 0 || st.wary[p.id] >= C.patience) return;
  st.left -= 1;
  const hit = line.lie && line.lie.keywords.some((k) => word.includes(norm(k)) || norm(k).includes(word));
  if (hit) {
    tone(680, 0.12);
    st.broken.add(line.id);
    st.nervous.add(p.id);
    if (line.lie.clue) st.clues.add(line.lie.clue);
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

// ── 수첩 · 조서 ──
function renderNotebook() {
  $('mx-clues').replaceChildren(...[...st.clues].map((id) => el('div', { class: 'mx-clue' }, el('b', { text: C.clues[id].title }), el('span', { text: C.clues[id].text }))));
}

function buildReport() {
  $('mx-report-fields').replaceChildren(...C.report.map((q) => el('label', { class: 'mx-field' },
    el('span', { text: q.label }), el('input', { id: `mx-ans-${q.id}`, type: 'text', autocomplete: 'off', placeholder: q.placeholder }))));
}

function submitReport(event) {
  event.preventDefault();
  const fb = $('mx-verdict');
  const given = C.report.map((q) => norm(/** @type {HTMLInputElement} */ ($(`mx-ans-${q.id}`)).value));
  fb.hidden = false;
  if (given.some((v) => !v)) {
    fb.className = 'mx-feedback bad';
    fb.textContent = '모든 칸을 입력해 주세요.';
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
  fb.className = 'mx-feedback warn';
  fb.replaceChildren(el('b', { text: '보고서 반려:' }),
    ...C.report.map((q, i) => el('span', { text: ok[i] ? `✓ ${q.label.replace(/^\d+\.\s*/, '')} 일치` : `✗ ${q.hint}` })));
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

function renderAll() { renderHead(); renderMap(); renderSuspect(); renderNotebook(); renderPanels(); }

function reset() {
  fresh();
  for (const q of C.report) /** @type {HTMLInputElement} */ ($(`mx-ans-${q.id}`)).value = '';
  input.value = '';
  $('mx-verdict').hidden = true;
  $('mx-solved').hidden = true;
  renderAll();
}

// ── 연결 ──
fresh();
buildReport();
$('mx-map-hint').textContent = C.mapHint ?? '';
$('mx-views').replaceChildren(...[...C.floors.map((f) => [f.id, f.label]), ['overlay', '겹쳐보기']].map(([id, label]) =>
  el('button', { type: 'button', class: 'mx-view', 'data-view': id, text: label, onclick: () => { st.view = id; tone(460 + (id === 'overlay' ? 160 : 80), 0.04); renderMap(); } })));
$('mx-map-box').addEventListener('click', (e) => {
  const spot = /** @type {Element} */ (e.target).closest('.mx-hot');
  if (spot) enterRoom(/** @type {HTMLElement} */ (spot).dataset.room);
});
$('mx-map-box').addEventListener('keydown', (e) => {
  const spot = /** @type {Element} */ (e.target).closest('.mx-hot');
  if (spot && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); enterRoom(/** @type {HTMLElement} */ (spot).dataset.room); }
});
$('mx-press').addEventListener('submit', press);
$('mx-report').addEventListener('submit', submitReport);
for (const b of document.querySelectorAll('[data-panel]')) b.addEventListener('click', () => { st.panel = /** @type {HTMLElement} */ (b).dataset.panel; renderPanels(); });
$('mx-sound').addEventListener('click', () => { soundOn = !soundOn; $('mx-sound').textContent = soundOn ? '효과음 ON' : '효과음 OFF'; });
$('mx-reset').addEventListener('click', reset);
$('mx-replay').addEventListener('click', reset);
$('mx-solved-close').addEventListener('click', () => { $('mx-solved').hidden = true; });
const pad = /** @type {HTMLTextAreaElement} */ ($('mx-pad'));
try { pad.value = localStorage.getItem(NOTE_KEY) ?? ''; } catch { /* 저장 못 하는 브라우저 */ }
pad.addEventListener('input', () => { try { localStorage.setItem(NOTE_KEY, pad.value); } catch { /* 무시 */ } });
renderAll();

// 직접 그린 그림 파일이 있으면 찾아서 바꿔 끼움
images = await loadCaseImages(C);
if (Object.keys(images).length) renderAll();
