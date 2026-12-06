import { el } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';
import { CINEMATIC_EFFECTS, readCinematicEffect } from '../../engine/screen-effects.js';
import { CUT_PRESETS } from '../../engine/cut-presets.js';
import { hasPuzzleCopy, openPuzzleCopy } from './puzzle-copy.js?v=court1';
import { TOOL_GROUPS } from './groups.js?v=toolbar1';
import { NOTICE_TEMPLATES } from './notice-templates.js';
import { soundOptions, previewSound } from './sound-picker.js?v=court1';

export const EFFECT_CATEGORIES = [
  ['home', '추천'], ['sound', '소리'], ['screen', '화면·글자'],
  ['notice', '공지'], ['talk', '대화'], ['paper', '종이·단서'],
  ['device', '사진·장치'], ['flow', '분기·엔딩'],
  ['court', TOOL_GROUPS.find(({ id }) => id === 'court').label], ['fx', TOOL_GROUPS.find(({ id }) => id === 'fx').label],
];

// Keep stored recent-use IDs and the existing custom-copy forms stable when moving a tool.
function itemKey(group, id) {
  if (group !== 'court') return `${group}:${id}`;
  const previous = ['managerNote', 'wipeFog'].includes(id) ? 'paper' : id === 'courtLook' ? 'flow' : 'device';
  return `${previous}:${id}`;
}

export const EFFECTS = [
  ...soundOptions(true).map(({ id, ...sound }) => ({ ...sound, id: `sound:${id}`, audio: id, category: 'sound' })),
  ...CINEMATIC_EFFECTS.map(({ id, label, desc, example }) => ({
    id: `screen:${id}`, label, desc, fresh: true, category: 'screen', cinematic: label,
    forms: [{ label: '예시 넣기', lines: [`[화면: ${label}] ${example}`] }],
  })),
  ...CUT_PRESETS.map(({ id, label, desc, example, fresh }) => ({
    id: `cut:${id}`, label, desc, fresh, category: 'screen', cut: id === 'date' ? null : label,
    forms: [{ label: '예시 넣기', lines: [`[전환: ${label}] ${example}`] }],
  })),
  ...NOTICE_TEMPLATES.map(({ mode, label, desc, line }) =>
    ({ id: `notice:${mode}`, category: 'notice', label, desc, forms: [{ label: '넣기', lines: [line] }] })),
  { id: 'image', category: 'device', label: '사진과 사진 퍼즐', desc: '사진을 올려 일반 사진, 흐린 사진, 찢어진 사진 등을 넣어요.', action: 'photo' },
  ...TOOL_GROUPS.flatMap(({ id, items }) => items.map((item) =>
    ({ ...item, id: itemKey(id, item.id), category: id }))),
];

const SYNONYMS = {
  'fx:type': '독백 생각 내레이션 타이핑',
  'talk:face': '대면 육성 채팅 없이 왼쪽 오른쪽',
  'notice:시계': '시간 휴대폰 잠금화면',
  'paper:managerNote': '수첩 일지 연습 기록 배구',
  'device:youtubeMusic': '유튜브 노래 음악 이어폰 같이 듣기 한 소절 배구 로맨스',
  'device:courtCall': '삑 심판 휘슬 배구 경기 종료',
  'device:courtTaping': '손 손가락 손목 배구 스포츠 테이프',
  'device:scoreboard': '득점 경기 스코어 배구',
  'device:receive': '배구 리시브 타이밍 완벽 좋음 놓침',
  'device:highfive': '손바닥 터치 하이파이브 팀 대사 스포츠',
  'device:cheer': '응원 관중석 연타 게이지',
  'device:eyecontact': '시선 바라보기 눈 마주침 로맨스',
  'device:windowdraw': '창문그림 반쪽 하트 김 서린 창문 그리기',
  'device:bench': '수건 물병 얼음팩 벤치 작전타임 보급 배구',
  'device:catchball': '배구공 스포츠 캐치 반응 공잡기',
  'device:mvpnote': '최우수 선수 경기 기록 MVP 후보 수첩',
  'talk:teamChat': '단체 채팅 단톡 개인톡 배구',
  'flow:courtLook': '관중석 경기 선택 배구',
  image: '이미지 업로드 회전 지그소 흐림 블러',
  'cut:eyelids': '장면 전환 잠 눈 뜨기 기절',
  'cut:dissolve': '장면 전환 회상 꿈 페이드 디졸브',
};
const RECOMMENDED = ['fx:type', 'talk:face', 'cut:eyelids', 'screen:door-gap', 'sound:knock', 'paper:crumple', 'flow:choice'];
const fold = (value) => String(value ?? '').normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/[^\p{L}\p{N}]/gu, '');
export function effectResults(category, query, recent = []) {
  const words = String(query ?? '').trim().split(/\s+/).map(fold).filter(Boolean);
  if (words.length) return EFFECTS.filter((item) => {
    const categoryLabel = EFFECT_CATEGORIES.find(([id]) => id === item.category)?.[1];
    const fields = [item.label, categoryLabel, item.desc, SYNONYMS[item.id], ...(item.forms ?? []).flatMap(({ label, lines }) => [label, ...lines])].map(fold);
    return words.every((word) => fields.some((field) => field.includes(word)));
  });
  if (category !== 'home') return EFFECTS.filter((item) => item.category === category
    || (category === 'notice' && ['fx:system', 'fx:warning'].includes(item.id))
    || (category === 'screen' && item.category === 'fx' && !['fx:system', 'fx:warning', 'fx:sound', 'fx:sceneCut'].includes(item.id))
    || (category === 'paper' && item.id === 'paper:wipeFog'));
  return [...new Set([...recent, ...RECOMMENDED])].slice(0, 8).map((id) => EFFECTS.find((item) => item.id === id)).filter(Boolean);
}

/** Put a cut before the current line, rather than inserting example copy into someone's sentence. */
export function wrapCutLine(text, start, end, label) {
  const from = start === 0 ? 0 : text.lastIndexOf('\n', start - 1) + 1;
  const line = text.slice(from).split('\n', 1)[0];
  const indent = /^[\t ]*/.exec(line)[0];
  const content = line.slice(indent.length);
  if (!content || /^(?:#|\?|\/\/|\[전환\s*[:：])/.test(content)) return { text, start, end };
  const tag = `${indent}[전환: ${label}]\n`;
  return { text: text.slice(0, from) + tag + text.slice(from), start: start + tag.length, end: end + tag.length };
}

export function wrapScreenLine(text, start, end, label) {
  const effect = readCinematicEffect(label);
  const from = start === 0 ? 0 : text.lastIndexOf('\n', start - 1) + 1;
  const line = text.slice(from).split('\n', 1)[0];
  const indent = /^[\t ]*/.exec(line)[0];
  const content = line.slice(indent.length);
  if (!effect || !content || /^(?:#|\?|\/\/|@|->)/.test(content)) return { text, start, end };
  const old = /^\[화면\s*[:：][^\]]*\]\s*/.exec(content)?.[0] ?? '';
  const prefix = `[화면: ${effect.label}] `;
  const at = from + indent.length;
  const next = (index) => index < at ? index : Math.max(at + prefix.length, index + prefix.length - old.length);
  return { text: text.slice(0, at) + prefix + text.slice(at + old.length), start: next(start), end: next(end) };
}

export function openEffectLibrary({ category = 'home', picked, hasLine, recent, onUse }) {
  const search = el('input', { type: 'search', class: 'w-library-search', 'aria-label': '연출 검색', placeholder: '예: 독백, 물방울, 자물쇠', autocomplete: 'off' });
  const filters = el('div', { class: 'w-library-filters', role: 'group', 'aria-label': '연출 분류' });
  const counter = el('p', { class: 'w-library-count', role: 'status' });
  const results = el('ul', { class: 'w-library-results', 'aria-label': '연출 목록' });
  let preview;
  const select = (item, mode, lines) => {
    preview?.stop();
    close();
    onUse(item, mode, lines);
  };
  const action = (label, onclick, primary = false, aria = label) => el('button', {
    class: `line-btn w-library-action${primary ? ' primary' : ''}`, type: 'button', text: label, 'aria-label': aria, onclick,
  });
  const draw = () => {
    const matches = effectResults(category, search.value, recent);
    const searching = Boolean(fold(search.value));
    for (const button of filters.children) button.setAttribute('aria-pressed', String(!searching && button.dataset.category === category));
    counter.textContent = searching ? `전체 검색 · ${matches.length}개` : category === 'home'
      ? '최근 사용한 효과와 자주 쓰는 효과부터 보여 줘요.' : `${matches.length}개 연출`;
    const collapse = !searching && ['court', 'fx', 'screen'].includes(category);
    const renderItem = (item) => {
      const acts = [];
      if (item.audio) {
        acts.push(action('미리 듣기', (e) => { preview = previewSound(item.audio, e); }, false, `${item.label} 미리 듣기`));
        acts.push(action('넣기', () => select(item, 'sound'), true, `${item.label} 넣기`));
      }
      if (item.action === 'sound') acts.push(action('효과음 고르기', () => {
        search.value = '';
        category = 'sound';
        results.scrollTop = 0;
        draw();
        filters.querySelector('[data-category="sound"]')?.focus();
      }, true));
      if (item.tool && picked) acts.push(action('고른 글에 적용', () => select(item, 'tool'), true, `${item.label} 고른 글에 적용`));
      if (item.cinematic && hasLine) acts.push(action('이 문장에 붙이기', () => select(item, 'cinematic'), true, `${item.label} 이 문장에 붙이기`));
      if (item.cut && hasLine) acts.push(action('이 문장 앞에 넣기', () => select(item, 'cut'), true, `${item.label} 이 문장 앞에 넣기`));
      if (item.action === 'photo' || item.action === 'room') acts.push(action(item.action === 'photo' ? '사진 고르기' : '대화방 꾸미기', () => select(item, item.action), true));
      if (hasPuzzleCopy(item.id)) acts.push(action('문구 직접 쓰기', () => {
        preview?.stop();
        close();
        openPuzzleCopy(item, (lines) => onUse(item, 'form', lines));
      }, true, `${item.label} 문구 직접 쓰기`));
      const forms = item.forms ?? [];
      if (forms.length) {
        const formButton = ({ label, lines }) => action(forms.length === 1 ? category === 'notice' || item.category === 'notice' ? '넣기' : '예시 넣기' : label,
          () => select(item, 'form', lines), !acts.length && forms.length === 1,
          forms.length === 1 ? `${item.label} ${category === 'notice' || item.category === 'notice' ? '넣기' : '예시 넣기'}` : label);
        if (forms.length === 1) acts.push(formButton(forms[0]));
        else acts.push(el('details', { class: 'w-library-forms' }, el('summary', { text: `양식 ${forms.length}개` }),
          el('div', { class: 'w-library-actions' }, forms.map(formButton))));
      }
      return el('li', { class: 'w-library-item', 'data-effect': item.id },
        el('div', { class: 'w-library-description' }, el('strong', { text: item.label }),
          item.fresh ? el('span', { class: 'w-library-new', text: '새 연출' }) : null,
          el('p', { text: item.desc })),
        el('div', { class: 'w-library-actions' }, acts));
    };
    const main = collapse ? matches.filter((item) => !item.more) : matches;
    const more = collapse ? matches.filter((item) => item.more) : [];
    results.replaceChildren(...main.map(renderItem));
    if (more.length) results.append(el('li', {},
      el('details', { class: 'w-library-more' },
        el('summary', { text: `그 밖에 (${more.length})` }),
        el('ul', { class: 'w-library-more-list' }, more.map(renderItem)))));
    if (!results.childElementCount) results.append(el('li', { class: 'w-library-empty', text: '찾는 연출이 없어요. 짧은 단어로 다시 검색해 보세요.' }));
  };
  for (const [id, label] of EFFECT_CATEGORIES) filters.append(el('button', {
    type: 'button', text: label, 'data-category': id, onclick: () => {
      search.value = '';
      category = id;
      results.scrollTop = 0;
      draw();
    },
  }));
  search.addEventListener('input', () => { results.scrollTop = 0; draw(); });
  const close = openSheet('연출 보관함', () => [
    el('p', { class: 'w-library-hint', text: picked ? '고른 글에 바로 효과를 붙일 수 있어요.' : '필요한 효과 하나를 골라 지금 쓰는 원고에 넣어요.' }),
    search, filters, counter, results,
  ]);
  const panel = results.closest('.sheet');
  panel?.classList.add('w-library-sheet');
  panel?.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const controls = [...panel.querySelectorAll('button:not([disabled]), input, summary')].filter((node) => node.getClientRects().length);
    const first = controls[0], last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  });
  draw();
  // The shared sheet also closes via Escape/backdrop. Don't leave audio running off-screen.
  const watcher = new MutationObserver(() => {
    if (results.isConnected) return;
    watcher.disconnect();
    preview?.stop();
  });
  watcher.observe(document.body, { childList: true });
}
