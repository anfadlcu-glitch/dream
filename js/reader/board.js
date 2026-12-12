/**
 * 추리 보드: 어두운 코르크판 위 증거 카드 + 붉은 실
 * - 모은 증거는 카드, 아직 못 찾은 증거는 '미확인' 빈 칸
 * - 카드를 누르면 아래에 자세한 설명 (사진 설명·발견 장소)
 * - 추리 중(connect): 카드를 꾹 누른 채 다른 카드로 끌면 붉은 털실이 따라오다 그 압정에 감겨요 (눌러서 골라도 실이 이어져요)
 *   2개 이상 이으면 [연결하기] → 맞으면 실이 금색으로, 결론이 보드에 남음
 * - 털실은 three.js(gl/yarn3d.js)로 그려요. 안 되는 기기에서는 곧은 선(SVG)
 * - 이미 맞힌 추리(수첩의 deduction)는 금색 실로 이어져 있음
 * 이야기 화면을 다 가리지 않게 아래에서 올라오는 시트 (위쪽은 본문이 보임)
 */
import { el } from './dom.js';
import { openSheet } from './screens.js';
import { evidenceList, earnedEvidenceNames } from '../engine/story.js?v=meteor1';
import { glSupported, warmGl } from './gl/runtime.js?v=gl12';
import { yarnBoard } from './gl/yarn3d.js?v=yarn2';
import { boardDecor } from './board-decor.js?v=felt2';

export const EVIDENCE_ICONS = { photo: '📷', document: '📄', object: '🔑', record: '🗂', testimony: '🗣' };
const CATEGORY_LABELS = { photo: '사진', document: '문서', object: '물건', record: '기록', testimony: '증언' };
const SVG = 'http://www.w3.org/2000/svg';

/**
 * @param {{
 *   story: any,
 *   items: Array<{ kind: string, name: string, from?: string[] }>,
 *   text: (s: string) => string,
 *   connect?: null | {
 *     title: string, need: number, triesLeft: () => number | null,
 *     onTry: (names: string[]) => { result: 'correct'|'partial'|'wrong', message: string, hint?: string, over?: boolean },
 *     onDone: (result: 'correct'|'giveup') => void,
 *     canGiveUp: () => boolean,
 *   },
 * }} opts
 */
export function openBoard({ story, items, text, connect = null }) {
  const all = evidenceList(story);
  const owned = earnedEvidenceNames(items, all);
  const deductions = items.filter((it) => it.kind === 'deduction');
  const found = all.filter((e) => owned.has(e.name));
  const picked = new Set();
  /** 실로 이은 두 카드 [a, b] */
  let links = [];
  /** 마지막으로 고른 카드 (눌러서 고를 때 여기서 실이 이어져요) */
  let lastName = null;
  /** @type {ReturnType<typeof yarnBoard> | null} */
  let yarn = null;
  let solved = false;
  let finished = false;

  const close = openSheet(connect ? `추리 · ${connect.title}` : '추리 보드', (closeSheet) => {
    const wall = el('div', { class: 'bd-wall' });
    const strings = document.createElementNS(SVG, 'svg');
    strings.setAttribute('class', 'bd-strings');
    strings.setAttribute('aria-hidden', 'true');
    const grid = el('div', { class: 'bd-grid' });
    const detail = el('div', { class: 'bd-detail', 'aria-live': 'polite' },
      el('p', { class: 'bd-empty', text: found.length ? '증거 카드를 눌러 자세히 보세요.' : '아직 모은 증거가 없어요. 이야기를 읽다 보면 증거가 여기에 붙어요.' }));
    const cards = new Map();

    const showDetail = (ev) => {
      const cat = EVIDENCE_ICONS[ev.category] ? ev.category : 'object';
      detail.replaceChildren(
        ev.image ? el('div', { class: 'bd-photo', role: 'img', 'aria-label': `사진: ${text(ev.image)}` }, el('span', { text: text(ev.image) })) : null,
        el('p', { class: 'bd-d-kind', text: `${EVIDENCE_ICONS[cat]} ${CATEGORY_LABELS[cat]}` }),
        el('h3', { class: 'bd-d-name', text: text(ev.name) }),
        ev.text ? el('p', { class: 'bd-d-text', text: text(ev.text) }) : null,
        ev.place ? el('small', { class: 'bd-d-place', text: `발견한 곳 · ${text(ev.place)}` }) : null,
      );
    };

    for (const ev of all) {
      if (!owned.has(ev.name)) {
        grid.append(el('div', { class: 'bd-card unknown', 'aria-label': '아직 찾지 못한 증거' },
          el('span', { class: 'bd-q', 'aria-hidden': 'true', text: '?' }), el('small', { text: '미확인 증거' })));
        continue;
      }
      const cat = EVIDENCE_ICONS[ev.category] ? ev.category : 'object';
      const card = el('button', { class: 'bd-card', type: 'button', 'aria-pressed': 'false' },
        el('span', { class: 'bd-pin', 'aria-hidden': 'true' }),
        connect ? el('span', { class: 'bd-pin-hit', 'aria-hidden': 'true' }) : null,
        el('span', { class: 'bd-icon', 'aria-hidden': 'true', text: EVIDENCE_ICONS[cat] }),
        el('strong', { class: 'bd-name', text: text(ev.name) }),
        ev.place ? el('small', { class: 'bd-place', text: text(ev.place) }) : null,
      );
      card.addEventListener('click', () => {
        if (swallowClick) return; // 끌어서 실을 이은 손짓이면 누르기로 치지 않아요
        showDetail(ev);
        if (!connect || solved || finished) return;
        if (picked.has(ev.name)) unpick(ev.name);
        else if (lastName && picked.has(lastName)) link(lastName, ev.name);
        else { picked.add(ev.name); lastName = ev.name; }
        syncCards();
        updateBar();
        drawStrings();
      });
      card.dataset.name = ev.name;
      cards.set(ev.name, card);
      grid.append(card);
    }
    wall.append(boardDecor(all.map((ev) => ev.name).join('|'), Math.ceil(all.length / 2)), strings, grid);

    const syncCards = () => {
      for (const [name, card] of cards) {
        card.classList.toggle('picked', picked.has(name));
        card.setAttribute('aria-pressed', String(picked.has(name)));
      }
      yarn?.kick();
    };
    /** 두 카드를 실로 이어요. fromYarn: 이미 손으로 끌어 묶은 실 */
    const link = (a, b, fromYarn = false) => {
      if (a === b || links.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) return false;
      links.push([a, b]);
      picked.add(a); picked.add(b);
      lastName = b;
      if (!fromYarn) yarn?.link(a, b);
      const card = cards.get(b);
      card?.classList.remove('bd-tug'); void card?.offsetWidth; card?.classList.add('bd-tug');
      return true;
    };
    const unpick = (name) => {
      picked.delete(name);
      links = links.filter((pair) => !pair.includes(name));
      yarn?.detach(name);
      if (lastName === name) lastName = [...picked].pop() ?? null;
    };
    /** 보드 안 좌표로 압정 자리 */
    const pinOf = (name) => {
      const pin = cards.get(name)?.querySelector('.bd-pin');
      if (!pin?.isConnected) return null;
      const box = wall.getBoundingClientRect(), r = pin.getBoundingClientRect();
      return r.width ? { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2 } : null;
    };

    // 끌어서 잇기: 마우스는 바로, 손가락은 압정을 잡거나 카드를 잠깐 꾹 누른 뒤 끌어요 (그냥 쓸면 보드가 스크롤돼요)
    let gesture = null;
    let swallowClick = false;
    const local = (e) => { const r = wall.getBoundingClientRect(); return { x: Math.min(r.width, Math.max(0, e.clientX - r.left)), y: Math.min(r.height, Math.max(0, e.clientY - r.top)) }; };
    const cardAt = (e) => {
      const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.bd-card');
      return hit && wall.contains(hit) && hit.dataset.name ? hit : null;
    };
    const temp = document.createElementNS(SVG, 'line');
    temp.setAttribute('class', 'bd-string');
    /** three.js가 없을 때 끄는 동안 보이는 곧은 선 */
    const lineDrag = (from) => ({
      move(x, y) {
        const a = pinOf(from);
        if (!a) return;
        temp.setAttribute('x1', String(a.x)); temp.setAttribute('y1', String(a.y));
        temp.setAttribute('x2', String(x)); temp.setAttribute('y2', String(y));
        if (!temp.isConnected) strings.append(temp);
      },
      tie() { temp.remove(); },
      drop() { temp.remove(); },
    });
    const begin = (g, e) => {
      const p = local(e);
      g.handle = yarn ? yarn.drag(g.name, p.x, p.y) : lineDrag(g.name);
      g.handle.move(p.x, p.y);
      g.card.classList.add('bd-from');
      try { wall.setPointerCapture(g.id); } catch { /* 이미 끝난 손짓 */ }
      try { navigator.vibrate?.(8); } catch { /* 진동 없음 */ }
    };
    const hover = (card) => {
      for (const c of cards.values()) c.classList.toggle('bd-hover', c === card);
    };
    const end = (e, cancel = false) => {
      const g = gesture;
      gesture = null;
      if (!g) return;
      clearTimeout(g.timer);
      hover(null);
      g.card.classList.remove('bd-from');
      if (!g.handle) return;
      swallowClick = true;
      setTimeout(() => { swallowClick = false; }, 60);
      const target = cancel ? null : cardAt(e);
      const to = target?.dataset.name;
      if (to && to !== g.name && !links.some(([x, y]) => (x === g.name && y === to) || (x === to && y === g.name))) {
        g.handle.tie(to);
        link(g.name, to, true);
        syncCards(); updateBar(); drawStrings();
      } else g.handle.drop();
    };
    if (connect) {
      grid.addEventListener('pointerdown', (e) => {
        const card = /** @type {HTMLElement|null} */ (e.target instanceof Element ? e.target.closest('.bd-card') : null);
        if (!card?.dataset.name || solved || finished || e.button > 0 || gesture) return;
        const onPin = e.target instanceof Element && Boolean(e.target.closest('.bd-pin-hit'));
        gesture = { name: card.dataset.name, card, x0: e.clientX, y0: e.clientY, id: e.pointerId, armed: e.pointerType === 'mouse' || onPin, handle: null, timer: 0 };
        if (!gesture.armed) {
          const g = gesture;
          g.timer = setTimeout(() => { if (gesture === g) { g.armed = true; begin(g, { clientX: g.x0, clientY: g.y0 }); } }, 280);
        }
      });
      wall.addEventListener('pointermove', (e) => {
        const g = gesture;
        if (!g || e.pointerId !== g.id) return;
        const moved = Math.hypot(e.clientX - g.x0, e.clientY - g.y0);
        if (!g.handle) {
          if (g.armed && moved > 5) begin(g, e);
          else if (!g.armed && moved > 10) { clearTimeout(g.timer); gesture = null; } // 스크롤하려던 손짓
          return;
        }
        const p = local(e);
        g.handle.move(p.x, p.y);
        const over = cardAt(e);
        hover(over && over !== g.card ? over : null);
      });
      wall.addEventListener('pointerup', (e) => end(e));
      wall.addEventListener('pointercancel', (e) => end(e, true));
      // 실을 끄는 동안에는 시트가 스크롤되지 않게
      wall.addEventListener('touchmove', (e) => { if (gesture?.handle || (gesture?.armed && e.cancelable)) e.preventDefault(); }, { passive: false });
    }

    /** 카드 가운데끼리 실을 이음 (고른 것: 붉은 실, 맞힌 추리: 금색 실) */
    const drawStrings = () => {
      const box = wall.getBoundingClientRect();
      strings.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
      strings.replaceChildren();
      const center = (name) => {
        const r = cards.get(name)?.getBoundingClientRect();
        return r ? [r.left - box.left + r.width / 2, r.top - box.top + 14] : null; // 압정 자리
      };
      const chain = (names, cls) => {
        const pts = names.map(center).filter(Boolean);
        for (let i = 1; i < pts.length; i++) {
          const line = document.createElementNS(SVG, 'line');
          line.setAttribute('x1', String(pts[i - 1][0]));
          line.setAttribute('y1', String(pts[i - 1][1]));
          line.setAttribute('x2', String(pts[i][0]));
          line.setAttribute('y2', String(pts[i][1]));
          line.setAttribute('class', cls);
          strings.append(line);
        }
      };
      for (const d of deductions) chain(d.from ?? [], 'bd-string ok');
      for (const pair of links) chain(pair, `bd-string${solved ? ' ok' : ''}`);
      if (temp.isConnected) strings.append(temp);
    };

    const notes = el('div', { class: 'bd-deductions' },
      deductions.length ? el('h3', { text: '지금까지의 추론' }) : null,
      ...deductions.map((d) => el('p', { class: 'bd-ded' }, el('span', { 'aria-hidden': 'true', text: '💡 ' }), text(d.name),
        d.from?.length ? el('small', { text: ` ← ${d.from.map(text).join(' + ')}` }) : null)));

    // 추리 중이면 아래 막대: [연결하기 (2)] / 남은 기회 / 힌트 / 포기
    const message = el('p', { class: 'bd-msg', role: 'status' });
    const hint = el('p', { class: 'bd-hint', hidden: true });
    const tryButton = el('button', { class: 'btn primary bd-try', type: 'button', disabled: true });
    const giveUp = el('button', { class: 'btn ghost small bd-giveup', type: 'button', text: '포기하고 넘어가기', hidden: true });
    const updateBar = () => {
      tryButton.textContent = picked.size >= 2 ? `실 잇기 · 연결하기 (${picked.size})` : `카드를 끌어 다른 카드에 실을 이으세요 (${picked.size})`;
      tryButton.disabled = picked.size < 2 || solved || finished;
      giveUp.hidden = !connect?.canGiveUp() || solved || finished;
      const left = connect?.triesLeft();
      if (left !== null && left !== undefined && !solved && !finished && !message.textContent) message.textContent = `남은 기회 ${left}번`;
    };
    const bar = connect ? el('div', { class: 'bd-connect' },
      el('p', { class: 'bd-ask', text: `증거 ${connect.need}개를 실로 이어 진실을 찾아내세요. 카드를 꾹 누른 채 다른 카드로 끌어 보세요.` }),
      message, hint, tryButton, giveUp) : null;

    tryButton.addEventListener('click', () => {
      if (!connect || picked.size < 2 || solved || finished) return;
      const r = connect.onTry([...picked]);
      message.textContent = r.message;
      message.className = `bd-msg ${r.result}`;
      if (r.hint) {
        hint.hidden = false;
        hint.textContent = `힌트 · ${r.hint}`;
      }
      if (r.result === 'correct') {
        solved = true;
        wall.classList.add('solved');
        tryButton.textContent = '계속 읽기';
        tryButton.disabled = false;
        tryButton.onclick = () => { closeSheet(); };
        yarn?.gold();
        drawStrings();
        giveUp.hidden = true;
        return;
      }
      wall.classList.remove('wrong');
      void wall.offsetWidth; // 흔들림 다시
      wall.classList.add('wrong');
      if (r.over) {
        finished = true;
        tryButton.textContent = '덮고 넘어가기';
        tryButton.disabled = false;
        tryButton.onclick = () => { closeSheet(); };
        giveUp.hidden = true;
        return;
      }
      // 틀리면 실이 풀려 떨어져요
      yarn?.dropAll();
      picked.clear();
      links = [];
      lastName = null;
      syncCards();
      drawStrings();
      updateBar();
    });
    giveUp.addEventListener('click', () => {
      finished = true;
      closeSheet();
    });

    updateBar();
    requestAnimationFrame(drawStrings);
    // 털실 3D: three.js를 불러오는 대로 바꿔 그려요 (그 전·안 되는 기기는 곧은 선)
    if ((connect || deductions.length) && glSupported()) warmGl()?.then((THREE) => {
      if (!THREE || !wall.isConnected || yarn) return;
      try { yarn = yarnBoard(THREE, wall, { pinOf, names: [...cards.keys()] }); } catch { yarn = null; return; }
      wall.classList.add('yarn3d');
      for (const d of deductions) {
        const from = (d.from ?? []).filter((n) => cards.has(n));
        for (let i = 1; i < from.length; i++) yarn.link(from[i - 1], from[i], { instant: true, gold: true });
      }
      for (const [a, b] of links) yarn.link(a, b, { instant: true });
    });
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => drawStrings()) : null;
    ro?.observe(wall);

    return [
      el('p', { class: 'bd-count', text: `증거 ${found.length} / ${all.length}` }),
      wall,
      detail,
      notes,
      bar,
    ].filter(Boolean);
  });

  const panel = document.querySelector('.sheet-backdrop:last-of-type .sheet');
  panel?.classList.add('sheet-board');
  panel?.parentElement?.classList.add('board-backdrop');
  // 시트가 닫히면(✕·바깥 누르기·Esc·계속 읽기) 결과를 알림
  if (connect) {
    const backdrop = panel?.parentElement;
    const watch = new MutationObserver(() => {
      if (backdrop?.isConnected) return;
      watch.disconnect();
      if (solved) connect.onDone('correct');
      else if (finished) connect.onDone('giveup');
    });
    watch.observe(document.body, { childList: true });
  }
  return close;
}
