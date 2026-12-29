// @ts-check
/**
 * 작은 알림 '보며 고치기': 카톡 알림 · 앱 푸시 · 토스트 · 시간 위젯 (모두 원고 한 줄)
 *
 *   readAlertSource(raw)    원고 한 줄 → 편집용 모델 (다른 블록이면 null)
 *   writeAlertSource(m)     편집용 모델 → 원고 한 줄 (꼭 써야 할 칸이 비면 null)
 *   alertVisualFields(raw)  화면 { node, value() }
 */
import { el } from '../../reader/dom.js';
import { drawNotice, outlineIcon, BELL_ICON } from '../../reader/blocks/notice.js?v=stg15';
import { drawNotify } from '../../reader/blocks/notify.js';
import { CLOCK_TIME } from '../../engine/story.js?v=stg15';
import { editable } from './choice-visual.js?v=ppr1';

const LINE = /^(\s*(?:\[(?:소리|화면)\s*[:：][^\]]*\]\s*)*)(\[(?:알림\s*[:：]\s*(카톡|카카오톡)|공지\s*[:：]\s*(푸시|토스트|위젯))\s*\])\s*(.*)$/;
const KINDS = { 카톡: 'kakao', 카카오톡: 'kakao', 푸시: 'push', 토스트: 'toast', 위젯: 'widget' };

/** @typedef {{ raw: string, head: string, kind: string, label: string, text: string, time: string, dirty: boolean }} Alert */

/** @param {string} raw @returns {Alert | null} */
export function readAlertSource(raw) {
  const hit = /[\r\n]/.test(raw.trimEnd()) ? null : raw.trimEnd().match(LINE);
  if (!hit) return null;
  const kind = KINDS[/** @type {keyof typeof KINDS} */ (hit[3] ?? hit[4])];
  const value = hit[5].trim();
  /** @type {Alert} */
  const m = { raw, head: hit[1] + hit[2], kind, label: '', text: value, time: '', dirty: false };
  if (kind === 'kakao') [m.label = '', m.text = '', m.time = ''] = value.split('|').map((s) => s.trim());
  else if (kind !== 'toast') {
    const at = value.indexOf('|');
    if (at < 0) return null;
    m.label = value.slice(0, at).trim();
    m.text = value.slice(at + 1).trim();
  }
  return m;
}

/** "9:05" → "09:05" */
const clock = (v) => (/^\d:\d\d$/.test(v.trim()) ? `0${v.trim()}` : v.trim());

/** @param {Alert} m */
export function writeAlertSource(m) {
  if (!m.dirty) return m.raw;
  const label = m.kind === 'widget' ? clock(m.label) : m.label.trim(), text = m.text.trim(), time = clock(m.time);
  if (!text || (m.kind !== 'toast' && !label)) return null;
  if (m.kind === 'widget' && !CLOCK_TIME.test(label)) return null;
  if (time && !CLOCK_TIME.test(time)) return null;
  return `${m.head} ${[...(m.kind === 'toast' ? [] : [label]), text, ...(time ? [time] : [])].join(' | ')}`;
}

/** @param {string} raw */
export function alertVisualFields(raw) {
  const first = readAlertSource(raw);
  if (!first) return null;
  const m = first;
  const floats = m.kind === 'push' || m.kind === 'toast';
  const root = el('div', { class: 'cmv alv' });
  const page = el('div', { class: `alv-page alv-${m.kind}` });
  const hint = el('p', { class: 'cmv-hint' });
  let timer = 0;
  let playing = false;

  const cell = (key, label, { cls = '', ph = label, max = 100, time = false } = {}) => {
    const node = editable('span', m[key], label, (v) => { m[key] = key === 'text' && m.kind !== 'kakao' ? v : v.replace(/\|/g, '｜'); m.dirty = true; }, { cls, max });
    node.setAttribute('data-ph', ph);
    if (time) node.addEventListener('blur', () => { m[key] = clock(m[key]); node.textContent = m[key]; });
    return node;
  };
  /** 독자용 그림을 그대로 그린 뒤, 글자만 고칠 수 있는 칸으로 바꿔요 */
  const swap = (selector, node) => page.querySelector(selector)?.replaceChildren(node);
  const lines = (n) => Array.from({ length: n }, () => el('i', { class: 'alv-line', 'aria-hidden': 'true' }));

  function edit() {
    const ctx = { instant: true, text: (s) => String(s ?? ''), character: () => ({ name: '' }), append: (n) => page.append(n) };
    page.replaceChildren();
    if (m.kind === 'kakao') {
      drawNotify({ type: 'notify', app: '카톡', title: m.label || ' ', text: m.text, time: m.time }, ctx);
      swap('.n-title', cell('label', '보낸 사람'));
      swap('.n-text', cell('text', '메시지', { max: 1000 }));
      swap('.n-time', cell('time', '시간', { ph: '지금', max: 5, time: true }));
    } else if (m.kind === 'widget') {
      drawNotice({ type: 'notice', style: 'widget', label: m.label, text: m.text }, ctx);
      swap('.notice-time', cell('label', '시각', { ph: '01:02', max: 5, time: true }));
      swap('p', cell('text', '내용', { max: 4000 }));
    } else if (m.kind === 'push') {
      page.append(el('div', { class: 'notice-banner' },
        el('span', { class: 'notice-banner-head' }, outlineIcon(BELL_ICON), el('strong', {}, cell('label', '앱 이름')), el('small', { text: '방금 전' })),
        el('span', { class: 'notice-banner-text' }, cell('text', '알림 내용', { max: 4000 }))), ...lines(4));
    } else {
      page.append(...lines(4), el('p', { class: 'notice-pill' }, el('span', { class: 'notice-kicker', text: 'SYSTEM //' }), cell('text', '알림 내용', { max: 4000 })));
    }
  }
  /** 내려왔다가 저절로 사라지는 것까지 보여 준 뒤 고치기로 돌아와요 */
  function show() {
    page.replaceChildren(...lines(5));
    drawNotice({ type: 'notice', style: m.kind, label: m.label, text: m.text || ' ' }, { text: (s) => String(s ?? ''), stage: page, insideScroller: true, instant: false });
    timer = window.setTimeout(() => { playing = false; draw(); }, m.kind === 'push' ? 4100 : 3100);
  }
  const play = el('button', { type: 'button', class: 'chv-btn cmv-play', onclick: () => { playing = !playing; draw(); } });
  function draw() {
    clearTimeout(timer);
    play.textContent = playing ? '✎ 고치기' : '▶ 해 보기';
    hint.textContent = playing ? '잠깐 나왔다가 저절로 사라져요.' : m.kind === 'kakao' ? '점선 글자를 누르면 바로 고쳐요. 시간은 17:05처럼 쓰고, 비우면 「지금」으로 나와요.'
      : m.kind === 'widget' ? '점선 글자를 누르면 바로 고쳐요. 시각은 01:02처럼 써요.' : '점선 글자를 누르면 바로 고쳐요.';
    page.classList.toggle('is-playing', playing);
    if (playing) show(); else edit();
  }
  root.append(el('div', { class: 'cmv-top' }, hint, floats ? play : null), page);
  draw();
  return { node: root, value: () => writeAlertSource(m) };
}
