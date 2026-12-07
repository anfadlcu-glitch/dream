import { el } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';
import { CINEMATIC_EFFECTS, readCinematicEffect } from '../../engine/screen-effects.js';
import { CUT_PRESETS } from '../../engine/cut-presets.js';
import { hasPuzzleCopy, openPuzzleCopy } from './puzzle-copy.js?v=journalpicker1';
import { TOOL_GROUPS } from './groups.js?v=journalpicker1';
import { NOTICE_TEMPLATES } from './notice-templates.js';
import { soundOptions, previewSound } from './sound-picker.js?v=journaldrops1';
import { BLACKOUT_MAX_SECONDS, BLACKOUT_DEFAULT_HOLD_MS, blackoutTag, parseBlackoutHold } from '../../engine/blackout.js';

export const EFFECT_CATEGORIES = [
  ['home', '추천'], ['sound', '소리'], ['screen', '화면·글자'],
  ['notice', '공지'], ['talk', '대화'], ['paper', '종이·단서'],
  ['device', '사진·장치'], ['flow', '분기·엔딩'],
  ['fx', '공포·연출'], ['court', '경기·로맨스'],
];

// Keep recent-use IDs and customized insertion forms stable when a tool moves.
const formerGroup = { managerNote: 'paper', wipeFog: 'paper', courtLook: 'flow', matchclock: 'flow' };
const commonFx = new Set(['type', 'blood', 'blackout', 'shake', 'spoiler']);
const legacyNotice = Object.fromEntries(TOOL_GROUPS.find(({ id }) => id === 'fx').items
  .filter(({ id }) => id === 'system' || id === 'warning').map((item) => [item.id, item]));
const noticeIds = { 'fx:system': 'notice:기본', 'fx:warning': 'notice:경고' };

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
  { id: 'notice:카톡', category: 'notice', label: '카톡 알림', fresh: true,
    desc: '대화방은 열지 않고, 보낸 사람과 메시지를 알림 미리보기로 보여 줘요.',
    forms: [{ label: '넣기', lines: ['[알림: 카톡] 최종수 | 니 사물함에 넣어놨다. | 17:05'] }] },
  ...NOTICE_TEMPLATES.map(({ mode, label, desc, line }) => {
    const legacy = mode === '기본' ? legacyNotice.system : mode === '경고' ? legacyNotice.warning : null;
    return { id: `notice:${mode}`, category: 'notice', label, desc, tool: legacy?.tool,
      forms: [{ label: '넣기', lines: [line] }],
      alternatives: legacy ? [legacy.forms[1]] : [],
    };
  }),
  { id: 'image', category: 'device', label: '사진과 사진 퍼즐', desc: '사진을 올려 일반 사진, 흐린 사진, 찢어진 사진 등을 넣어요.', action: 'photo' },
  ...TOOL_GROUPS.flatMap(({ id, items }) => items
    .filter((item) => !['system', 'warning', 'sceneCut'].includes(item.id))
    .map((item) => ({ ...item, id: `${id === 'court' ? formerGroup[item.id] ?? 'device' : id}:${item.id}`,
      category: id, shortcut: item.id === 'sound' }))),
];

const SYNONYMS = {
  'notice:기본': '시스템창 시스템 알림 선택 버튼 단추',
  'notice:경고': '경고창 붉은 경고 제목',
  'paper:wipeFog': '창문 안쪽 단서 김 닦기 유리',
  'fx:type': '독백 생각 내레이션 타이핑',
  'talk:face': '대면 육성 채팅 없이 왼쪽 오른쪽',
  'notice:시계': '시간 휴대폰 잠금화면',
  'paper:managerNote': '수첩 일지 연습 기록 배구',
  'paper:album': '사진첩 앨범 사진 폴라로이드 추억 졸업 단체 사진 넘기기 표지',
  'paper:journal': '일기 일지 노트 연습 노트 손글씨 연필 필기 다음 날 넘기기 배구 드림 눈물 번짐 지운 줄 낙서',
  'fx:teary': '눈물 울음 우는 시야 흐림 뿌옇게 깜빡 감동 슬픔',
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
    if (item.shortcut) return false;
    const categoryLabel = EFFECT_CATEGORIES.find(([id]) => id === item.category)?.[1];
    const fields = [item.label, categoryLabel, item.desc, SYNONYMS[item.id], ...(item.forms ?? []).flatMap(({ label, lines }) => [label, ...lines])].map(fold);
    return words.every((word) => fields.some((field) => field.includes(word)));
  });
  if (category === 'fx') {
    const byId = new Map(EFFECTS.map((item) => [item.id, item]));
    return ['notice:기본', 'notice:경고', ...TOOL_GROUPS.find(({ id }) => id === 'fx').items.map(({ id }) => `fx:${id}`)]
      .map((id) => byId.get(id)).filter(Boolean);
  }
  if (category !== 'home') return EFFECTS.filter((item) => item.category === category
    || (category === 'screen' && item.category === 'fx' && commonFx.has(item.id.slice(3)))
    || (category === 'paper' && item.id === 'paper:wipeFog'));
  return [...new Set([...recent.map((id) => noticeIds[id] ?? id), ...RECOMMENDED])]
    .map((id) => EFFECTS.find((item) => item.id === id)).filter(Boolean).slice(0, 8);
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
  const repeats = el('select', { 'aria-label': '효과음 재생 횟수' },
    ...[1, 2, 3].map((n) => el('option', { value: String(n), text: `${n}회 재생` })));
  const repeatRow = el('label', { hidden: true }, '효과음 반복 ', repeats);
  const select = (item, mode, lines, argument) => {
    preview?.stop();
    close();
    onUse(item, mode, lines, mode === 'sound' ? Number(repeats.value) : argument);
  };
  const action = (label, onclick, primary = false, aria = label) => el('button', {
    class: `line-btn w-library-action${primary ? ' primary' : ''}`, type: 'button', text: label, 'aria-label': aria, onclick,
  });
  const draw = () => {
    const matches = effectResults(category, search.value, recent);
    const searching = Boolean(fold(search.value));
    repeatRow.hidden = !matches.some((item) => item.audio);
    for (const button of filters.children) button.setAttribute('aria-pressed', String(!searching && button.dataset.category === category));
    counter.textContent = searching ? `전체 검색 · ${matches.length}개` : category === 'home'
      ? '최근 사용한 효과와 자주 쓰는 효과부터 보여 줘요.' : `${matches.length}개 연출`;
    const renderItem = (item) => {
      const acts = [];
      const isBlackout = item.id === 'fx:blackout';
      if (isBlackout) {
        const seconds = el('input', { type: 'number', inputmode: 'decimal', min: 0, max: BLACKOUT_MAX_SECONDS, step: 'any',
          placeholder: '기본 0.42초', 'aria-label': '암전 유지 시간 (초)' });
        acts.push(el('label', {}, '암전 유지 시간 (초) ', seconds));
        acts.push(action(hasLine || picked ? '현재 줄에 적용' : '암전 넣기', () => {
          const hold = seconds.value === '' ? BLACKOUT_DEFAULT_HOLD_MS : parseBlackoutHold(seconds.value);
          if (hold === null) { seconds.reportValidity(); return; }
          if (hasLine || picked) select(item, 'blackout', undefined, hold);
          else select(item, 'form', [blackoutTag(hold)]);
        }, true));
      }
      if (item.shortcut) acts.push(action('효과음 목록 열기', () => {
        search.value = '';
        category = 'sound';
        results.scrollTop = 0;
        draw();
        filters.querySelector('[data-category="sound"]')?.focus();
      }, true));
      if (item.audio) {
        acts.push(action('미리 듣기', (e) => { preview = previewSound(item.audio, e, Number(repeats.value)); }, false, `${item.label} 미리 듣기`));
        acts.push(action('넣기', () => select(item, 'sound'), true, `${item.label} 넣기`));
      }
      if (item.id === 'fx:type' && (hasLine || picked)) {
        acts.push(action('무음 타자 적용', () => select(item, 'type', undefined, 'type'), true));
        acts.push(action('소리 타자 적용', () => select(item, 'type', undefined, 'typeSound'), true));
      }
      if (item.tool && picked && !isBlackout && item.id !== 'fx:type') acts.push(action('고른 글에 적용', () => select(item, 'tool'), true, `${item.label} 고른 글에 적용`));
      if (item.cinematic && hasLine) acts.push(action('이 문장에 붙이기', () => select(item, 'cinematic'), true, `${item.label} 이 문장에 붙이기`));
      if (item.cut && hasLine) acts.push(action('이 문장 앞에 넣기', () => select(item, 'cut'), true, `${item.label} 이 문장 앞에 넣기`));
      if (item.action === 'photo' || item.action === 'room') acts.push(action(item.action === 'photo' ? '사진 고르기' : '대화방 꾸미기', () => select(item, item.action), true));
      if (hasPuzzleCopy(item.id)) acts.push(action('문구 직접 쓰기', () => {
        preview?.stop();
        close();
        openPuzzleCopy(item, (lines) => onUse(item, 'form', lines));
      }, true, `${item.label} 문구 직접 쓰기`));
      const forms = item.forms ?? [];
      if (forms.length && !isBlackout && !item.shortcut && !(item.id === 'fx:type' && (hasLine || picked))) {
        const formButton = ({ label, lines }) => action(forms.length === 1 ? item.category === 'notice' ? '넣기' : '예시 넣기' : label,
          () => select(item, 'form', lines), !acts.length && forms.length === 1,
          forms.length === 1 ? `${item.label} ${item.category === 'notice' ? '넣기' : '예시 넣기'}` : label);
        if (forms.length === 1) acts.push(formButton(forms[0]));
        else acts.push(el('details', { class: 'w-library-forms' }, el('summary', { text: `방식 고르기 (${forms.length})` }),
          el('div', { class: 'w-library-actions' }, forms.map(formButton))));
      }
      if (item.alternatives?.length) acts.push(el('details', { class: 'w-library-forms' },
        el('summary', { text: '다른 양식' }), el('div', { class: 'w-library-actions' },
          item.alternatives.map(({ label, lines }) => action(label.split(': ').at(-1), () => select(item, 'form', lines))))));
      return el('li', { class: 'w-library-item', 'data-effect': item.id },
        el('div', { class: 'w-library-description' }, el('strong', { text: item.label }),
          item.fresh ? el('span', { class: 'w-library-new', text: '새 연출' }) : null,
          el('p', { text: item.desc })),
        el('div', { class: 'w-library-actions' }, acts));
    };
    const foldMore = !searching && !['home', 'sound', 'notice'].includes(category);
    const main = foldMore ? matches.filter(({ more }) => !more) : matches;
    const extra = foldMore ? matches.filter(({ more }) => more) : [];
    results.replaceChildren(...main.map(renderItem));
    if (extra.length) results.append(el('li', {}, el('details', { class: 'w-library-more' },
      el('summary', { text: `그 밖에 (${extra.length})` }),
      el('ul', { class: 'w-library-more-list' }, extra.map(renderItem)))));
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
    search, filters, counter, repeatRow, results,
  ]);
  const panel = results.closest('.sheet');
  panel?.classList.add('w-library-sheet');
  panel?.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const controls = [...panel.querySelectorAll('button:not([disabled]), input, select, summary')].filter((node) => node.getClientRects().length);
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
