/**
 * [효과글자: …] 보며 고치기. 위 칸에서 진짜 효과가 터지고, 아래 단추를 누르면 바로 바뀌어요.
 * 아무것도 안 바꾸면 원고를 그대로 둬요.
 */
import { el } from '../../reader/dom.js';
import { clearSfxWord, drawSfxWord } from '../../reader/sfx-word.js?v=sw1';
import { SFX_WORD_MAX, SFX_WORD_OPTIONS, readSfxTag, sfxWordText, writeSfxTag } from '../../engine/sfx-word.js?v=sw1';
import { FX_COLORS, FX_COLOR_PICKS } from '../../engine/effect-options.js?v=fxs3';
import { photoUrl } from '../../engine/stage.js?v=stg20';

const LABELS = { font: '글씨', size: '크기', spot: '자리', tilt: '기울기', shake: '화면 흔들림', bend: '문장 튕김' };
const SAMPLE = '나는 문손잡이를 잡은 채 숨을 참았다.';

/** @param {string} raw @param {{ staged?: boolean, place?: string }} [view] staged: 한 화면 작품인지 */
export function sfxWordVisualFields(raw, { staged = false, place = '' } = {}) {
  const tag = readSfxTag(raw);
  if (!tag) return null;
  let text = tag.text;
  let word = { ...tag.word };
  let after = tag.after;
  let dirty = false;
  let mode = staged;

  const host = el('div', { class: 'swv-host' });
  const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  const play = () => {
    for (const timer of timers.splice(0)) clearTimeout(timer);
    clearSfxWord(host, true);
    host.getAnimations?.().forEach((motion) => motion.cancel());
    if (!host.isConnected) return;
    host.classList.toggle('swv-staged', mode);
    const log = el('div', { class: 'log', 'data-kind': 'text' }, el('p', { class: 'b-narration', text: SAMPLE }));
    host.replaceChildren(...(mode ? [el('img', { class: 'stage-bg', src: photoUrl(place) || photoUrl('photo-hall'), alt: '' })] : []), log);
    const say = (line) => { const p = el('p', { class: 'b-narration', text: line }); if (mode) log.replaceChildren(p); else log.append(p); };
    const line = after.split('\n')[0].trim();
    later(() => drawSfxWord({ text, word: { ...word, ...(line ? {} : { solo: true }) } }, { stage: host, splitCuts: mode, text: (value) => value, append: (node) => log.append(node),
      wait: () => Promise.resolve(), vibrate: () => {} }), 350);
    if (line) later(() => say(line), 950);
    later(() => { clearSfxWord(host); say(line ? '그다음 문장에서 글자가 사라져요.' : '다음 문장에서 글자가 사라져요.'); }, 2600);
  };
  let timer = 0;
  const change = () => { dirty = true; clearTimeout(timer); timer = setTimeout(play, 160); };

  const pills = (label, entries, current, pick) => {
    const row = el('div', { class: 'qv-pills', role: 'radiogroup', 'aria-label': label });
    const mark = () => { for (const pill of row.children) { const on = pill.dataset.id === current(); pill.classList.toggle('on', on); pill.setAttribute('aria-checked', String(on)); } };
    row.append(...entries.map(([id, name]) => el('button', { type: 'button', class: 'qv-pill', role: 'radio', 'data-id': id, text: name, onclick: () => { pick(id); mark(); } })));
    mark();
    return row;
  };
  const choice = (key) => {
    const entries = Object.entries(SFX_WORD_OPTIONS[key]).map(([id, name]) => [id, name.replace(/^(?:흔들림|튕김) /, '')]);
    return el('div', { class: 'swv-row' }, el('span', { class: 'cp-label', text: LABELS[key] }),
      pills(LABELS[key], entries, () => word[key] ?? entries[0][0], (id) => { if (id === entries[0][0]) delete word[key]; else word[key] = id; change(); }),
      key === 'bend' ? el('p', { class: 'cp-hint', text: '스크롤로 읽을 때만 나와요. 앞 문장의 글자들이 밀려났다가 돌아와요.' }) : null);
  };

  const chips = el('div', { class: 'w-look-colors', role: 'group', 'aria-label': '글자색' });
  const custom = el('input', { type: 'color', class: 'w-look-custom', value: word.color ?? FX_COLORS['핏빛'], 'aria-label': '글자색 직접 고르기' });
  const markColor = () => {
    for (const chip of chips.querySelectorAll('button')) chip.setAttribute('aria-pressed', String((chip.dataset.hex || undefined) === word.color));
    custom.classList.toggle('on', Boolean(word.color) && !FX_COLOR_PICKS.some((name) => FX_COLORS[name] === word.color));
  };
  const paint = (hex) => { if (hex) word.color = hex; else delete word.color; markColor(); change(); };
  chips.append(el('button', { type: 'button', class: 'w-look-chip w-look-default', 'data-hex': '', text: '자동', onclick: () => paint('') }),
    ...FX_COLOR_PICKS.map((name) => el('button', { type: 'button', class: 'w-look-chip', 'data-hex': FX_COLORS[name], title: name, 'aria-label': name, vars: { '--chip': FX_COLORS[name] }, onclick: () => paint(FX_COLORS[name]) })), custom);
  custom.addEventListener('input', () => paint(custom.value.toLowerCase()));
  markColor();

  const words = el('input', { type: 'text', class: 'qv-input', maxlength: String(SFX_WORD_MAX), value: text, 'aria-label': '효과글자', placeholder: '쾅!!' });
  words.addEventListener('input', () => { text = sfxWordText(words.value); change(); });
  const rest = el('textarea', { class: 'qv-input', rows: '2', spellcheck: 'false', 'aria-label': '같이 나올 문장', placeholder: '비워 두면 글자만 나오고, 누르면 다음 문장으로 넘어가요' });
  rest.value = after;
  rest.addEventListener('input', () => { after = rest.value; change(); });

  requestAnimationFrame(() => {
    play();
    const watch = new MutationObserver(() => { if (!host.isConnected) { watch.disconnect(); clearTimeout(timer); for (const t of timers.splice(0)) clearTimeout(t); } });
    watch.observe(document.body, { childList: true });
  });

  return {
    node: el('div', { class: 'qv fxv' },
      el('div', { class: 'fxv-top' }, host, el('div', { class: 'cp-top' },
        pills('미리보기 화면', [['stage', '한 화면'], ['scroll', '스크롤']], () => (mode ? 'stage' : 'scroll'), (id) => { mode = id === 'stage'; play(); }),
        el('button', { class: 'qv-small', type: 'button', text: '▶ 다시 보기', onclick: play }))),
      still ? el('p', { class: 'qv-hint', text: '이 기기는 「동작 줄이기」가 켜져 있어서 움직임이 보이지 않아요. 값은 그대로 바꿀 수 있어요.' }) : null,
      el('div', { class: 'cp' },
        el('section', { class: 'cp-group' }, el('label', { class: 'swv-row' }, el('span', { class: 'cp-label', text: '글자' }), words), el('label', { class: 'swv-row' }, el('span', { class: 'cp-label', text: '같이 나올 문장' }), rest)),
        el('section', { class: 'cp-group' }, choice('font'), choice('size'), choice('spot'), choice('tilt'), el('div', { class: 'swv-row' }, el('span', { class: 'cp-label', text: '색' }), chips)),
        el('section', { class: 'cp-group' }, choice('shake'), choice('bend')))),
    value: () => (dirty && text ? writeSfxTag(tag, text, word, after) : raw),
  };
}
