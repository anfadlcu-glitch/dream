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
import { el } from '../../reader/dom.js';

const KEYS = { 게임: 'game', 카테고리: 'game', 시청자: 'viewers', 분위기: 'mood', 화면: 'screen', 스트리머: 'streamer', 방장: 'streamer', 후원: 'donate', 투표: 'poll', 채팅입력: 'input', 군중채팅: 'crowd', 자동채팅: 'crowd' };
const MOODS = [['fun', '웃김'], ['scary', '공포'], ['hype', '흥분'], ['calm', '잔잔']];
const MOOD_OF = { 웃김: 'fun', 웃음: 'fun', 공포: 'scary', 무서움: 'scary', 흥분: 'hype', 열광: 'hype', 평온: 'calm', 잔잔: 'calm' };
const ON = /^(켜기|켬|on|네|예)$/i;
const OFF = /^(끄기|끔|off|아니요)$/i;
const HEAD = /^(\s*)\[(방송|라이브|인방)\s*[:：]\s*([^\]]*)\]\s*$/;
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
 * @typedef {{ nl: string, indent: string, head: { indent: string, word: string, channel: string, title: string },
 *   game: string|null, viewers: string|null, mood: string|null, input: boolean|null, crowd: boolean|null, rows: LiveRow[] }} LiveModel
 */

/** @param {string} raw @returns {LiveModel | null} */
export function readLiveSource(raw) {
  const nl = raw.match(/\r\n|\n|\r/)?.[0] ?? '\n';
  const lines = raw.split(/\r\n|\n|\r/);
  const h = lines[0]?.match(HEAD);
  if (!h) return null;
  const [channel = '', ...rest] = h[3].split('|').map((x) => x.trim());
  /** @type {LiveModel} */
  const model = { nl, indent: '  ', head: { indent: h[1], word: h[2], channel, title: rest.join(' | ') },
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
  const root = el('div', { class: 'lvv' });
  const code = el('textarea', { class: 'lvv-code', rows: 10, spellcheck: false, 'aria-label': '방송 블록 원문' });
  const codeNote = el('p', { class: 'form-error', role: 'alert', hidden: true });

  const btn = (text, onclick, cls = '', label = '') => el('button', { type: 'button', class: `lvv-btn ${cls}`.trim(), text, onclick, ...(label ? { 'aria-label': label } : {}) });
  const field = (value, label, oninput, cls = '', max = 200, multi = false) => {
    // 긴 채팅·자막은 여러 줄로 보이게(줄바꿈 글자는 넣지 않음)
    const input = multi
      ? el('textarea', { class: `lvv-in lvv-wrap ${cls}`.trim(), 'aria-label': label, maxlength: max, placeholder: label, rows: 1, spellcheck: false })
      : el('input', { type: 'text', class: `lvv-in ${cls}`.trim(), 'aria-label': label, maxlength: max, placeholder: label });
    if (multi) input.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
    input.value = value;
    input.addEventListener('input', () => oninput(input.value));
    return input;
  };
  /** 등장 시간: 없음(바로) ↔ 0.5초씩 */
  const stepper = (label, value, set, { allowNone = true, none = '바로' } = {}) => el('div', { class: 'lvv-step', role: 'group', 'aria-label': label },
    el('span', { class: 'lvv-step-label', text: label }),
    btn('−', () => { set(value === null ? null : value <= 0.5 ? (allowNone ? null : 0.5) : clampSec(value - 0.5)); draw(); }, 'lvv-round', `${label} 줄이기`),
    el('span', { class: 'lvv-step-value', text: value === null ? none : value === 0 ? '처음부터' : `${secText(value)}초${allowNone ? ' 뒤' : ''}` }),
    btn('+', () => { set(clampSec((value ?? 0) + 0.5)); draw(); }, 'lvv-round', `${label} 늘리기`));
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= model.rows.length) return i;
    const rows = model.rows;
    [rows[i], rows[j]] = [rows[j], rows[i]];
    return j;
  };

  function streamPart() {
    const steps = model.rows.map((r, i) => [r, i]).filter(([r]) => isStep(r));
    const step = model.rows[pickedStep];
    const sub = step && isStep(step)
      ? step.kind === 'streamer' && step.silent
        ? el('p', { class: 'lvv-silent', text: '(정적) 아무 말 없이 쉬어요' })
        : field(step.text, step.kind === 'screen' ? '방송 화면 장면' : '스트리머 말', (v) => { step.text = v.replace(/[\r\n]+/g, ' '); refreshChip(); }, 'lvv-sub', 300, true)
      : el('p', { class: 'lvv-silent', text: '아래 + 장면 / + 말로 자막을 넣어 보세요' });
    const chips = el('div', { class: 'lvv-chips', role: 'tablist', 'aria-label': '자막 순서' },
      ...steps.map(([r, i], n) => el('button', {
        type: 'button', role: 'tab', class: `lvv-chip${i === pickedStep ? ' is-on' : ''}`, 'aria-selected': String(i === pickedStep),
        'data-row': i, text: chipText(r, n), onclick: () => { pickedStep = i; pickedRow = -1; draw(); },
      })),
      btn('+ 장면', () => addStep('screen'), 'lvv-chip lvv-chip-add'),
      btn('+ 말', () => addStep('streamer'), 'lvv-chip lvv-chip-add'));
    const tools = step && isStep(step) && pickedRow === -1 ? el('div', { class: 'lvv-tools' },
      el('div', { class: 'lvv-seg', role: 'group', 'aria-label': '자막 종류' },
        ...[['screen', '장면'], ['say', '말'], ['silent', '정적']].map(([k, label]) => {
          const on = k === 'screen' ? step.kind === 'screen' : k === 'silent' ? step.kind === 'streamer' && step.silent : step.kind === 'streamer' && !step.silent;
          return el('button', { type: 'button', class: `lvv-btn${on ? ' is-on' : ''}`, 'aria-pressed': String(on), text: label, onclick: () => {
            const base = { text: step.text, delay: step.delay };
            model.rows[pickedStep] = k === 'screen' ? { kind: 'screen', ...base }
              : { kind: 'streamer', ...base, silent: k === 'silent', ms: k === 'silent' ? (step.kind === 'streamer' && step.ms !== null ? step.ms : 1.5) : step.kind === 'streamer' ? step.ms : null };
            draw();
          } });
        })),
      stepper('등장', step.delay, (v) => { step.delay = v; }),
      step.kind === 'streamer' ? stepper('머묾', step.ms, (v) => { step.ms = v; }, { allowNone: !step.silent, none: '다음 줄까지' }) : null,
      el('div', { class: 'lvv-row-tools' },
        btn('앞으로', () => { pickedStep = move(pickedStep, -1); draw(); }, '', '이 자막을 한 줄 앞으로'),
        btn('뒤로', () => { pickedStep = move(pickedStep, 1); draw(); }, '', '이 자막을 한 줄 뒤로'),
        btn('삭제', () => { model.rows.splice(pickedStep, 1); pickedStep = model.rows.findIndex(isStep); draw(); }, 'lvv-danger', '이 자막 삭제'))) : null;
    const viewers = field(model.viewers ?? '', '시청자 수', (v) => { model.viewers = v; }, 'lvv-viewers', 14);
    viewers.inputMode = 'numeric';
    return [
      el('div', { class: `lvv-stream lv-${MOOD_OF[/** @type {keyof typeof MOOD_OF} */ (model.mood ?? '')] ?? 'fun'}` },
        el('div', { class: 'lvv-top' }, el('span', { class: 'lvv-live', text: 'LIVE' }), el('span', { class: 'lvv-eye', text: '시청' }), viewers),
        sub),
      chips, tools,
    ];
  }
  function chipText(r, n) {
    const kind = r.kind === 'screen' ? '장면' : r.silent ? '정적' : '말';
    return `${n + 1}. ${kind}${r.delay !== null ? ` ${secText(r.delay)}초` : ''}`;
  }
  function refreshChip() {
    const r = model.rows[pickedStep];
    const chip = root.querySelector(`.lvv-chip[data-row="${pickedStep}"]`);
    if (chip && r) chip.textContent = chipText(r, model.rows.slice(0, pickedStep).filter(isStep).length);
  }
  function addStep(kind) {
    model.rows.push(kind === 'screen' ? { kind: 'screen', text: '', delay: 2 } : { kind: 'streamer', text: '', silent: false, ms: 2, delay: null });
    pickedStep = model.rows.length - 1;
    pickedRow = -1;
    draw();
    root.querySelector('.lvv-sub')?.focus();
  }

  function infoPart() {
    const initial = (model.head.channel.trim()[0] ?? '방').toUpperCase();
    return [
      el('div', { class: 'lvv-info' },
        el('span', { class: 'lvv-avatar', 'aria-hidden': 'true', text: initial }),
        el('div', { class: 'lvv-info-text' },
          field(model.head.title, '방송 제목', (v) => { model.head.title = v; }, 'lvv-title', 100),
          el('div', { class: 'lvv-info-line' },
            field(model.head.channel, '채널 이름', (v) => { model.head.channel = v; }, 'lvv-channel', 40),
            field(model.game ?? '', '게임·카테고리', (v) => { model.game = v; }, 'lvv-game', 40)))),
      el('div', { class: 'lvv-options' },
        el('div', { class: 'lvv-seg', role: 'group', 'aria-label': '분위기 (군중 채팅 말투·화면 색)' },
          ...MOODS.map(([id, word]) => {
            const on = MOOD_OF[/** @type {keyof typeof MOOD_OF} */ (model.mood ?? '')] === id || (!model.mood && id === 'fun');
            return el('button', { type: 'button', class: `lvv-btn${on ? ' is-on' : ''}`, 'aria-pressed': String(on), text: word, onclick: () => { model.mood = id === 'fun' && !model.mood ? null : word; draw(); } });
          })),
        toggle('군중 채팅', model.crowd !== false, (on) => { model.crowd = on ? null : false; }),
        toggle('독자 채팅 입력', model.input === true, (on) => { model.input = on ? true : null; })),
    ];
  }
  function toggle(label, on, set) {
    return el('button', { type: 'button', class: `lvv-btn lvv-toggle${on ? ' is-on' : ''}`, 'aria-pressed': String(on), text: `${label} ${on ? '켜짐' : '꺼짐'}`, onclick: () => { set(!on); draw(); } });
  }

  function chatPart() {
    let stepNo = 0;
    const list = el('ol', { class: 'lvv-chat', 'aria-label': '채팅 (위에서부터 차례로 올라와요)' });
    model.rows.forEach((r, i) => {
      if (isStep(r)) {
        stepNo++;
        list.append(el('li', { class: 'lvv-mark' }, btn(`자막 ${stepNo} 여기서 나옴`, () => { pickedStep = i; pickedRow = -1; draw(); }, `lvv-mark-btn${i === pickedStep ? ' is-on' : ''}`)));
        return;
      }
      const on = i === pickedRow;
      const pick = () => { if (pickedRow !== i) { pickedRow = i; draw(); root.querySelector(`[data-chat="${i}"] .lvv-msg`)?.focus(); } };
      const line = r.kind === 'raw'
        ? el('div', { class: 'lvv-line' }, el('span', { class: 'lvv-raw-tag', text: '원문' }), field(r.text, '원문 줄 (후원·투표 등)', (v) => { r.text = v.replace(/[\r\n]+/g, ' '); }, 'lvv-msg', 400, true))
        : el('div', { class: 'lvv-line' },
          field(r.from, '닉네임', (v) => { r.from = v; }, `lvv-nick lv-n${nickTone(r.from)}`, 20),
          field(r.text, '채팅 내용', (v) => { r.text = v.replace(/[\r\n]+/g, ' '); }, 'lvv-msg', 200, true),
          r.delay !== null ? el('span', { class: 'lvv-pill', text: r.delay === 0 ? '처음부터' : `${secText(r.delay)}초` }) : null);
      line.addEventListener('focusin', pick);
      const bar = on ? el('div', { class: 'lvv-mini', role: 'group', 'aria-label': '이 채팅 기믹' },
        r.kind === 'chat' ? stepper('등장', r.delay, (v) => { r.delay = v; }) : null,
        btn('위', () => { pickedRow = move(i, -1); draw(); }, '', '한 줄 위로'),
        btn('아래', () => { pickedRow = move(i, 1); draw(); }, '', '한 줄 아래로'),
        btn('복제', () => { model.rows.splice(i + 1, 0, { ...r }); pickedRow = i + 1; draw(); }),
        btn('삭제', () => { model.rows.splice(i, 1); pickedRow = -1; if (pickedStep > i) pickedStep--; draw(); }, 'lvv-danger', '이 채팅 삭제')) : null;
      list.append(el('li', { class: `lvv-item${on ? ' is-on' : ''}`, 'data-chat': i }, line, bar));
    });
    return [
      el('div', { class: 'lvv-chat-head' }, el('strong', { text: '채팅' }), el('span', { text: '줄을 누르면 시간·순서를 바꿔요' })),
      list,
      btn('+ 새 채팅 추가', () => {
        model.rows.push({ kind: 'chat', from: '', text: '', at: false, delay: null });
        pickedRow = model.rows.length - 1;
        draw();
        root.querySelector(`[data-chat="${pickedRow}"] .lvv-nick`)?.focus();
      }, 'lvv-add'),
    ];
  }

  function draw() {
    const top = el('div', { class: 'lvv-head' },
      el('span', { class: 'lvv-hint', text: '글자를 눌러 바로 고쳐요' }),
      btn(codeOpen ? '화면으로 보기' : '{ } 코드로 보기', () => {
        if (codeOpen) {
          const next = readLiveSource(code.value);
          if (!next) { codeNote.hidden = false; codeNote.textContent = '첫 줄은 [방송: 채널 | 제목] 모양이어야 화면으로 볼 수 있어요.'; return; }
          model = next;
          pickedStep = model.rows.findIndex(isStep);
          pickedRow = -1;
          codeOpen = false;
        } else {
          code.value = writeLiveSource(model);
          codeOpen = true;
        }
        codeNote.hidden = true;
        draw();
      }, 'lvv-code-btn', codeOpen ? '보며 고치기로 돌아가기' : '이 블록을 원문 글로 보기'));
    root.replaceChildren(...[top, ...(codeOpen ? [code, codeNote] : [...streamPart(), ...infoPart(), ...chatPart()])].filter(Boolean));
  }
  draw();
  return { node: root, value: () => (codeOpen ? code.value : writeLiveSource(model)) };
}
