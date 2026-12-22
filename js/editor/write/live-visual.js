// @ts-check
/**
 * [방송] 블록 '보며 고치기'
 *
 * 원고 글이 언제나 원본이에요. 이 화면은 방송 블록 글을 읽어서 방송 모양으로 보여 주고,
 * 고친 내용을 다시 같은 문법의 글로 돌려줘요 (제미나이가 쓴 글과 그대로 섞여요).
 *
 *   readLiveSource(raw)   방송 블록 글 → 편집용 모델 (방송 머리줄이 아니면 null)
 *   writeLiveSource(m)    편집용 모델 → 방송 블록 글
 *   liveVisualFields(raw) 보며 고치기 화면 { node, value() }
 *
 * 모르는 줄(후원·투표·틀린 줄)은 건드리지 않고 '원문 줄'로 그대로 둬요.
 */
import { paintTools } from './paint-panel.js?v=ntc1';
import { takePaint, paintLine } from '../../engine/block-paint.js?v=ntc1';
import { el } from '../../reader/dom.js';

const KEYS = { 게임: 'game', 카테고리: 'game', 시청자: 'viewers', 분위기: 'mood', 화면: 'screen', 스트리머: 'streamer', 방장: 'streamer', 후원: 'donate', 투표: 'poll', 채팅입력: 'input', 군중채팅: 'crowd', 자동채팅: 'crowd' };
const MOODS = [['fun', '웃김'], ['scary', '공포'], ['hype', '흥분'], ['calm', '잔잔']];
const MOOD_OF = { 웃김: 'fun', 웃음: 'fun', 공포: 'scary', 무서움: 'scary', 흥분: 'hype', 열광: 'hype', 평온: 'calm', 잔잔: 'calm' };
const ON = /^(켜기|켬|on|네|예)$/i;
const OFF = /^(끄기|끔|off|아니요)$/i;
const HEAD = /^(\s*)\[(방송|라이브|인방)(?:\s*[:：]\s*([^\]]*))?\]\s*$/;
const LEAD = /^[(（]\s*(\d+(?:\.\d+)?)\s*초\s*[)）]\s*(.*)$/;
const TAIL = /^(.*?)\s*[(（]\s*(\d+(?:\.\d+)?)\s*초\s*[)）]$/;
const SILENT = /^[(（]\s*(정적|침묵)\s*[)）]$/;

/** 초 → 글 (0.1초 단위) */
export const secText = (n) => String(Math.round(n * 10) / 10);
const clean = (s, max) => String(s ?? '').replace(/[\r\n]+/g, ' ').slice(0, max);
const cleanNick = (s) => clean(s, 20).replace(/[:：[\]]/g, '').trim();
const nickTone = (nick) => { let h = 0; for (const ch of nick) h = (h * 31 + /** @type {number} */ (ch.codePointAt(0))) | 0; return Math.abs(h) % 8; };

/**
 * @typedef {{ kind: 'screen', text: string, delay: number|null }
 *   | { kind: 'streamer', text: string, silent: boolean, ms: number|null, delay: number|null }
 *   | { kind: 'chat', from: string, text: string, at: boolean, delay: number|null }
 *   | { kind: 'raw', text: string }} LiveRow
 * @typedef {{ nl: string, paint: Record<string, any>, indent: string, head: { indent: string, word: string, channel: string, title: string },
 *   game: string|null, viewers: string|null, mood: string|null, input: boolean|null, crowd: boolean|null, rows: LiveRow[] }} LiveModel
 */

/** @param {string} raw @returns {LiveModel | null} */
export function readLiveSource(raw) {
  const nl = raw.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  const { paint, lines } = takePaint('live', raw.split(/\r\n|\n|\r/));
  const h = lines[0]?.match(HEAD);
  if (!h) return null;
  const [channel = '', ...rest] = (h[3] ?? '').split('|').map((x) => x.trim());
  /** @type {LiveModel} */
  const model = { nl, paint, indent: '  ', head: { indent: h[1], word: h[2], channel, title: rest.join(' | ') },
    game: null, viewers: null, mood: null, input: null, crowd: null, rows: [] };
  let indentSeen = false;
  for (const line of lines.slice(1)) {
    const t = line.trim();
    if (!t) continue;
    if (!indentSeen) { model.indent = line.match(/^\s*/)?.[0] || '  '; indentSeen = true; }
    const lead = t.match(LEAD);
    const delay = lead ? Number(lead[1]) : null;
    const body = lead ? lead[2] : t;
    const m = body.match(/^(@)?([^:：]{1,20})\s*[:：]\s*(.*)$/);
    const keep = () => model.rows.push({ kind: 'raw', text: t });
    if (!m) { keep(); continue; }
    const name = m[2].trim(), value = m[3].trim();
    const key = m[1] ? null : KEYS[/** @type {keyof typeof KEYS} */ (name.replace(/\s/g, ''))];
    if (key && lead && key !== 'screen' && key !== 'streamer') { keep(); continue; }
    if (key === 'game') model.game = value;
    else if (key === 'viewers') model.viewers = value;
    else if (key === 'mood' && MOOD_OF[/** @type {keyof typeof MOOD_OF} */ (value)]) model.mood = value;
    else if ((key === 'input' || key === 'crowd') && (ON.test(value) || OFF.test(value))) model[key] = ON.test(value);
    else if (key === 'screen' && value) model.rows.push({ kind: 'screen', text: value, delay });
    else if (key === 'streamer') {
      const tail = value.match(TAIL);
      const say = (tail ? tail[1] : value).trim();
      const silent = SILENT.test(say);
      if (!silent && !say) { keep(); continue; }
      model.rows.push({ kind: 'streamer', text: silent ? '' : say, silent, ms: tail ? Number(tail[2]) : null, delay });
    } else if (!key && value) model.rows.push({ kind: 'chat', from: name, text: value, at: Boolean(m[1]), delay });
    else keep();
  }
  return model;
}

/** @param {LiveModel} m */
export function writeLiveSource(m) {
  const head = `${m.head.indent}[${m.head.word}: ${clean(m.head.channel, 40).replace(/[|\]]/g, '').trim() || '게임 방송'}${m.head.title.trim() ? ` | ${clean(m.head.title, 100).replace(/\]/g, '').trim()}` : ''}]`;
  const out = [head];
  const add = (s) => out.push(m.indent + s);
  if (paintLine(m.paint)) add(paintLine(m.paint));
  if (m.game !== null && m.game.trim()) add(`게임: ${clean(m.game, 40).trim()}`);
  if (m.viewers !== null && m.viewers.trim()) add(`시청자: ${clean(m.viewers, 14).trim()}`);
  if (m.mood) add(`분위기: ${m.mood}`);
  if (m.input !== null) add(`채팅 입력: ${m.input ? '켜기' : '끄기'}`);
  if (m.crowd !== null) add(`군중 채팅: ${m.crowd ? '켜기' : '끄기'}`);
  for (const r of m.rows) {
    const lead = 'delay' in r && r.delay !== null ? `(${secText(r.delay)}초)` : '';
    if (r.kind === 'raw') add(r.text);
    else if (r.kind === 'screen') { if (clean(r.text, 300).trim()) add(`${lead}화면: ${clean(r.text, 300).trim()}`); }
    else if (r.kind === 'streamer') {
      // 아직 비어 있는 줄은 글에 넣지 않아요 (가짜 내용으로 채우지 않음)
      if (!r.silent && !clean(r.text, 300).trim()) continue;
      const say = r.silent ? '(정적)' : clean(r.text, 300).trim();
      const ms = r.ms !== null ? ` (${secText(r.ms)}초)` : r.silent ? ' (1.5초)' : '';
      add(`${lead}스트리머: ${say}${ms}`);
    } else {
      if (!clean(r.text, 200).trim()) continue;
      const from = cleanNick(r.from) || '시청자';
      const at = r.at || Boolean(KEYS[/** @type {keyof typeof KEYS} */ (from.replace(/\s/g, ''))]);
      add(`${lead}${at ? '@' : ''}${from}: ${clean(r.text, 200).trim()}`);
    }
  }
  return out.join(m.nl);
}


const isStep = (r) => r.kind === 'screen' || r.kind === 'streamer';
const clampSec = (n) => Math.min(60, Math.max(0.1, Math.round(n * 10) / 10));
const STEP_KINDS = [['screen', '화면'], ['say', '자막'], ['silent', '정적']];

/**
 * 글자 자체를 고치는 칸 (흰 입력칸 없이 독자 화면 그대로, 점선만)
 * 줄바꿈은 넣지 않아요. 서식 없는 글만 받아요.
 */
function editable(tag, value, label, onText, cls = '', max = 200) {
  const node = el(tag, { class: `lvv-ed ${cls}`.trim(), role: 'textbox', 'aria-label': label, 'data-ph': label, spellcheck: 'false' });
  node.setAttribute('contenteditable', 'plaintext-only');
  if (node.contentEditable !== 'plaintext-only') node.setAttribute('contenteditable', 'true');
  node.textContent = value;
  node.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); node.blur(); } });
  node.addEventListener('input', () => {
    const text = (node.textContent ?? '').replace(/[\r\n]+/g, ' ');
    if (text.length > max) node.textContent = text.slice(0, max);
    onText(text.slice(0, max));
  });
  // 글자를 다 지워도 빈 칸이 남도록 (안내 글자가 보이게)
  node.addEventListener('blur', () => { if (!node.textContent?.trim()) node.textContent = ''; });
  return node;
}

/**
 * 보며 고치기 화면
 * @param {string} raw
 * @returns {{ node: HTMLElement, value: () => string | null } | null}
 */
export function liveVisualFields(raw) {
  const first = readLiveSource(raw);
  if (!first) return null;
  /** @type {LiveModel} */
  let model = first;
  let pickedStep = model.rows.findIndex(isStep);
  let pickedRow = -1;
  let codeOpen = false;
  let styleOpen = false;
  const root = el('div', { class: 'lvv' });
  const code = el('textarea', { class: 'lvv-code', rows: 10, spellcheck: false, 'aria-label': '방송 블록 원문' });
  const codeNote = el('p', { class: 'form-error', role: 'alert', hidden: true });

  const btn = (text, onclick, cls = '', label = '') => el('button', { type: 'button', class: `lvv-btn ${cls}`.trim(), text, onclick, ...(label ? { 'aria-label': label } : {}) });
  const moodId = () => MOOD_OF[/** @type {keyof typeof MOOD_OF} */ (model.mood ?? '')] ?? 'fun';
  /** 등장 시간 −/+ (작은 글자) */
  const stepper = (label, value, set, { allowNone = true, none = '바로', after = ' 뒤' } = {}) => el('span', { class: 'lvv-step', role: 'group', 'aria-label': label },
    el('span', { class: 'lvv-step-label', text: label }),
    btn('−', () => { set(value === null ? null : value <= 0.5 ? (allowNone ? null : 0.5) : clampSec(value - 0.5)); draw(); }, 'lvv-tiny', `${label} 줄이기`),
    el('span', { class: 'lvv-step-value', text: value === null ? none : value === 0 ? '처음부터' : `${secText(value)}초${after}` }),
    btn('+', () => { set(clampSec((value ?? 0) + 0.5)); draw(); }, 'lvv-tiny', `${label} 늘리기`));
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= model.rows.length) return i;
    [model.rows[i], model.rows[j]] = [model.rows[j], model.rows[i]];
    return j;
  };
  const chipText = (r, n) => `${n + 1}. ${r.kind === 'screen' ? '화면' : r.silent ? '정적' : '자막'} ${r.delay === null ? '바로' : `${secText(r.delay)}초 뒤`}${r.kind === 'streamer' && r.ms !== null ? ` · ${secText(r.ms)}초` : ''}`;

  const paint = paintTools('live', { get: () => model.paint, set: (v) => { model.paint = v; }, redraw: () => draw() });
  function head() {
    return el('div', { class: 'lvv-head' },
      el('span', { class: 'lvv-head-title', text: '방송 블록' }),
      codeOpen ? null : btn('스타일', () => { styleOpen = !styleOpen; draw(); }, `lvv-head-btn${styleOpen ? ' is-on' : ''}`, '방송 분위기·군중 채팅·독자 채팅 설정'),
      codeOpen ? null : paint.button('lvv-btn lvv-head-btn'),
      btn('{ }', toggleCode, `lvv-head-btn lvv-mono${codeOpen ? ' is-on' : ''}`, codeOpen ? '보며 고치기로 돌아가기' : '코드로 보기'));
  }
  function stylePop() {
    if (!styleOpen || codeOpen) return null;
    const pill = (text, on, onclick) => el('button', { type: 'button', class: `lvv-pill-btn${on ? ' is-on' : ''}`, 'aria-pressed': String(on), text, onclick });
    return el('div', { class: 'lvv-pop', role: 'group', 'aria-label': '방송 스타일' },
      el('div', { class: 'lvv-pop-row' }, el('span', { text: '분위기' }),
        el('span', { class: 'lvv-pop-pills' }, ...MOODS.map(([id, word]) => pill(word, moodId() === id, () => { model.mood = id === 'fun' && !model.mood ? null : word; draw(); })))),
      el('div', { class: 'lvv-pop-row' }, el('span', { text: '군중 채팅' }),
        el('span', { class: 'lvv-pop-pills' }, pill('켜기', model.crowd !== false, () => { model.crowd = null; draw(); }), pill('끄기', model.crowd === false, () => { model.crowd = false; draw(); }))),
      el('div', { class: 'lvv-pop-row' }, el('span', { text: '독자 채팅 입력' }),
        el('span', { class: 'lvv-pop-pills' }, pill('켜기', model.input === true, () => { model.input = true; draw(); }), pill('끄기', model.input !== true, () => { model.input = null; draw(); }))));
  }

  /** 방송 화면 = 지금 장면(가운데 큰 글) + 스트리머 자막(아래 띠) */
  function screen() {
    const step = model.rows[pickedStep];
    const hasStep = step && isStep(step);
    const upTo = hasStep ? pickedStep : model.rows.length - 1;
    let sceneAt = -1;
    for (let k = upTo; k >= 0; k--) if (model.rows[k]?.kind === 'screen') { sceneAt = k; break; }
    if (sceneAt < 0) sceneAt = model.rows.findIndex((r) => r.kind === 'screen');
    const sceneRow = model.rows[sceneAt];
    const sayRow = hasStep && step.kind === 'streamer' ? step : null;
    const timeTag = (r) => el('span', { class: 'lvv-time', text: [r.delay === null ? '바로' : `${secText(r.delay)}초 뒤`, r.kind === 'streamer' && r.ms !== null ? `${secText(r.ms)}초 동안` : ''].filter(Boolean).join(' · ') });
    const scene = sceneRow?.kind === 'screen'
      ? el('div', { class: 'lvv-scene-wrap' },
        el('span', { class: 'lvv-label', text: '화면 글' }),
        editable('p', sceneRow.text, '방송 화면에 보일 글', (v) => { sceneRow.text = v; }, 'lvv-scene', 300),
        timeTag(sceneRow))
      : el('button', { type: 'button', class: 'lvv-ghost', text: '+ 화면 글 넣기', onclick: () => insertStep('screen', 0) });
    const say = sayRow
      ? el('div', { class: 'lvv-say-wrap' },
        el('span', { class: 'lvv-label', text: sayRow.silent ? '정적' : '자막' }),
        sayRow.silent ? el('p', { class: 'lvv-sub lvv-quiet', text: '(말없이 쉬어요)' })
          : editable('p', sayRow.text, '스트리머 자막', (v) => { sayRow.text = v; }, 'lvv-sub', 300),
        timeTag(sayRow))
      : el('button', { type: 'button', class: 'lvv-ghost lvv-ghost-say', text: '+ 자막 넣기', onclick: () => insertStep('streamer', hasStep ? pickedStep + 1 : model.rows.length) });
    return el('div', { class: `lvv-stream lv-${moodId()}` },
      el('div', { class: 'lvv-top' },
        el('span', { class: 'lvv-live', text: 'LIVE' }),
        el('span', { class: 'lvv-viewers' }, el('span', { class: 'lvv-eye', 'aria-hidden': 'true' }),
          editable('span', model.viewers ?? '', '시청자 수', (v) => { model.viewers = v; }, 'lvv-viewer-num', 14))),
      scene, say);
  }
  function insertStep(kind, at) {
    model.rows.splice(at, 0, kind === 'screen' ? { kind: 'screen', text: '', delay: null } : { kind: 'streamer', text: '', silent: false, ms: 2, delay: null });
    if (pickedRow >= at) pickedRow++;
    pickedStep = at;
    draw();
    /** @type {HTMLElement | null} */ (root.querySelector(kind === 'screen' ? '.lvv-scene' : '.lvv-sub'))?.focus();
  }
  function stepBar() {
    const steps = model.rows.map((r, i) => [r, i]).filter(([r]) => isStep(r));
    const step = model.rows[pickedStep];
    const chips = el('div', { class: 'lvv-chips', role: 'tablist', 'aria-label': '자막 순서' },
      el('span', { class: 'lvv-bar-label', text: '순서' }),
      ...steps.map(([r, i], n) => el('button', {
        type: 'button', role: 'tab', class: `lvv-chip${i === pickedStep ? ' is-on' : ''}`, 'aria-selected': String(i === pickedStep),
        text: chipText(r, n), onclick: () => { pickedStep = i; pickedRow = -1; draw(); },
      })),
      btn('+ 화면', () => insertStep('screen', model.rows.length), 'lvv-chip lvv-chip-add'),
      btn('+ 자막', () => insertStep('streamer', model.rows.length), 'lvv-chip lvv-chip-add'));
    // 채팅 줄을 고르는 동안엔 자막 설정을 접어 둬요 (등장 버튼이 두 개 보이지 않게)
    if (!step || !isStep(step)) return el('div', { class: 'lvv-stepbar' }, chips);
    const kindNow = step.kind === 'screen' ? 'screen' : step.silent ? 'silent' : 'say';
    const nextKind = STEP_KINDS[(STEP_KINDS.findIndex(([k]) => k === kindNow) + 1) % STEP_KINDS.length][0];
    return el('div', { class: 'lvv-stepbar' }, chips,
      el('div', { class: 'lvv-step-tools' },
        btn(STEP_KINDS.find(([k]) => k === kindNow)[1], () => {
          const base = { text: step.text, delay: step.delay };
          model.rows[pickedStep] = nextKind === 'screen' ? { kind: 'screen', ...base }
            : { kind: 'streamer', ...base, silent: nextKind === 'silent', ms: nextKind === 'silent' ? 1.5 : 2 };
          draw();
        }, 'lvv-text-btn lvv-kind', '종류 바꾸기 (화면 → 자막 → 정적)'),
        stepper('등장', step.delay, (v) => { step.delay = v; }),
        step.kind === 'streamer' ? stepper('동안', step.ms, (v) => { step.ms = v; }, { allowNone: !step.silent, none: '계속', after: '' }) : null,
        btn('삭제', () => { model.rows.splice(pickedStep, 1); pickedStep = model.rows.findIndex(isStep); draw(); }, 'lvv-text-btn lvv-danger', '이 순서 삭제')));
  }
  function info() {
    return el('div', { class: 'lvv-info' },
      el('span', { class: 'lvv-avatar', 'aria-hidden': 'true', text: (model.head.channel.trim()[0] ?? '방').toUpperCase() }),
      el('div', { class: 'lvv-info-text' },
        editable('strong', model.head.title, '방송 제목', (v) => { model.head.title = v; }, 'lvv-title', 100),
        el('div', { class: 'lvv-info-line' },
          editable('span', model.head.channel, '스트리머 이름', (v) => { model.head.channel = v; const a = root.querySelector(".lvv-avatar"); if (a) a.textContent = (v.trim()[0] ?? "방").toUpperCase(); }, 'lvv-channel', 40),
          editable('span', model.game ?? '', '태그', (v) => { model.game = v; }, 'lvv-tag', 40))));
  }

  function chat() {
    let stepNo = 0;
    const list = el('ol', { class: 'lvv-chat', 'aria-label': '채팅 (위에서부터 차례로 올라와요)' });
    model.rows.forEach((r, i) => {
      if (isStep(r)) {
        stepNo++;
        list.append(el('li', { class: 'lvv-mark' }, el('button', { type: 'button', class: `lvv-mark-btn${i === pickedStep ? ' is-on' : ''}`, text: `${r.kind === 'screen' ? '화면' : r.silent ? '정적' : '자막'} ${stepNo}`, onclick: () => { pickedStep = i; pickedRow = -1; draw(); } })));
        return;
      }
      const on = i === pickedRow;
      const line = r.kind === 'raw'
        ? el('p', { class: 'lvv-line' }, el('span', { class: 'lvv-raw-tag', text: '원문' }), editable('span', r.text, '원문 줄', (v) => { r.text = v; }, 'lvv-msg', 400))
        : el('p', { class: 'lvv-line' },
          editable('span', r.from, '닉네임', (v) => { r.from = v; }, `lvv-nick lv-n${nickTone(r.from)}`, 20),
          el('span', { class: 'lvv-colon', 'aria-hidden': 'true', text: ' : ' }),
          editable('span', r.text, '채팅 내용', (v) => { r.text = v; }, 'lvv-msg', 200),
          !on && r.delay !== null ? el('span', { class: 'lvv-badge', text: r.delay === 0 ? '처음부터' : `${secText(r.delay)}초` }) : null);
      const item = el('li', { class: `lvv-item${on ? ' is-on' : ''}`, 'data-chat': i }, line,
        on ? el('div', { class: 'lvv-mini', role: 'group', 'aria-label': '이 채팅 설정' },
          r.kind === 'chat' ? stepper('등장', r.delay, (v) => { r.delay = v; }) : null,
          btn('위', () => { pickedRow = move(i, -1); draw(); }, 'lvv-text-btn', '한 줄 위로'),
          btn('아래', () => { pickedRow = move(i, 1); draw(); }, 'lvv-text-btn', '한 줄 아래로'),
          btn('복제', () => { model.rows.splice(i + 1, 0, { ...r }); pickedRow = i + 1; draw(); }, 'lvv-text-btn'),
          btn('✕', () => { model.rows.splice(i, 1); pickedRow = -1; if (pickedStep > i) pickedStep--; draw(); }, 'lvv-text-btn lvv-danger', '이 채팅 삭제')) : null);
      // 줄을 누르면 그 줄 아래에만 미니 바
      item.addEventListener('focusin', () => {
        if (pickedRow === i) return;
        const at = /** @type {HTMLElement} */ (document.activeElement);
        const which = at?.classList.contains('lvv-nick') ? '.lvv-nick' : '.lvv-msg';
        pickedRow = i;
        draw();
        /** @type {HTMLElement | null} */ (root.querySelector(`[data-chat="${i}"] ${which}`))?.focus();
      });
      list.append(item);
    });
    return el('div', { class: 'lvv-chatbox' },
      el('div', { class: 'lvv-chat-head' }, el('span', { text: '채팅' }), el('span', { class: 'lvv-dim', text: '실시간' })),
      list,
      btn('+ 새 채팅 추가', () => {
        model.rows.push({ kind: 'chat', from: '', text: '', at: false, delay: null });
        pickedRow = model.rows.length - 1;
        draw();
        /** @type {HTMLElement | null} */ (root.querySelector(`[data-chat="${pickedRow}"] .lvv-nick`))?.focus();
      }, 'lvv-add'));
  }

  function toggleCode() {
    if (codeOpen) {
      const next = readLiveSource(code.value);
      if (!next) { codeNote.hidden = false; codeNote.textContent = '첫 줄은 [방송: 채널 | 제목] 모양이어야 화면으로 볼 수 있어요.'; return; }
      model = next; paint.reset();
      pickedStep = model.rows.findIndex(isStep);
      pickedRow = -1;
      codeOpen = false;
    } else {
      code.value = writeLiveSource(model);
      codeOpen = true;
      styleOpen = false;
    }
    codeNote.hidden = true;
    draw();
  }
  function draw() {
    root.replaceChildren(...[head(), stylePop(), ...(codeOpen ? [code, codeNote] : [paint.panel(), paint.card(screen(), stepBar(), info(), chat())])].filter(Boolean));
  }
  draw();
  return { node: root, value: () => (codeOpen ? code.value : writeLiveSource(model)) };
}
