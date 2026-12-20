/**
 * 재난문자 · 장면 전환(타이틀/웹툰칸) 보며 고치기.
 * 위에는 독자가 보는 화면, 아래 밝은 편집 카드에서 양식과 글을 고치면 위가 바로 바뀌어요.
 * 아무것도 안 바꾸면 원고를 그대로 둬요.
 */
import { el } from '../../reader/dom.js';
import { drawNotice } from '../../reader/blocks/notice.js?v=da2';
import { alarmScene } from '../../reader/blocks/disaster-alarm.js?v=da2';
import { cutCardStage } from '../../reader/blocks/cinema-cuts.js?v=da2';
import { DISASTER_KINDS, DISASTER_KIND_NAMES, writeDisasterSource } from '../../engine/disaster-alert.js?v=da2';
import { CUT_PANEL_SCENES, CUT_PANEL_SCENE_NAMES, CUT_LIMITS, writeCutCard } from '../../engine/cut-presets.js?v=da2';

const ctxFor = (stage) => ({
  text: (t) => t, append: (n) => stage.append(n), stage, instant: true, reduceMotion: true, authorPreview: true,
  quiet: () => true, vars: {}, onChoose: () => {}, playOnce: () => {},
});

function ui(changed) {
  const input = (label, value, onInput, { max = 40, area = false } = {}) => {
    const box = el(area ? 'textarea' : 'input', { class: 'qv-input', 'aria-label': label, placeholder: label, maxlength: String(max), rows: area ? '3' : null });
    box.value = value ?? '';
    box.addEventListener('input', () => { onInput(box.value); changed(); });
    return box;
  };
  const row = (label, ...kids) => el('div', { class: 'qv-row' }, el('span', { class: 'qv-label', text: label }), ...kids);
  const pills = (label, options, current, onPick) => el('div', { class: 'qv-pills', role: 'radiogroup', 'aria-label': label },
    ...options.map(([value, text]) => el('button', {
      class: `qv-pill${current === value ? ' on' : ''}`, type: 'button', role: 'radio', 'aria-checked': String(current === value), text,
      onclick: () => { if (current !== value) onPick(value); },
    })));
  return { input, row, pills };
}

const DIS_HEAD = /^(\s*)\[공지\s*[:：]\s*재난(?:\s*[·・,，]\s*([^\]]*?))?\s*\]\s*(.*)$/;

/** 재난문자 원고 → 고칠 거리 */
export function readDisasterSource(raw) {
  const rows = String(raw).split(/\r\n|\n|\r/);
  const head = (rows[0] ?? '').match(DIS_HEAD);
  if (!head) return null;
  const lookWord = head[2]?.replace(/\s/g, '');
  if (lookWord && lookWord !== '경보') return null;
  const sep = head[3].indexOf('|');
  const data = { prefix: head[1], indent: '  ', look: lookWord ? 'alarm' : 'basic', label: sep < 0 ? '' : head[3].slice(0, sep).trim(), text: sep < 0 ? head[3].trim() : head[3].slice(sep + 1).trim(), kind: 'emergency' };
  for (const row of rows.slice(1)) {
    const m = row.trim().match(/^종류\s*[:：]\s*(.*)$/);
    if (!m) { if (row.trim()) return null; continue; } // 모르는 줄이 있으면 원문 편집으로
    data.indent = row.match(/^\s*/)[0] || '  ';
    data.kind = DISASTER_KINDS[m[1].replace(/\s/g, '')] ?? 'emergency';
  }
  return data;
}

export function disasterVisualFields(raw) {
  const data = readDisasterSource(raw);
  if (!data) return null;
  let dirty = false;
  const stage = el('div', { class: 'qv-stage' });
  const editor = el('div', { class: 'qv-card' });
  const paint = () => {
    stage.replaceChildren();
    const block = { type: 'notice', style: 'disaster', label: data.label, text: data.text, ...(data.kind !== 'emergency' ? { kind: data.kind } : {}) };
    const ctx = ctxFor(stage);
    if (data.look === 'alarm') stage.append(alarmScene(block, ctx, { framed: true }));
    else drawNotice(block, ctx);
    for (const b of stage.querySelectorAll('button')) b.disabled = true;
  };
  const changed = () => { dirty = true; paint(); };
  const { input, row, pills } = ui(changed);
  const draw = () => editor.replaceChildren(...[
    row('양식', pills('양식', [['basic', '기본 카드'], ['alarm', '화면 경보']], data.look, (v) => { data.look = v; changed(); draw(); })),
    data.look === 'alarm' ? row('종류', pills('종류', Object.entries(DISASTER_KIND_NAMES), data.kind, (v) => { data.kind = v; changed(); draw(); })) : null,
    row('보낸 곳', input('보낸 곳 (예: 해월시청)', data.label, (v) => { data.label = v; }, { max: 40 })),
    row('내용', input('문자 내용', data.text, (v) => { data.text = v; }, { max: 300, area: true })),
    el('p', { class: 'qv-hint', text: data.look === 'alarm'
      ? '화면 경보: 처음 뜰 때 화면이 붉게 번쩍이고 휴대폰이 세 번 떨려요(진동을 끈 독자는 번쩍임만). 독자가 [확인]을 누르면 닫히고, 글 사이에는 작은 카드가 남아요.'
      : '기본 카드: 글 사이에 조용히 기록돼요. 화면 경보로 바꾸면 크게 떠요.' }),
  ].filter(Boolean));
  draw();
  paint();
  return { node: el('div', { class: 'qv' }, stage, editor), value: () => (dirty ? writeDisasterSource(data) : raw) };
}

const CUT_HEAD = /^(\s*)\[전환\s*[:：]\s*(타이틀|웹툰\s*칸)(?:\s*[·・]\s*([^\]]*?))?\s*\]\s*(.*)$/;

/** 장면 전환 원고 → 고칠 거리 (타이틀 · 웹툰칸만) */
export function readCutSource(raw) {
  const rows = String(raw).split(/\r\n|\n|\r/).filter((r) => r.trim());
  const head = (rows[0] ?? '').match(CUT_HEAD);
  if (!head || rows.length > 1) return null;
  if (head[2] === '타이틀') {
    const [text = '', kicker = '', sub = ''] = head[4].split('|').map((v) => v.trim());
    return { prefix: head[1], block: { style: 'title', text, kicker, sub, scene: 'night' } };
  }
  const scene = head[3] ? CUT_PANEL_SCENES[head[3].replace(/\s/g, '')] : 'night';
  if (!scene) return null;
  return { prefix: head[1], block: { style: 'panel', text: head[4].trim(), kicker: '', sub: '', scene } };
}

export function cutVisualFields(raw) {
  const data = readCutSource(raw);
  if (!data) return null;
  const { block } = data;
  let dirty = false;
  const stage = el('div', { class: 'qv-stage' });
  const editor = el('div', { class: 'qv-card' });
  const paint = (play = false) => {
    const card = cutCardStage(block, ctxFor(stage));
    if (play) card.classList.add('play');
    stage.replaceChildren(card, el('button', { class: 'qv-small qv-replay', type: 'button', text: '▶ 다시 보기', onclick: () => paint(true) }));
  };
  const changed = () => { dirty = true; paint(); };
  const { input, row, pills } = ui(changed);
  const draw = () => editor.replaceChildren(...[
    row('종류', pills('종류', [['title', '영화 타이틀'], ['panel', '웹툰 칸']], block.style, (v) => {
      block.style = v;
      if (!block.text) block.text = v === 'title' ? '사흘 뒤' : '그날 밤…';
      changed(); draw();
    })),
    block.style === 'title' ? row('위 작은 글', input('예: CHAPTER 03', block.kicker, (v) => { block.kicker = v; }, { max: CUT_LIMITS.small })) : null,
    row(block.style === 'title' ? '큰 글' : '해설', input(block.style === 'title' ? '예: 사흘 뒤' : '예: 그날 밤…', block.text, (v) => { block.text = v; }, { max: CUT_LIMITS.text })),
    block.style === 'title' ? row('아래 작은 글', input('예: 해월고 · 오후 4시 12분', block.sub, (v) => { block.sub = v; }, { max: CUT_LIMITS.small })) : null,
    block.style === 'panel' ? row('배경', pills('배경', Object.entries(CUT_PANEL_SCENE_NAMES), block.scene, (v) => { block.scene = v; changed(); draw(); })) : null,
    el('p', { class: 'qv-hint', text: block.style === 'title'
      ? '검은 띠가 닫혔다 열리며 3초쯤 타이틀이 떠요. 이야기는 멈추지 않고, 지나간 뒤 글 사이에 작은 제목이 남아요.'
      : '새 칸이 옆에서 밀려 들어오고 해설 상자가 붙어요. 2초쯤 뒤 사라지고 글 사이에 상자가 남아요.' }),
  ].filter(Boolean));
  draw();
  paint(true);
  return { node: el('div', { class: 'qv' }, stage, editor), value: () => (dirty ? `${data.prefix}${writeCutCard(block)}` : raw) };
}
