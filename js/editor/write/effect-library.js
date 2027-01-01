import { defaultStoryVn, storyVnDemo, writeStoryVnSource } from '../../engine/story-vn.js?v=2';
import { openPhoneArrivals, PHONE_ARRIVAL_EXAMPLE } from './phone-arrivals-editor.js?v=gentlecopy1';
import { openTicketComposer, TICKET_EXAMPLE } from './ticket-editor.js?v=fxs3';
import { enablePreviewScroll, previewDragControl } from './preview-scroll.js?v=2';
import { el } from '../../reader/dom.js';
import { openSheet } from '../../reader/screens.js';
import { CINEMATIC_EFFECTS, readCinematicEffect } from '../../engine/screen-effects.js?v=fxs3';
import { SCENE_MODE_EFFECTS } from '../../engine/scene-mode.js';
import { CUT_PRESETS, CUT_TEXT_STYLES } from '../../engine/cut-presets.js?v=da3';
import { hasPuzzleCopy, openPuzzleCopy } from './puzzle-copy.js?v=stg20';
import { TOOL_GROUPS } from './groups.js?v=stg20';
import { NOTICE_TEMPLATES } from './notice-templates.js?v=da2';
import { soundOptions, previewSound } from './sound-picker.js?v=desktopclick1';
import { BLACKOUT_MAX_SECONDS, BLACKOUT_DEFAULT_HOLD_MS, blackoutTag, parseBlackoutHold } from '../../engine/blackout.js?v=fxs3';
import { FX_COLORS, FX_COLOR_PICKS, FX_LIMITS, FX_AMOUNTS, FX_SCALES, fxOptionsTail, readFxMs, readFxGlyph } from '../../engine/effect-options.js?v=fxs3';
import { readSfxTag } from '../../engine/sfx-word.js?v=sw1';
import { SCREEN_FX, readScreenFx } from '../../engine/screen-fx.js?v=fxs3';
import { cardArt } from './card-art.js?v=stg20';
import { withPreviewCopy } from './preview-copy.js?v=stg20';
import { openVisualAfterInsert } from './visual-blocks.js?v=stg20';
import { openOfficialBuilder } from './official-builder.js?v=2';

/** 양식이 여러 개면 접지 않고 단추를 바로 보여 줘요 */
const formGroup = (title, buttons) => el('div', { class: 'w-library-forms', role: 'group', 'aria-label': title },
  el('p', { text: title }), el('div', { class: 'w-library-actions' }, buttons));

export const EFFECT_CATEGORIES = [
  ['home', '추천'], ['sound', '소리'], ['screen', '화면·글자'],
  ['notice', '공지'], ['talk', '대화'], ['paper', '종이·단서'],
  ['device', '사진·장치'], ['flow', '분기·엔딩'],
  ['fx', '공포·연출'], ['court', '경기·로맨스'],
];

// A single visible shelf per effect. Legacy paths can still open their corresponding shelf.
export const LIBRARY_SHELVES = [
  ['home', '추천'], ['messenger', '메신저'], ['notification', '알림'], ['community', '방송·커뮤니티'],
  ['props', '소품'], ['interaction', '상호작용'], ['visual', '화면연출'], ['sound', '소리'], ['branch', '분기점'],
];
const specificShelves = {
  'talk:fictionForum': 'community', 'talk:anon': 'community', 'talk:xTimeline': 'community', 'talk:school': 'community',
  'talk:market': 'community', 'talk:story': 'community', 'talk:delivery': 'community',
  'talk:guild': 'community', 'talk:live': 'community',
  'notice:시계': 'props', 'paper:poster': 'notification', 'fx:link': 'interaction',
  'fx:rainStart': 'sound', 'fx:ambienceCut': 'sound', 'fx:sound': 'sound',
  'device:youtubeMusic': 'sound', 'device:courtCall': 'sound', 'flow:matchclock': 'interaction',
  'screen:cabinet-dark': 'interaction', 'screen:cabinet-bright': 'interaction',
  'paper:impression': 'interaction', 'paper:ink': 'interaction', 'paper:redact': 'interaction',
  'paper:evidence': 'interaction', 'paper:recordCompare': 'interaction',
  'paper:managerNote': 'props', 'device:mvpnote': 'props', 'paper:wipeFog': 'interaction',
  'device:vaultPuzzle': 'interaction', 'device:lock': 'interaction', 'device:dial': 'interaction',
  'device:tune': 'interaction', 'device:walkie': 'interaction', 'device:jigsaw': 'interaction',
  'device:deduce': 'interaction', 'device:flashlight': 'interaction',
  'paper:passport': 'visual', 'flow:courtLook': 'branch', 'device:eyecontact': 'interaction', 'device:inkdraw': 'interaction', 'device:wires': 'interaction',
};
export const shelfFor = (item) => specificShelves[item.id] ?? ({
  talk: 'messenger', notice: 'notification', paper: 'props', device: 'props',
  screen: 'visual', fx: 'visual', flow: 'branch', court: 'interaction', sound: 'sound',
})[item.category];
const drawerCategory = (category) => LIBRARY_SHELVES.some(([id]) => id === category) ? category :
  { conversation: 'messenger', talk: 'messenger', notice: 'notification', paper: 'props', device: 'props',
    screen: 'visual', fx: 'visual', flow: 'branch', court: 'interaction' }[category] ?? 'home';

// Keep recent-use IDs and customized insertion forms stable when a tool moves.
const formerGroup = { managerNote: 'paper', wipeFog: 'paper', courtLook: 'flow', matchclock: 'flow' };
const commonFx = new Set(['type', 'blood', 'blackout', 'shake', 'spoiler']);
const legacyNotice = Object.fromEntries(TOOL_GROUPS.find(({ id }) => id === 'fx').items
  .filter(({ id }) => id === 'system' || id === 'warning').map((item) => [item.id, item]));
const noticeIds = { 'fx:system': 'notice:기본', 'fx:warning': 'notice:경고' };

const PHONE_HANDOFF_EXAMPLE = [...PHONE_ARRIVAL_EXAMPLE, '', '[카톡: 이준]',
  '@나: 그새 한 장이 늘었다고?', '@이준: 작은 건 처음에 못 봤어.', '@이준: 물은 어제 줬어.'];

const SCREEN_FX_SAMPLE = { particle: '창밖으로 계절이 흩날렸다.', layer: '그 순간, 눈앞이 번쩍였다.', stage: '발밑이 크게 흔들렸다.' };

export const EFFECTS = [
  { id: 'screen:story-vn', category: 'screen', label: '스토리형 블럭', fresh: true,
    desc: '배경 위에서 선택지를 눌러 다른 씬으로 넘어가는 미니 비주얼 노벨',
    forms: [{ label: '빈 스토리 블럭', lines: writeStoryVnSource(defaultStoryVn()).split('\n') },
      { label: '예시 씬 3개', lines: writeStoryVnSource(storyVnDemo()).split('\n') }] },
  { id: 'paper:ticket', category: 'paper', label: '티켓', desc: '종이 승차권이나 입장권. 왼쪽과 오른쪽의 색을 따로 골라요.',
    forms: [{ label: '예시 넣기', lines: TICKET_EXAMPLE }] },
  { id: 'screen:cabinet-dark', category: 'screen', label: '캐비닛 · 손전등',
    desc: '어두운 철제 보관함을 비춰 7번과 8번의 단서를 하나씩 찾아요.',
    forms: [{ label: '예시 넣기', lines: ['[캐비닛: 어둠]', '7번: 접힌 메모 한 장이 있다.', '8번: 흰 실이 묶인 열쇠가 있다.'] }] },
  { id: 'screen:cabinet-bright', category: 'screen', label: '캐비닛 · 밝은 보관함',
    desc: '밝은 보관실에서 문을 눌러 열고 7번과 8번의 단서를 찾아요.',
    forms: [{ label: '예시 넣기', lines: ['[캐비닛: 밝음]', '7번: 접힌 메모 한 장이 있다.', '8번: 흰 실이 묶인 열쇠가 있다.'] }] },
  ...soundOptions(true).map(({ id, ...sound }) => ({ ...sound, id: `sound:${id}`, audio: id, category: 'sound' })),
  ...SCENE_MODE_EFFECTS.map(({ id, label, desc }) => ({
    id: `screen:${id}`, label, desc, fresh: true, category: 'screen', sceneMode: id,
    forms: [{ label: '넣기', lines: [`[${label}]`] }],
  })),
  ...CINEMATIC_EFFECTS.map(({ id, label, desc, example }) => ({
    id: `screen:${id}`, label, desc, fresh: true, category: 'screen', cinematic: label,
    forms: [{ label: '예시 넣기', lines: [`[화면: ${label}] ${example}`] }],
  })),
  { id: 'screen:sfxword', category: 'screen', label: '효과글자', fresh: true,
    desc: '쾅!! 같은 글자가 화면에 크게 박혔다가 다음 문장에서 사라져요. 화면도 같이 흔들려요.',
    forms: [{ label: '쾅!! (명조)', lines: ['[효과글자: 쾅!!] 방문이 활짝 열렸다.'] }, { label: '쿵 (먹붓)', lines: ['[효과글자: 쿵 | 먹붓 | 강하게] 등 뒤에서 무언가 떨어졌다.'] },
      { label: '두근 (손글씨)', lines: ['[효과글자: 두근 | 손글씨 | 기울임 | 약하게 | 분홍] 눈이 마주쳤다.'] }, { label: '정적 뒤에 글자만', lines: ['[효과글자: 철컥 | 작게 | 약하게]'] }] },
  // [효과: 이름] 날씨 입자·덮개·흔들림 (진동은 글 없이)
  ...SCREEN_FX.map((fx) => ({
    id: `effect:${fx.id}`, label: fx.words[0], desc: fx.desc, category: 'screen', screenWord: fx.words[0],
    forms: fx.id === 'meteor'
      ? [{ label: '보통', lines: ['[효과: 운석] 하늘에서 무언가가 떨어졌다.'] }, { label: '작게', lines: ['[효과: 운석 | 작게] 작은 조각이 날아들었다.'] },
        { label: '크게', lines: ['[효과: 운석 | 크게] 쾅.'] }, { label: '아주 크게', lines: ['[효과: 운석 | 아주 크게] 세상이 무너지는 소리가 났다.'] }]
      : [{ label: '예시 넣기', lines: [fx.kind === 'buzz' ? `[효과: ${fx.words[0]}]` : `[효과: ${fx.words[0]}] ${SCREEN_FX_SAMPLE[fx.kind]}`] }],
  })),
  ...CUT_PRESETS.map(({ id, label, desc, example, fresh }) => ({
    id: `cut:${id}`, label, desc, fresh, category: 'screen', cut: CUT_TEXT_STYLES.includes(id) ? null : label,
    forms: [{ label: '예시 넣기', lines: [`[전환: ${label}] ${example}`] }],
  })),
  { id: 'notice:카톡', category: 'notice', label: '카톡 알림', fresh: true,
    desc: '대화방은 열지 않고, 보낸 사람과 메시지를 알림 미리보기로 보여 줘요.',
    forms: [{ label: '넣기', lines: ['[알림: 카톡] 최종수 | 니 사물함에 넣어놨다. | 17:05'] }] },
  ...NOTICE_TEMPLATES.map(({ mode, label, desc, line, forms }) => {
    const legacy = mode === '기본' ? legacyNotice.system : mode === '경고' ? legacyNotice.warning : null;
    return { id: `notice:${mode}`, category: 'notice', label, desc, tool: legacy?.tool,
      forms: forms ?? [{ label: '넣기', lines: [line] }],
      alternatives: legacy ? [legacy.forms[1]] : [],
    };
  }),
  { id: 'screen:backdrop', category: 'screen', label: '배경 사진', desc: '여기부터 화면 뒤 배경을 바꿔요. 기본 사진을 고르거나 직접 올릴 수 있어요. (한 화면 작품)', action: 'backdrop' },
  { id: 'image', category: 'device', label: '사진과 사진 퍼즐', desc: '사진을 올려 일반 사진, 흐린 사진, 찢어진 사진 등을 넣어요.', action: 'photo' },
  ...TOOL_GROUPS.flatMap(({ id, items }) => items
    .filter((item) => !['system', 'warning', 'sceneCut'].includes(item.id))
    .map((item) => ({ ...item, id: `${id === 'court' ? formerGroup[item.id] ?? 'device' : id}:${item.id}`,
      category: id, ...(item.id === 'walkie' ? { fresh: true } : {}),
      ...(item.id === 'phone' ? { forms: [...item.forms, { label:'알림에서 카톡 이어가기 예시', lines:PHONE_HANDOFF_EXAMPLE }] } : {}), shortcut: item.id === 'sound' }))),
].map(withPreviewCopy);

const SYNONYMS = {
  'screen:sfxword': '효과음 글자 의성어 의태어 만화 쾅 쿵 콰앙 두근 튀어나옴 팝업 흔들림 지진 먹 붓 캘리그래피',
  'device:phone': '스마트폰 가상 휴대폰 핸드폰 꺼진 폰 잠금화면 팝업 카톡 알림 새 메시지',
  'paper:ticket': '승차권 입장권 공연 영화 검표 영수증 기차',
  'notice:기본': '시스템창 시스템 알림 선택 버튼 단추',
  'notice:경고': '경고창 붉은 경고 제목',
  'notice:재난': '재난문자 경보 위급 안전안내 사이렌 휴대폰 진동',
  'cut:title': '영화 타이틀 챕터 사흘 뒤 레터박스 시간 경과',
  'notice:퀘스트': '퀘스트 미션 홀로그램 영화 HUD 웹툰 만화 수락 거절 보상 제한시간',
  'paper:wipeFog': '창문 안쪽 단서 김 닦기 유리',
  'fx:type': '독백 생각 내레이션 타이핑',
  'fx:blackout': '화면이 까매짐 화면 까매짐 갑자기 어두워짐 검은 화면 색 빨간 암전 시간',
  'talk:face': '대면 육성 채팅 없이 왼쪽 오른쪽',
  'notice:시계': '시간 휴대폰 잠금화면',
  'paper:managerNote': '수첩 일지 연습 기록 배구',
  'paper:album': '사진첩 앨범 사진 폴라로이드 추억 졸업 단체 사진 넘기기 표지',
  'paper:journal': '일기 일지 노트 연습 노트 손글씨 연필 필기 다음 날 넘기기 배구 드림 눈물 번짐 지운 줄 낙서',
  'fx:teary': '눈물 울음 우는 시야 흐림 뿌옇게 깜빡 감동 슬픔',
  'fx:link': '링크 단추 버튼 이동 다른 페이지 추리게임 게임',
  'paper:docFile': '메모장 공문 공문서 문서 파일 txt 컴퓨터 서류 직인 노트북 글꾸미기',
  'device:flipphone': '폴더폰 피처폰 2G 옛날 휴대폰 핸드폰 문자 키패드 방향키 앨범 2000년대 레트로',
  'device:walkie': '무전 채널 교신 수신 주파수 소리 라디오',
  'device:deposit': '입금 통장 은행 송금 계좌 이체 돈 잔액 통장정리 알림 뱅킹 앱 ATM',
  'device:desktop': '컴퓨터 노트북 PC 바탕화면 파일 폴더 아이콘 윈도우 창 메모장 휴지통 로그인 해킹',
  'device:youtubeMusic': '유튜브 노래 음악 이어폰 같이 듣기 한 소절 배구 로맨스',
  'device:courtCall': '삑 심판 휘슬 배구 경기 종료',
  'device:courtTaping': '손 손가락 손목 배구 스포츠 테이프',
  'device:scoreboard': '득점 경기 스코어 배구',
  'device:tapscore': '고정 상단 알림 전자 점수 득점 문단 탭 스코어 배구 경기',
  'device:receive': '배구 리시브 타이밍 맞추기 완벽 좋음 놓침 이모지 공 모양',
  'device:catchball': '배구공 스포츠 캐치 반응 공잡기 이모지 공 모양',
  'device:flashlight': '손전등 어둠 불빛 원 크기 빛 색 단서 금기',
  'device:highfive': '손바닥 터치 하이파이브 팀 대사 스포츠',
  'device:cheer': '응원 관중석 연타 게이지',
  'device:eyecontact': '시선 바라보기 눈 마주침 로맨스',
  'device:wires': '전선 끼우기 전선 연결 배선 플러그 배전함 전기 정전 퓨즈 미니게임 퍼즐 단서 쪽지 드래그 끌기 방송실 우주선',
  'device:inkdraw': '이어그리기 손그림 손글씨 낙서 김 서린 창문 유리 눈밭 눈 겨울 그리기 하트',
  'device:bench': '수건 물병 얼음팩 벤치 작전타임 보급 배구',
  'device:mvpnote': '최우수 선수 경기 기록 MVP 후보 수첩',
  'talk:teamChat': '단체 채팅 단톡 개인톡 배구',
  'flow:courtLook': '관중석 경기 선택 배구',
  'screen:backdrop': '배경 삽입 배경사진 배경화면 장소 미연시 이미지 업로드',
  image: '이미지 업로드 회전 지그소 흐림 블러',
  'cut:eyelids': '장면 전환 잠 눈 뜨기 기절',
  'cut:dissolve': '장면 전환 회상 꿈 페이드 디졸브',
  'cut:burn': '장면 전환 불 타는 편지 재 태우기 화재',
  'cut:page': '장면 전환 책 페이지 넘김 다음 화 종이',
  'screen:rain-glass': '비 창문 유리 물방울 김 서림 밤',
  'screen:dust-light': '빛 햇살 먼지 창고 문 열림 조명 빛줄기',
};
const RECOMMENDED = ['fx:type', 'talk:face', 'cut:eyelids', 'screen:door-gap', 'sound:knock', 'paper:crumple', 'flow:choice'];
const fold = (value) => String(value ?? '').normalize('NFKC').toLocaleLowerCase('ko-KR').replace(/[^\p{L}\p{N}]/gu, '');
export function effectResults(category, query, recent = []) {
  const words = String(query ?? '').trim().split(/\s+/).map(fold).filter(Boolean);
  if (words.length) return EFFECTS.filter((item) => {
    if (item.shortcut) return false;
    const categoryLabel = EFFECT_CATEGORIES.find(([id]) => id === item.category)?.[1];
    const shelfLabel = LIBRARY_SHELVES.find(([id]) => id === shelfFor(item))?.[1];
    const fields = [item.label, categoryLabel, shelfLabel, item.desc, SYNONYMS[item.id], ...(item.forms ?? []).flatMap(({ label, lines }) => [label, ...lines])].map(fold);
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

export function libraryItems(category, query, recent = []) {
  if (fold(query)) return effectResults(category, query, recent);
  if (category === 'home') return effectResults('home', '', recent).filter((item) => !item.shortcut);
  return EFFECTS.filter((item) => !item.shortcut && shelfFor(item) === drawerCategory(category));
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

/**
 * 연출 색·길이 고르기: 색 버튼 12개 + 직접 고르기, 그리고 (원하면) 길이(초)
 * @param {{ color?: boolean, seconds?: number | null }} options seconds: 기본 길이(ms)를 주면 길이 칸이 생겨요
 */
export function lookControls({ color = true, seconds = null, particle = false } = {}) {
  /** @type {string | null} */
  let picked = null;
  const chips = el('div', { class: 'w-look-colors', role: 'group', 'aria-label': '색 고르기' });
  const custom = el('input', { type: 'color', class: 'w-look-custom', value: '#ffcc66', 'aria-label': '색 직접 고르기', title: '색 직접 고르기' });
  const mark = () => {
    for (const chip of chips.querySelectorAll('button')) chip.setAttribute('aria-pressed', String((chip.dataset.hex || null) === picked));
    custom.classList.toggle('on', Boolean(picked) && !FX_COLOR_PICKS.some((name) => FX_COLORS[name] === picked));
  };
  const chip = (label, hex) => el('button', { type: 'button', class: `w-look-chip${hex ? '' : ' w-look-default'}`, 'data-hex': hex,
    ...(hex ? { title: label, 'aria-label': label, vars: { '--chip': hex } } : { text: label }),
    onclick: () => { picked = hex || null; mark(); } });
  chips.append(chip('기본', ''), ...FX_COLOR_PICKS.map((name) => chip(name, FX_COLORS[name])), custom);
  custom.addEventListener('input', () => { picked = custom.value.toLowerCase(); mark(); });
  mark();
  const [min, max] = FX_LIMITS.ms;
  const time = seconds ? el('input', { type: 'number', inputmode: 'decimal', min: min / 1000, max: max / 1000, step: 'any',
    placeholder: `기본 ${seconds / 1000}초`, 'aria-label': '길이 (초)' }) : null;
  // 입자: 모양(이모지)과 양
  const glyph = particle ? el('input', { type: 'text', maxlength: FX_LIMITS.glyph, placeholder: '예: 🍁', 'aria-label': '입자 모양 이모지', class: 'w-look-glyph' }) : null;
  const amount = particle ? el('select', { 'aria-label': '입자 양' },
    ...Object.entries(FX_AMOUNTS).map(([name, n]) => el('option', { value: String(n), text: name, selected: n === 1 }))) : null;
  const scale = particle ? el('select', { 'aria-label': '입자 크기' },
    ...Object.entries(FX_SCALES).map(([name, n]) => el('option', { value: String(n), text: name, selected: n === 1 }))) : null;
  return {
    node: el('div', { class: 'w-look' },
      glyph ? el('label', { class: 'w-look-row' }, el('span', { class: 'w-look-label', text: '모양' }), glyph,
        el('span', { class: 'w-look-hint', text: '이모지 하나 (비우면 기본)' })) : null,
      amount ? el('label', { class: 'w-look-row' }, el('span', { class: 'w-look-label', text: '양' }), amount) : null,
      scale ? el('label', { class: 'w-look-row' }, el('span', { class: 'w-look-label', text: '크기' }), scale) : null,
      color ? el('div', { class: 'w-look-row' }, el('span', { class: 'w-look-label', text: '색' }), chips) : null,
      time ? el('label', { class: 'w-look-row' }, el('span', { class: 'w-look-label', text: '길이 (초)' }), time) : null),
    /** 길이·모양 칸이 잘못됐으면 알려 주고 false */
    check: () => {
      if (glyph?.value.trim() && !readFxGlyph(glyph.value)) {
        glyph.setCustomValidity('이모지 하나를 넣어 주세요.');
        glyph.reportValidity();
        glyph.setCustomValidity('');
        return false;
      }
      return !time || !time.value || readFxMs(`${time.value}초`) !== null || (time.reportValidity(), false);
    },
    read: () => ({ color: color ? picked : null, ms: time?.value ? readFxMs(`${time.value}초`) : null,
      glyph: glyph?.value.trim() ? readFxGlyph(glyph.value) : null, amount: amount ? Number(amount.value) : null, scale: scale ? Number(scale.value) : null }),
  };
}

/** [효과글자: 쾅!!] 을 지금 줄 앞에 (있던 것은 그대로) */
export function wrapSfxWordLine(text, start, end) {
  const from = start === 0 ? 0 : text.lastIndexOf('\n', start - 1) + 1;
  return readSfxTag(text.slice(from).split('\n', 1)[0]) ? { text, start, end } : wrapTag(text, start, end, '[효과글자: 쾅!!] ', /^(?!)/);
}

/** [효과: 이름] 을 지금 줄 앞에 붙이기 (있던 [효과:]는 바꿈) */
export function wrapEffectLine(text, start, end, word, tail = '') {
  return wrapTag(text, start, end, readScreenFx(word) ? `[효과: ${word}${tail}] ` : null, /^\[효과\s*[:：][^\]]*\]\s*/);
}

export function wrapScreenLine(text, start, end, label, tail = '') {
  const effect = readCinematicEffect(label);
  return wrapTag(text, start, end, effect ? `[화면: ${effect.label}${tail}] ` : null, /^\[화면\s*[:：][^\]]*\]\s*/);
}

function wrapTag(text, start, end, prefix, oldTag) {
  const from = start === 0 ? 0 : text.lastIndexOf('\n', start - 1) + 1;
  const line = text.slice(from).split('\n', 1)[0];
  const indent = /^[\t ]*/.exec(line)[0];
  const content = line.slice(indent.length);
  if (!prefix || !content || /^(?:#|\?|\/\/|@|->)/.test(content)) return { text, start, end };
  const old = oldTag.exec(content)?.[0] ?? '';
  const at = from + indent.length;
  const next = (index) => index < at ? index : Math.max(at + prefix.length, index + prefix.length - old.length);
  return { text: text.slice(0, at) + prefix + text.slice(at + old.length), start: next(start), end: next(end) };
}

export function openEffectLibrary({ category = 'home', picked, hasLine, recent, targetLine = '', assets = {}, onPreview, onUse }) {
  category = drawerCategory(category);
  let selected = null;
  let stopDemo = null;
  const recentRow = el('div', { class: 'w-library-recent', 'aria-label': '최근 연출' });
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
    const matches = libraryItems(category, search.value, recent);
    const searching = Boolean(fold(search.value));
    repeatRow.hidden = !selected?.audio;
    for (const button of filters.children) button.setAttribute('aria-pressed', String(!searching && button.dataset.category === category));
    counter.textContent = searching ? `전체 검색 · ${matches.length}개` : `${matches.length}개 연출`;
    const renderItem = (item) => {
      const acts = [];
      const isBlackout = item.id === 'fx:blackout';
      const cinema = item.cinematic ? readCinematicEffect(item.cinematic) : null;
      // 화면 효과·암전은 색(과 길이)을 고를 수 있어요
      const sfx = item.screenWord ? readScreenFx(item.screenWord) : null;
      const look = isBlackout ? lookControls() : cinema ? lookControls({ color: cinema.id !== 'cctv-skip', seconds: cinema.ms })
        : sfx && sfx.kind !== 'stage' && sfx.kind !== 'buzz' && (sfx.color || sfx.ms) ? lookControls({ color: Boolean(sfx.color), seconds: sfx.ms ?? null, particle: sfx.kind === 'particle' }) : null;
      const withLook = (lines) => cinema ? lines.map((row) => row.replace(`[화면: ${item.cinematic}]`, `[화면: ${item.cinematic}${fxOptionsTail(look.read())}]`))
        : sfx && look ? lines.map((row) => row.replace(`[효과: ${item.screenWord}]`, `[효과: ${item.screenWord}${fxOptionsTail(look.read())}]`)) : lines;
      if (look) acts.push(look.node);
      if (isBlackout) {
        const seconds = el('input', { type: 'number', inputmode: 'decimal', min: 0, max: BLACKOUT_MAX_SECONDS, step: 'any',
          placeholder: '기본 0.42초', 'aria-label': '암전 유지 시간 (초)' });
        acts.push(el('label', {}, '암전 유지 시간 (초) ', seconds));
        acts.push(action(hasLine || picked ? '현재 줄에 적용' : '암전 넣기', () => {
          const { hold, timing, color } = demoSettings();
          if (seconds.value && parseBlackoutHold(seconds.value) === null) { seconds.reportValidity(); return; }
          if (hasLine || picked) select(item, 'blackout', undefined, { hold, timing, color });
          else select(item, 'form', [blackoutTag(hold, color)]);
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
      if (sfx && sfx.kind !== 'buzz' && hasLine) acts.push(action('이 문장에 붙이기', () => { if (!look || look.check()) select(item, 'screenfx', undefined, look?.read() ?? {}); }, true, `${item.label} 이 문장에 붙이기`));
      if (item.id === 'screen:sfxword' && hasLine) acts.push(action('이 문장에 붙이기', () => select(item, 'sfxword'), true, `${item.label} 이 문장에 붙이기`));
      if (item.cinematic && hasLine) acts.push(action('이 문장에 붙이기', () => { if (look.check()) select(item, 'cinematic', undefined, look.read()); }, true, `${item.label} 이 문장에 붙이기`));
      if (item.cut && hasLine) acts.push(action('이 문장 앞에 넣기', () => select(item, 'cut'), true, `${item.label} 이 문장 앞에 넣기`));
      if (item.action) acts.push(action({ photo: '사진 고르기', backdrop: '배경 고르기' }[item.action] ?? '빈 채팅창 넣기', () => select(item, item.action), true));
      if (item.builder === 'official') acts.push(action(item.id === 'paper:docFile' ? '📑 공문서 만들기' : '📑 공문서 파일 만들기', () => {
        preview?.stop();
        close();
        openOfficialBuilder({ assets, mode: item.id === 'paper:docFile' ? 'body' : 'computer', onInsert: (lines) => onUse(item, 'form', lines) });
      }, true, '공문서 만들기'));
      if (item.id === 'device:phone') acts.push(action('알림 팝업 설정', () => {
        stopDemo?.(); preview?.stop(); close();
        openPhoneArrivals(lines => onUse(item, 'form', lines));
      }, true));
      if (item.id === 'paper:ticket') acts.push(action('문구·색 직접 고르기', () => {
        stopDemo?.();
        preview?.stop();
        close();
        openTicketComposer({ onInsert: (lines) => onUse(item, 'form', lines) });
      }, true));
      if (hasPuzzleCopy(item.id)) acts.push(action('문구 직접 쓰기', () => {
        preview?.stop();
        close();
        openPuzzleCopy(item, (lines) => onUse(item, 'form', lines));
      }, true, `${item.label} 문구 직접 쓰기`));
      const forms = item.forms ?? [];
      if (forms.length && item.action !== 'room' && !isBlackout && !item.shortcut && !(item.id === 'fx:type' && (hasLine || picked))) {
        const formButton = ({ label, lines }) => action(forms.length === 1 ? (item.category === 'notice' || item.sceneMode) ? '넣기' : '양식 넣기' : label,
          () => { if (!look || look.check()) select(item, 'form', withLook(lines)); }, !acts.some((node) => node.tagName === 'BUTTON') && forms.length === 1,
          forms.length === 1 ? `${item.label} ${(item.category === 'notice' || item.sceneMode) ? '넣기' : '예시 넣기'}` : label);
        if (forms.length === 1) acts.push(formButton(forms[0]));
        else acts.push(formGroup(openVisualAfterInsert(item, 'form', false) ? '누르면 원고에 들어가고, 바로 고치는 화면이 열려요' : '누르면 원고에 들어가요', forms.map(formButton)));
      }
      if (item.alternatives?.length) acts.push(formGroup('다른 양식',
        item.alternatives.map(({ label, lines }) => action(label.split(': ').at(-1), () => select(item, 'form', lines)))));
      const demo = el('div', { class: 'w-library-demo', hidden: true });
      const dragControl = item.audio ? null : previewDragControl(demo, { library: true });
      const run = (event, sound = false, phonePopup = false) => {
        if (item.audio) return;
        stopDemo?.();
        demo.hidden = false;
        stopDemo = onPreview?.(item, demo, event, () => ({ ...demoSettings(), sound, ...(phonePopup ? { rows: item.forms?.find(form => form.label === '알림에서 카톡 이어가기 예시')?.lines ?? PHONE_HANDOFF_EXAMPLE } : {}) })) ?? null;
      };
      let demoSettings = () => ({});
      const seconds = acts.find((node) => node.querySelector?.('input[type=number]'))?.querySelector('input');
      const timing = (hasLine && isBlackout) ? el('select', { 'aria-label': '암전 적용 시점' },
        el('option', { value: 'before', text: '문장 전에' }),
        el('option', { value: 'together', text: '문장과 동시에' })) : null;
      if (isBlackout) demoSettings = () => ({ hold: parseBlackoutHold(seconds?.value || '') ?? BLACKOUT_DEFAULT_HOLD_MS, timing: timing?.value, color: look.read().color });
      else if (look) demoSettings = () => look.read();
      if (timing) acts.splice(1, 0, timing);
      return el('li', { class: 'w-library-detail', 'data-effect': item.id },
        el('div', { class: 'w-library-description' }, el('strong', { text: item.label }),
          item.fresh ? el('span', { class: 'w-library-new', text: '새 연출' }) : null,
          el('p', { text: item.desc })),
        !item.audio && item.action !== 'backdrop' ? el('div', { class: 'w-preview-bar' },
          el('button', { class: 'btn small w-library-demo-start', type: 'button', text: '미리 보기', onclick: (event) => run(event) }),
          item.id === 'device:walkie' ? el('button', { class: 'btn ghost small', type: 'button', text: '소리 켜고 미리 보기', onclick: (event) => run(event, true) }) : null,
          item.id === 'device:phone' ? el('button', { class: 'btn ghost small', type: 'button', text: '알림 팝업 미리 보기', onclick: (event) => run(event, false, true) }) : null,
          dragControl) : null,
        demo,
        el('div', { class: 'w-library-actions' }, acts));
    };
    recentRow.hidden = Boolean(selected);
    recentRow.replaceChildren(...recent.slice(0, 3).flatMap((id) => {
      const item = EFFECTS.find((x) => x.id === id || x.id === noticeIds[id]);
      return item ? [el('button', { type: 'button', class: 'line-chip', text: item.label, onclick: () => show(item) })] : [];
    }));
    recentRow.hidden ||= !recentRow.childElementCount;
    filters.hidden = search.hidden = Boolean(selected);
    counter.hidden = Boolean(selected);
    results.classList.toggle('w-library-cards', !selected);
    if (selected) {
      results.replaceChildren(el('li', { class: 'w-library-back' },
        el('button', { type: 'button', class: 'btn ghost small', text: '‹ 효과 목록', onclick: () => show(null) })),
        renderItem(selected));
      results.querySelector('button')?.focus({ preventScroll: true });
      return;
    }
    results.replaceChildren(...matches.map((item) => {
      const shelf = shelfFor(item);
      const sample = item.forms?.[0]?.lines?.find((row) => row.includes(':') && row.startsWith('@'))?.replace(/^@[^:]+:\s*/, '');
      return el('li', { class: 'w-library-item', 'data-effect': item.id },
        el('button', { type: 'button', class: 'w-library-card-open', 'aria-label': `${item.label} 상세 및 미리보기`, onclick: () => show(item) },
          cardArt(item, shelf, sample),
          el('strong', { text: item.label }), el('span', { class: 'w-library-card-desc', text: item.desc }),
          el('span', { class: 'w-library-card-more', text: item.audio ? '들어보기' : '미리 보기' })));
    }));
    if (!results.childElementCount) results.append(el('li', { class: 'w-library-empty', text: '찾는 연출이 없어요. 짧은 단어로 다시 검색해 보세요.' }));
  };
  function show(item) {
    const previous = selected;
    stopDemo?.();
    stopDemo = null;
    preview?.stop();
    selected = item;
    if (panel) panel.scrollTop = 0;
    draw();
    if (!item && previous) [...results.querySelectorAll('[data-effect]')].find((node) => node.dataset.effect === previous.id)?.querySelector('button')?.focus();
  }
  for (const [id, label] of LIBRARY_SHELVES) filters.append(el('button', {
    type: 'button', text: label, 'data-category': id, onclick: () => { search.value = ''; category = id; show(null); },
  }));
  search.addEventListener('input', () => { if (panel) panel.scrollTop = 0; draw(); });
  const close = openSheet('연출 보관함', () => [
    el('p', { class: 'w-library-hint', text: targetLine ? `넣을 자리: ${targetLine.slice(0, 48)}`
      : picked ? '고른 글에 바로 효과를 붙일 수 있어요.' : '미리 보고 원고에 넣어 보세요.' }),
    search, recentRow, filters, counter, repeatRow, results,
  ]);
  const panel = results.closest('.sheet');
  panel?.classList.add('w-library-sheet');
  if (panel) enablePreviewScroll(panel);
  panel?.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const controls = [...panel.querySelectorAll('button:not([disabled]), input, select, summary')].filter((node) => node.getClientRects().length);
    const first = controls[0], last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  });
  draw();
  const active = filters.querySelector('[aria-pressed="true"]');
  if (active && active.offsetLeft + active.offsetWidth > filters.offsetLeft + filters.clientWidth) {
    filters.scrollLeft = active.offsetLeft + active.offsetWidth - filters.offsetLeft - filters.clientWidth;
  }
  // The shared sheet also closes via Escape/backdrop. Don't leave audio running off-screen.
  const watcher = new MutationObserver(() => {
    if (results.isConnected) return;
    watcher.disconnect();
    stopDemo?.();
    preview?.stop();
  });
  watcher.observe(document.body, { childList: true });
}
