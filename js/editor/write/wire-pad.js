// @ts-check
/**
 * 전선 끼우기 조절판 (작가용): 모양·난이도, 정답 자리(전선을 끌어 바꾸기), 쪽지 단서, 기회·시간, 해 보기
 * seats 가 없으면 독자가 볼 때마다 섞이고, clues 가 없으면 자리에 맞는 단서를 저절로 만들어요.
 */
import { el } from '../../reader/dom.js';
import { WIRE_DEFAULTS, WIRE_LEVELS, WIRE_LIMITS, WIRE_LOOKS, autoClues, checkClues, normalizeWires, randomSeats } from '../../engine/wires.js?v=stg12';
import { pluggedWires, wireBoard } from '../../reader/wire-board.js?v=stg12';
import { drawWires } from '../../reader/blocks/wires.js?v=stg12';
import { editable } from './choice-visual.js?v=ppr1';

/**
 * @typedef {{ look: string, level: string, title: string, prompt?: string, seats?: number[], clues?: string[], missing: number, tries: number, seconds: number, success?: any, fail?: any }} WireModel
 * @param {WireModel} m 그 자리에서 고쳐요
 * @param {() => void} onChange
 * @param {{ prompt?: Node }} [slots] 판 위에 놓을 안내 칸
 */
export function wirePad(m, onChange, { prompt } = {}) {
  const typed = m.clues; // 쉬움·보통으로 바꿨다가 돌아와도 쓴 단서가 남게
  normalizeWires(m);
  if (typed?.length && m.seats) m.clues = typed.map((s) => String(s).slice(0, WIRE_LIMITS.clue));
  const still = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const root = el('div', { class: 'wpd' });
  let sample = m.seats ?? randomSeats(), sampleClues = autoClues(sample);
  /** @type {number | null} */ let pick = null;
  let playing = false;
  /** @type {(() => void)[]} */ let ends = [];
  const level = () => /** @type {keyof typeof WIRE_DEFAULTS} */ (m.level);
  const btn = (/** @type {string} */ text, /** @type {() => void} */ onclick, cls = 'wpd-btn', label = '') => el('button', { type: 'button', class: cls, text, onclick, ...(label ? { 'aria-label': label } : {}) });
  const row = (/** @type {string} */ label, /** @type {Node[]} */ ...kids) => el('div', { class: 'wpd-row', role: 'group', 'aria-label': label }, el('span', { text: label }), ...kids);
  const pill = (/** @type {string} */ text, /** @type {boolean} */ on, /** @type {() => void} */ run) => el('button', { type: 'button', class: `chv-pill${on ? ' is-on' : ''}`, 'aria-pressed': String(on), text, onclick: run });
  const changed = () => { onChange(); draw(); };
  const wasEdited = () => Boolean(m.clues?.length);
  /** 지금 보이는 자리와 단서를 '내 것'으로 굳혀요 */
  const fix = () => { m.seats = [...(m.seats ?? sample)]; sample = m.seats; if (m.level === 'hard' && !wasEdited()) m.clues = [...sampleClues]; };

  /** @param {'missing' | 'tries' | 'seconds'} key @param {string} label @param {number} step @param {(n: number) => string} show */
  function stepper(key, label, step, show) {
    const [min, max] = WIRE_LIMITS[key];
    const go = (/** @type {number} */ d) => { m[key] = Math.max(min, Math.min(max, m[key] + d)); changed(); };
    return row(label, btn('−', () => go(-step), 'wpd-step', `${label} 줄이기`), el('output', { text: show(m[key]) }), btn('+', () => go(step), 'wpd-step', `${label} 늘리기`));
  }

  function clues() {
    const list = m.clues?.length ? m.clues : sampleClues, own = wasEdited();
    const seats = m.seats ?? sample, warn = el('div', { role: 'status' });
    /** @type {HTMLElement[]} */ let items = [];
    const check = () => {
      const now = (m.clues?.length ? m.clues : sampleClues), live = now.map((t, i) => ({ t, i })).filter((x) => x.t.trim());
      const { wrong, free, ways } = checkClues(live.map((x) => x.t), seats), bad = wrong.map((n) => live[n].i);
      items.forEach((node, i) => node.classList.toggle('is-wrong', bad.includes(i)));
      const say = bad.length ? ['wpd-warn', `빨간 줄은 지금 정답 자리와 어긋나요. 글을 고치거나 「쪽지 다시 만들기」를 눌러 주세요.`]
        : free.length ? ['chv-hint', '자유롭게 쓴 단서는 답이 맞는지 저절로 확인할 수 없어요. 「해 보기」로 한번 풀어 보세요.']
          : ways && ways > 1 ? ['wpd-warn', `이 단서만으로는 답이 ${ways}가지예요. 단서를 더 쓰면 하나로 좁혀져요.`]
            : ['chv-hint', '답이 딱 하나로 풀리는 쪽지예요.'];
      warn.replaceChildren(el('p', { class: say[0], text: say[1] }));
    };
    items = list.map((text, i) => el('li', {},
      editable('span', text, `단서 ${i + 1}`, (v) => { fix(); if (m.clues) m.clues[i] = v; onChange(); check(); }, { max: WIRE_LIMITS.clue }),
      list.length > 1 ? btn('×', () => { fix(); m.clues?.splice(i, 1); changed(); }, 'wpd-del', `단서 ${i + 1} 지우기`) : null));
    check();
    return [el('ul', { class: 'wir-note', 'aria-label': '쪽지' }, ...items), warn,
      el('div', { class: 'wpd-row' },
        list.length < WIRE_LIMITS.clues ? btn('+ 단서', () => {
          fix(); m.clues?.push(''); changed();
          /** @type {HTMLElement | null} */ (root.querySelector('.wir-note li:last-child .chv-ed'))?.focus();
        }) : null,
        btn('쪽지 다시 만들기', () => { sampleClues = autoClues(seats); if (own) m.clues = [...sampleClues]; changed(); }))];
  }

  function draw() {
    for (const end of ends) end();
    ends = [];
    const play = btn(playing ? '✎ 고치기' : '▶ 해 보기', () => { playing = !playing; pick = null; draw(); }, 'chv-btn cmv-play');
    if (playing) {
      const stage = el('div');
      root.replaceChildren(el('div', { class: 'cmv-top' }, el('p', { class: 'cmv-hint', text: '독자가 보는 그대로예요.' }), play), stage);
      drawWires({ ...m, seats: m.seats ?? sample, clues: (m.clues ?? []).filter((t) => t.trim()) }, {
        text: (/** @type {unknown} */ s) => String(s ?? ''), append: (/** @type {Node} */ n) => stage.append(n), reduceMotion: still,
        onChoose() {}, onDispose: (/** @type {() => void} */ f) => ends.push(f),
      });
      return;
    }
    const hard = m.level === 'hard', seats = m.seats ?? sample;
    const plate = editable('p', m.title, '판 이름', (v) => { m.title = v; onChange(); }, { cls: 'wir-plate', max: WIRE_LIMITS.title });
    const swap = (/** @type {number} */ i, /** @type {number} */ j) => {
      const from = seats.indexOf(i);
      pick = null;
      if (from === j) { draw(); return; }
      const next = [...seats];
      [next[from], next[j]] = [next[j], next[from]];
      // 손대지 않은 단서는 새 자리에 맞춰 다시 만들고, 작가가 쓴 단서는 그대로 둬요
      if (!wasEdited() || JSON.stringify(m.clues) === JSON.stringify(sampleClues)) { delete m.clues; sampleClues = autoClues(next); }
      m.seats = next;
      sample = next;
      fix();
      changed();
    };
    const board = wireBoard(m.look, plate, { still, onPick: (i) => { pick = i; paint(); }, onDrop: swap });
    const paint = () => board.paint({ wires: pluggedWires(seats), seats, numbers: hard, all: true, pick, lamps: [0, m.missing] });
    ends.push(() => board.destroy());
    paint();
    root.replaceChildren(...[
      el('div', { class: 'cmv-top' }, el('p', { class: 'cmv-hint', text: '점선 글자를 누르면 바로 고쳐요. 전선을 끌면 정답 자리가 바뀌어요.' }), play),
      row('모양', ...Object.entries(WIRE_LOOKS).map(([k, t]) => pill(t, m.look === k, () => { m.look = k; changed(); }))),
      row('난이도', ...Object.entries(WIRE_LEVELS).map(([k, t]) => pill(t, m.level === k, () => { if (m.level !== k) { m.level = k; Object.assign(m, WIRE_DEFAULTS[level()]); if (m.seats) fix(); changed(); } }))),
      prompt ?? null,
      ...(hard ? clues() : []),
      board.node,
      el('p', { class: 'chv-hint', text: '여기에는 정답이 보여요. 독자에게는 빠진 전선이 늘어진 채로 나와요.' }),
      row('자리', pill('내가 정하기', Boolean(m.seats), () => { fix(); changed(); }), pill('매번 섞기', !m.seats, () => {
        if (!m.seats) return;
        delete m.seats; delete m.clues; sample = randomSeats(); sampleClues = autoClues(sample); changed();
      })),
      !m.seats && hard ? el('p', { class: 'chv-hint', text: '매번 섞으면 쪽지도 볼 때마다 새로 만들어져요. 단서를 고치면 「내가 정하기」로 바뀌어요.' }) : null,
      stepper('missing', '빠진 전선', 1, (n) => `${n}개`), stepper('tries', '기회', 1, (n) => (n ? `${n}번` : '제한 없음')), stepper('seconds', '시간', 10, (n) => (n ? `${n}초` : '제한 없음')),
    ].filter((n) => n !== null));
  }
  draw();
  return root;
}
