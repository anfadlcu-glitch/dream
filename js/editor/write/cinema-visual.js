/**
 * 재난문자 · 장면 전환(타이틀) 보며 고치기.
 * 독자가 보는 화면 그대로 띄우고, 그 위의 글자(보낸 곳·내용 / 작은 글·큰 글)를 눌러 바로 써요.
 * 재난문자 종류는 빨간 머리띠의 이름을 눌러 골라요. 아무것도 안 바꾸면 원고를 그대로 둬요.
 */
import { el } from '../../reader/dom.js';
import { drawNotice } from '../../reader/blocks/notice.js?v=stg12';
import { alarmScene } from '../../reader/blocks/disaster-alarm.js?v=ppr1';
import { cutCardStage } from '../../reader/blocks/cinema-cuts.js?v=ppr1';
import { DISASTER_KINDS, DISASTER_KIND_NAMES, writeDisasterSource } from '../../engine/disaster-alert.js?v=ntc1';
import { paintTools } from './paint-panel.js?v=ppr1';
import { takeHeadPaint, paintLine, cleanPaint } from '../../engine/block-paint.js?v=ppr1';
import { CUT_LIMITS, writeCutCard } from '../../engine/cut-presets.js?v=da3';

const ctxFor = (stage) => ({
  text: (t) => t, append: (n) => stage.append(n), stage, instant: true, reduceMotion: true, authorPreview: true,
  quiet: () => true, vars: {}, onChoose: () => {}, playOnce: () => {},
});

const DIS_HEAD = /^(\s*)\[공지\s*[:：]\s*재난(?:\s*[·・,，]\s*([^\]]*?))?\s*\]\s*(.*)$/;

/** 재난문자 원고 → 고칠 거리 */
export function readDisasterSource(raw) {
  const { paint, lines: rows } = takeHeadPaint('disaster', String(raw).split(/\r\n|\n|\r/));
  const head = (rows[0] ?? '').match(DIS_HEAD);
  if (!head) return null;
  const lookWord = head[2]?.replace(/\s/g, '');
  if (lookWord && lookWord !== '경보') return null;
  const sep = head[3].indexOf('|');
  const data = { prefix: head[1], indent: '  ', look: lookWord ? 'alarm' : 'basic', label: sep < 0 ? '' : head[3].slice(0, sep).trim(), text: sep < 0 ? head[3].trim() : head[3].slice(sep + 1).trim(), kind: 'emergency', paint };
  for (const row of rows.slice(1)) {
    const m = row.trim().match(/^종류\s*[:：]\s*(.*)$/);
    if (!m) { if (row.trim()) return null; continue; } // 모르는 줄이 있으면 원문 편집으로
    data.indent = row.match(/^\s*/)[0] || '  ';
    data.kind = DISASTER_KINDS[m[1].replace(/\s/g, '')] ?? 'emergency';
  }
  return data;
}

/**
 * 그려진 화면의 글자 자리를 그 자리에서 고치는 칸으로 바꿔요 (흰 입력칸 없이 점선만).
 * 다시 그리지 않고 글자만 바꾸므로 쓰는 중에 커서가 튀지 않아요.
 */
function inPlace(node, value, label, onText, max) {
  node.classList.add('cvv-ed');
  node.setAttribute('role', 'textbox');
  node.setAttribute('aria-label', label);
  node.dataset.ph = label;
  node.setAttribute('spellcheck', 'false');
  node.setAttribute('contenteditable', 'plaintext-only');
  if (node.contentEditable !== 'plaintext-only') node.setAttribute('contenteditable', 'true');
  node.textContent = value ?? '';
  let touched = false;
  node.addEventListener('focus', () => { // 처음 누르면 예시 글이 통째로 골라져 바로 덮어써요
    if (touched || !node.textContent) return;
    touched = true;
    const range = document.createRange();
    range.selectNodeContents(node);
    getSelection()?.removeAllRanges();
    getSelection()?.addRange(range);
  });
  node.addEventListener('keydown', (e) => { touched = true; if (e.key === 'Enter') { e.preventDefault(); node.blur(); } });
  node.addEventListener('input', () => { touched = true; onText((node.textContent ?? '').replace(/[\r\n]+/g, ' ').slice(0, max)); });
  node.addEventListener('blur', () => { if (!node.textContent?.trim()) node.textContent = ''; });
  return node;
}

export function disasterVisualFields(raw) {
  const data = readDisasterSource(raw);
  if (!data) return null;
  let dirty = false;
  let kindOpen = false;
  const stage = el('div', { class: 'qv-stage cvv-stage' });
  const root = el('div', { class: 'qv cvv' });
  const box = () => /** @type {HTMLElement | null} */ (stage.firstElementChild);
  const color = paintTools('disaster', { get: () => data.paint, set: (v) => { data.paint = v; dirty = true; }, redraw: () => layout(),
    look: () => data.look, nodes: () => (box() ? [/** @type {HTMLElement} */ (box())] : []), onShow: () => later() });
  const layout = () => { drawBar(); root.replaceChildren(...[bar, color.panel(), stage].filter(Boolean)); color.show(); };
  // 화면 경보: 번쩍임을 한 번 더 보여 줘요
  const replay = () => {
    const scene = box();
    if (data.look !== 'alarm' || !scene) return;
    scene.classList.add('still');
    void scene.offsetWidth;
    scene.classList.remove('still');
  };
  let timer = 0;
  const later = () => { clearTimeout(timer); timer = setTimeout(replay, 250); };
  const bar = el('div', { class: 'cvv-bar' });
  const changed = () => { dirty = true; };
  const kindMenu = () => el('div', { class: 'cvv-menu', role: 'radiogroup', 'aria-label': '재난문자 종류' },
    ...Object.entries(DISASTER_KIND_NAMES).map(([value, text]) => el('button', {
      type: 'button', class: `cvv-menu-item${data.kind === value ? ' on' : ''}`, role: 'radio', 'aria-checked': String(data.kind === value), text,
      onclick: () => { data.kind = value; kindOpen = false; changed(); paint(); },
    })));
  const paint = () => {
    stage.replaceChildren();
    const block = { type: 'notice', style: 'disaster', label: data.label, text: data.text, ...(data.kind !== 'emergency' ? { kind: data.kind } : {}) };
    const ctx = ctxFor(stage);
    if (data.look === 'alarm') stage.append(alarmScene(block, ctx, { framed: true }));
    else drawNotice(block, ctx);
    for (const b of stage.querySelectorAll('button')) b.disabled = true;
    const typed = (v, key) => { data[key] = v; changed(); };
    if (data.look === 'alarm') {
      const from = stage.querySelector('.da-from');
      if (from) {
        const label = el('span');
        from.replaceChildren(inPlace(label, data.label, '보낸 곳 (예: 해월시청)', (v) => typed(v, 'label'), 40), ' · 지금');
      }
      const text = stage.querySelector('.da-text');
      if (text) inPlace(text, data.text, '문자 내용을 써 주세요', (v) => typed(v, 'text'), 300);
      const name = stage.querySelector('.da-name');
      if (name) {
        const pick = el('button', { type: 'button', class: 'cvv-kind', 'aria-expanded': String(kindOpen), 'aria-label': `종류 바꾸기 (지금: ${name.textContent})`,
          onclick: () => { kindOpen = !kindOpen; paint(); } }, name.textContent ?? '', el('span', { class: 'cvv-caret', 'aria-hidden': 'true', text: '▾' }));
        name.replaceChildren(pick);
        if (kindOpen) stage.querySelector('.da-head')?.after(kindMenu());
      }
    } else {
      const label = stage.querySelector('.notice-disaster .notice-kicker span');
      if (label) inPlace(label, data.label, '보낸 곳 (예: 해월시청)', (v) => typed(v, 'label'), 40);
      const text = stage.querySelector('.notice-disaster > p');
      if (text) inPlace(text, data.text, '문자 내용을 써 주세요', (v) => typed(v, 'text'), 300);
    }
  };
  const look = (value, text) => el('button', { type: 'button', class: `qv-pill${data.look === value ? ' on' : ''}`, role: 'radio', 'aria-checked': String(data.look === value), text,
    onclick: () => { if (data.look !== value) { data.look = value; kindOpen = false; color.reset(); changed(); paint(); layout(); } } });
  const drawBar = () => bar.replaceChildren(
    el('div', { class: 'qv-pills', role: 'radiogroup', 'aria-label': '양식' }, look('basic', '기본 카드'), look('alarm', '화면 경보')),
    el('div', { class: 'qv-pills-row' }, color.button('qv-small'), data.look === 'alarm' ? el('button', { type: 'button', class: 'qv-small', text: '▶ 번쩍임 보기', onclick: replay }) : null),
    el('p', { class: 'qv-hint', text: data.look === 'alarm'
      ? '글자를 눌러 바로 고쳐요. 빨간 머리띠의 이름을 누르면 종류를 골라요. 처음 뜰 때 화면이 붉게 번쩍이고 휴대폰이 세 번 떨려요.'
      : '글자를 눌러 바로 고쳐요. 기본 카드는 글 사이에 조용히 남아요. 화면 경보로 바꾸면 크게 떠요.' }));
  paint();
  layout();
  return { node: root, value: () => (dirty ? writeDisasterSource({ ...data, deco: paintLine(data.paint) }) : raw) };
}

const CUT_HEAD = /^(\s*)\[전환\s*[:：]\s*(타이틀)()\s*\]\s*(.*)$/;

/** 장면 전환 원고 → 고칠 거리 (타이틀만) */
export function readCutSource(raw) {
  const { paint, lines } = takeHeadPaint('cut', String(raw).split(/\r\n|\n|\r/));
  const rows = lines.filter((r) => r.trim());
  const head = (rows[0] ?? '').match(CUT_HEAD);
  if (!head || rows.length > 1) return null;
  const [text = '', kicker = '', sub = ''] = head[4].split('|').map((v) => v.trim());
  return { prefix: head[1], paint, block: { style: 'title', text, kicker, sub } };
}

export function cutVisualFields(raw) {
  const data = readCutSource(raw);
  if (!data) return null;
  const { block } = data;
  let dirty = false;
  const stage = el('div', { class: 'qv-stage cvv-stage' });
  const attach = (card) => {
    const box = card.querySelector('.cc-title-box');
    if (!box) return;
    // 비어 있는 작은 글 자리도 만들어 둬요 (눌러서 쓸 수 있게)
    let kicker = box.querySelector('.cc-kicker');
    if (!kicker) { kicker = el('p', { class: 'cc-kicker' }); box.prepend(kicker); }
    let sub = box.querySelector('.cc-sub');
    if (!sub) { sub = el('p', { class: 'cc-sub' }); box.append(sub); }
    const typed = (v, key) => { block[key] = v; dirty = true; };
    inPlace(kicker, block.kicker, '위 작은 글 (예: CHAPTER 03)', (v) => typed(v, 'kicker'), CUT_LIMITS.small);
    inPlace(/** @type {HTMLElement} */ (box.querySelector('.cc-big')), block.text, '큰 글 (예: 사흘 뒤)', (v) => typed(v, 'text'), CUT_LIMITS.text);
    inPlace(sub, block.sub, '아래 작은 글 (예: 해월고 · 오후 4시 12분)', (v) => typed(v, 'sub'), CUT_LIMITS.small);
  };
  const paint = (play = false) => {
    const card = cutCardStage({ ...block, paint: cleanPaint('cut', data.paint) }, ctxFor(stage));
    card.removeAttribute('aria-hidden');
    if (play) card.classList.add('play');
    attach(card);
    stage.replaceChildren(card, el('button', { class: 'qv-small qv-replay', type: 'button', text: '▶ 다시 보기', onclick: () => paint(true) }));
  };
  const root = el('div', { class: 'qv cvv' });
  let timer = 0;
  const color = paintTools('cut', { get: () => data.paint, set: (v) => { data.paint = v; dirty = true; }, redraw: () => layout(),
    nodes: () => [...stage.querySelectorAll('.cc-stage')], onShow: () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const card = stage.querySelector('.cc-stage');
        if (!card) return;
        card.classList.remove('play');
        void (/** @type {HTMLElement} */ (card).offsetWidth);
        card.classList.add('play');
      }, 250);
    } });
  const hint = el('p', { class: 'qv-hint', text: '검은 화면 위의 글자를 눌러 바로 고쳐요. 작은 글은 비워 둬도 돼요. 검은 띠가 닫혔다 열리며 3초쯤 타이틀이 떠요. 뜨는 시간은 「색·효과」에서 바꿔요.' });
  const layout = () => { root.replaceChildren(...[el('div', { class: 'pt-tool' }, color.button('qv-small')), color.panel(), stage, hint].filter(Boolean)); color.show(); };
  paint();
  layout();
  return {
    node: root,
    value: () => (dirty ? [`${data.prefix}${writeCutCard(block)}`, paintLine(data.paint) && `${data.prefix}  ${paintLine(data.paint)}`].filter(Boolean).join('\n') : raw),
  };
}
