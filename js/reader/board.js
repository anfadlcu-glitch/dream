/**
 * 추리 보드: 어두운 코르크판 위 증거 카드 + 붉은 실
 * - 모은 증거는 카드, 아직 못 찾은 증거는 '미확인' 빈 칸
 * - 카드를 누르면 아래에 자세한 설명 (사진 설명·발견 장소)
 * - 추리 중(connect): 카드를 2개 이상 골라 [연결하기] → 맞으면 실이 금색으로, 결론이 보드에 남음
 * - 이미 맞힌 추리(수첩의 deduction)는 금색 실로 이어져 있음
 * 이야기 화면을 다 가리지 않게 아래에서 올라오는 시트 (위쪽은 본문이 보임)
 */
import { el } from './dom.js';
import { openSheet } from './screens.js';
import { evidenceList } from '../engine/story.js';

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
  const owned = new Set(items.filter((it) => it.kind === 'evidence').map((it) => it.name));
  const deductions = items.filter((it) => it.kind === 'deduction');
  const found = all.filter((e) => owned.has(e.name));
  const picked = new Set();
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
        el('span', { class: 'bd-icon', 'aria-hidden': 'true', text: EVIDENCE_ICONS[cat] }),
        el('strong', { class: 'bd-name', text: text(ev.name) }),
        ev.place ? el('small', { class: 'bd-place', text: text(ev.place) }) : null,
      );
      card.addEventListener('click', () => {
        showDetail(ev);
        if (!connect || solved || finished) return;
        if (picked.has(ev.name)) picked.delete(ev.name);
        else picked.add(ev.name);
        card.classList.toggle('picked', picked.has(ev.name));
        card.setAttribute('aria-pressed', String(picked.has(ev.name)));
        updateBar();
        drawStrings();
      });
      cards.set(ev.name, card);
      grid.append(card);
    }
    wall.append(strings, grid);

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
      if (picked.size) chain([...picked], `bd-string${solved ? ' ok' : ''}`);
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
      tryButton.textContent = picked.size >= 2 ? `실 잇기 · 연결하기 (${picked.size})` : `증거 카드를 2개 이상 고르세요 (${picked.size})`;
      tryButton.disabled = picked.size < 2 || solved || finished;
      giveUp.hidden = !connect?.canGiveUp() || solved || finished;
      const left = connect?.triesLeft();
      if (left !== null && left !== undefined && !solved && !finished && !message.textContent) message.textContent = `남은 기회 ${left}번`;
    };
    const bar = connect ? el('div', { class: 'bd-connect' },
      el('p', { class: 'bd-ask', text: `증거 ${connect.need}개를 실로 이어 진실을 찾아내세요.` }),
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
      for (const name of picked) cards.get(name)?.classList.remove('picked');
      picked.clear();
      drawStrings();
      updateBar();
    });
    giveUp.addEventListener('click', () => {
      finished = true;
      closeSheet();
    });

    updateBar();
    requestAnimationFrame(drawStrings);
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
