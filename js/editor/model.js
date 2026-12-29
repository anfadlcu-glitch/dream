import { defaultStoryVn } from '../engine/story-vn.js?v=2';
import { defaultDocumentSheet } from '../engine/document-sheet.js?v=font1';
import { defaultDiscordVoice } from '../engine/discord-voice.js?v=cv2';
/**
 * 에디터 데이터 도우미 (화면 없음 → 테스트 가능)
 *
 * 에디터는 작품 JSON(story)을 그대로 들고 고칩니다.
 * 장면·블록 추가/삭제/순서 바꾸기, 새 id 만들기, "이 장면을 어디서 쓰고 있나" 찾기 등.
 */
import { REFEREE_CALLS } from '../engine/court.js?v=fxs2';
import { vaultExample } from '../engine/vault.js';
import { CURRENT_SCHEMA_VERSION } from '../engine/story.js?v=stg13';

import { BENCH_ITEMS, SPORT_LIMITS } from '../engine/sports.js?v=stg13';
import { blankPaper } from '../engine/paperboard.js?v=ppr1';
import { defaultPassport } from '../engine/passport.js?v=pp3';
import { defaultTwitterX, defaultTweet } from '../engine/twitter-x.js?v=tx2';
import { hasQuestButtons } from '../engine/quest-notice.js?v=da2';

export const BLOCK_LABELS = {
  narration: { icon: '¶', label: '지문' },
  dialogue: { icon: '💬', label: '대사' },
  choice: { icon: '⑂', label: '선택지' },
  messenger: { icon: '✉', label: '메신저' },
  system: { icon: '▣', label: '시스템창' },
  goto: { icon: '→', label: '장면 이동' },
  ending: { icon: '★', label: '엔딩' },
  sns: { icon: '📱', label: 'SNS 글' },
  call: { icon: '📞', label: '전화' },
  letter: { icon: '📜', label: '편지·일기' },
  effect: { icon: '✨', label: '화면 연출' },
  mood: { icon: '🌙', label: '분위기' },
  stage: { icon: '🖼', label: '배경·글상자 (한 화면)' },
  pause: { icon: '⏸', label: '멈춤 (잠깐 쉬기)' },
  note: { icon: '✉', label: '접힌 쪽지' },
  crumple: { icon: '◌', label: '구겨진 종이' },
  ink: { icon: '◐', label: '비밀 잉크' },
  input: { icon: '⌨', label: '정답 입력' },
  notify: { icon: '🔔', label: '휴대폰 알림' },
  break: { icon: '⁂', label: '장면 나눔' },
  item: { icon: '🔍', label: '단서·아이템' },
  investigate: { icon: '🔦', label: '조사하기' },
  document: { icon: '📰', label: '문서·기사' },
  cctv: { icon: '📹', label: 'CCTV' },
  countdown: { icon: '⏳', label: '카운트다운' },
  profile: { icon: '🪪', label: '프로필 카드' },
  gauge: { icon: '📊', label: '게이지' },
  calendar: { icon: '📅', label: '달력' },
  location: { icon: '📍', label: '장소' },
  search: { icon: '🔎', label: '검색 화면' },
  dice: { icon: '🎲', label: '주사위' },
  qte: { icon: '👆', label: '연타 (QTE)' },
  random: { icon: '🃏', label: '운명 뽑기' },
  email: { icon: '📧', label: '메일' },
  voice: { icon: '🎙', label: '음성 메시지' },
  music: { icon: '🎵', label: '노래 재생' },
  photo: { icon: '📸', label: '사진' },
  receipt: { icon: '🧾', label: '영수증·티켓' },
  timeline: { icon: '🕰', label: '타임라인' },
  poll: { icon: '🗳', label: '투표' },
  quote: { icon: '❝', label: '인용구' },
  phone: { icon: '📱', label: '가상 휴대폰' },
  board: { icon: '#', label: '게시판' },
  postit: { icon: '🗒', label: '포스트잇' },
  market: { icon: '🥕', label: '중고거래' },
  dm: { icon: '✈', label: 'DM' },
  story: { icon: '⭕', label: '스토리' },
  delivery: { icon: '🛵', label: '배달' },
  live: { icon: '▶', label: '게임 방송' },
  discord_voice: { icon: '🎧', label: '디코 음성통화' },
  guild: { icon: '#', label: '서버 채팅' },
  poster: { icon: '📄', label: '안내문·벽보' },
  paperboard: { icon: '📌', label: '3D 종이' },
  story_vn: { icon: '🎞️', label: '스토리형 블럭' },
  document_sheet: { icon: '📄', label: '서류' },
  passport: { icon: '🛂', label: '여권 도장' },
  twitter_x: { icon: '@', label: 'X 타임라인' },
  memory: { icon: '🧠', label: '기억 저장' },
  callend: { icon: '📴', label: '통화 끝' },
  deduce: { icon: '🧩', label: '추리 조합' },
  rewrite: { icon: '🪞', label: '화면 변조' },
  rename: { icon: '🎭', label: '이름 바뀜' },
  redact: { icon: '▬', label: '검열 긁기' },
  tune: { icon: '〰', label: '주파수' },
  receive: { icon: '◎', label: '타이밍 맞추기' },
  highfive: { icon: '◇', label: '하이파이브' },
  cheer: { icon: '≋', label: '응원 게이지' },
  eyecontact: { icon: '◉', label: '눈맞춤' },
  windowdraw: { icon: '◇', label: '창문에 이어 그리기' },
  inkdraw: { icon: '◇', label: '이어그리기' },
  wires: { icon: '◇', label: '전선 끼우기' },
  bench: { icon: '≡', label: '작전타임 보급' },
  catchball: { icon: '○', label: '날아오는 공 잡기' },
  mvpnote: { icon: '▤', label: 'MVP 수첩' },
  flashlight: { icon: '◐', label: '손전등' },
  jigsaw: { icon: '▦', label: '조각 퍼즐' },
  breath: { icon: '◌', label: '과호흡' },
  sound: { icon: '≋', label: '합성 효과음' },
  matchclock: { icon: '◴', label: '경기시계' },
  tapscore: { icon: '≡', label: '상단 전자점수판' },
  clock: { icon: '◷', label: '폰 시계 확인' },
  notice: { icon: '▱', label: '공지 연출' },
  ambient: { icon: '≈', label: '장면 배경음' },
  echo: { icon: '❝', label: '남는 한 문장' },
  compare: { icon: '◫', label: '두 기록 비교' },
  cut: { icon: '▯', label: '화면 전환' },
  tactile: { icon: '◇', label: '손으로 단서 열기' },
  receiptWait: { icon: '1', label: '읽음 기다리기' },
  courtCall: { icon: '▸', label: '타임아웃·시합 종료' },
  courtTaping: { icon: '◇', label: '테이핑 해주기' },
  managerNote: { icon: '▤', label: '매니저 노트' },
  journal: { icon: '✎', label: '손글씨 일지' },
  teary: { icon: '◍', label: '젖은 시야' },
  album: { icon: '▣', label: '사진첩' },
  link: { icon: '→', label: '링크 단추' },
  desktop: { icon: '💻', label: '가상 컴퓨터' },
  deposit: { icon: '₩', label: '입금 확인' },
  vaultPuzzle: { icon: '◇', label: '금고 조작 퍼즐' },
  scoreboard: { icon: '▣', label: '점수판 넘기기' },
  imageScene: { icon: '▧', label: '사진 연출' },
};

/** 어느 장르에서나 늘 맨 위에 보이는 기본 블록 */
export const BASIC_BLOCKS = ['narration', 'dialogue', 'choice', 'goto', 'ending', 'break', 'effect', 'mood'];

/**
 * 장르별 추천: 블록 추가 메뉴에 먼저 뜨는 블록, 먼저 보이는 연출, 처음 테마
 * (추천에 없는 블록도 「블록 모두 보기」에서 쓸 수 있어요)
 */
export const GENRE_INFO = {
  free: { icon: '📝', label: '자유', desc: '장르를 정하지 않아요. 모든 블록을 똑같이 보여 줘요.', theme: 'default', blocks: [], effects: [] },
  romance: {
    icon: '💕', label: '로맨스·드림', desc: '메신저·전화·편지, 프로필 카드, 호감도 게이지, 추억 모으기', theme: 'spring',
    blocks: ['journal', 'teary', 'album', 'managerNote', 'scoreboard', 'receive', 'highfive', 'cheer', 'clock', 'eyecontact', 'inkdraw', 'wires', 'bench', 'catchball', 'mvpnote', 'messenger', 'phone', 'call', 'voice', 'letter', 'sns', 'notify', 'profile', 'gauge', 'photo', 'music', 'calendar', 'receipt', 'item', 'random', 'location'],
    effects: ['hearts', 'petals', 'blush', 'bloom', 'sparkle', 'stars', 'heartbeat'],
  },
  thriller: {
    icon: '🔍', label: '스릴러·추리', desc: '조사하기, 단서 수첩, 사건 문서, CCTV, 카운트다운, 비밀번호, 연타', theme: 'midnight',
    blocks: ['phone', 'desktop', 'deposit', 'clock', 'sound', 'investigate', 'item', 'document', 'cctv', 'timeline', 'countdown', 'input', 'qte', 'profile', 'email', 'receipt', 'voice', 'location', 'search', 'photo', 'notify', 'call'],
    effects: ['siren', 'spotlight', 'static', 'glitch', 'heartbeat', 'crack', 'zoom', 'flicker', 'rewind'],
  },
  horror: {
    icon: '👻', label: '호러', desc: '장소, CCTV, 도망치기 연타, 정신력 게이지, 지직거림·핏방울', theme: 'horror',
    blocks: ['location', 'phone', 'clock', 'sound', 'cctv', 'qte', 'voice', 'countdown', 'gauge', 'investigate', 'item', 'photo', 'document', 'random', 'quote', 'notify', 'call', 'messenger'],
    effects: ['static', 'drip', 'crack', 'flicker', 'glitch', 'spotlight', 'ash', 'heartbeat', 'blackout', 'dizzy', 'ink'],
  },
  fantasy: {
    icon: '🗡', label: '판타지', desc: '상태창, 주사위 판정, 체력 게이지, 아이템 획득, 장소', theme: 'antique',
    blocks: ['system', 'dice', 'random', 'gauge', 'item', 'location', 'profile', 'quote', 'document', 'qte', 'letter', 'investigate', 'timeline'],
    effects: ['sparkle', 'fireflies', 'stars', 'bloom', 'leaves', 'quake', 'ripple', 'shake', 'flash', 'whiteout'],
  },
  daily: {
    icon: '☕', label: '일상·학원', desc: '메신저, SNS, 알림, 달력, 검색 화면, 쪽지', theme: 'default',
    blocks: ['journal', 'teary', 'album', 'managerNote', 'scoreboard', 'messenger', 'sns', 'poll', 'notify', 'calendar', 'search', 'email', 'music', 'photo', 'receipt', 'letter', 'call', 'voice', 'profile', 'gauge', 'item'],
    effects: ['confetti', 'petals', 'leaves', 'snow', 'rain', 'bubbles', 'sparkle'],
  },
};

/** 블록 추가 메뉴 나누기: { basic, recommended, others } */
export function blockMenu(genre) {
  const info = GENRE_INFO[genre] ?? GENRE_INFO.free;
  const all = Object.keys(BLOCK_LABELS);
  const recommended = info.blocks.filter((t) => all.includes(t) && !BASIC_BLOCKS.includes(t));
  const others = all.filter((t) => !BASIC_BLOCKS.includes(t) && !recommended.includes(t));
  return { basic: BASIC_BLOCKS, recommended, others };
}

export const PALETTE = ['#4C7BE5', '#D9694A', '#3FA37A', '#9B5DE5', '#E0A030', '#E05A8A', '#2A9DB5', '#7A7684'];

/** prefix + 숫자로, 이미 있는 것과 겹치지 않는 id */
export function uniqueId(prefix, existing) {
  const taken = new Set(Array.isArray(existing) ? existing : Object.keys(existing ?? {}));
  let n = 1;
  while (taken.has(`${prefix}${n}`)) n += 1;
  return `${prefix}${n}`;
}

export function randomWorkId() {
  return `work-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function createEmptyStory(id = randomWorkId(), genre = 'free') {
  const info = GENRE_INFO[genre] ?? GENRE_INFO.free;
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    meta: {
      id,
      title: '제목 없는 작품',
      author: '',
      summary: '',
      category: 'original',
      warnings: [],
      hasSound: false,
      theme: info.theme,
      genre: GENRE_INFO[genre] ? genre : 'free',
    },
    reader: {
      fields: {
        성: { label: '성', default: '한' },
        이름: { label: '이름', default: '여름' },
      },
    },
    characters: {},
    variables: {},
    start: 'scene1',
    scenes: {
      scene1: { title: '1. 시작', blocks: [{ type: 'narration', text: '' }] },
    },
    endings: {},
  };
}

export function newBlock(type, story) {
  const firstChar = Object.keys(story.characters ?? {})[0] ?? '';
  switch (type) {
    case 'narration': return { type, text: '' };
    case 'sound': return { type, sfx: 'knock' };
    case 'tapscore': return { type, action: 'start', home: 17, away: 24, target: 25, label: '4세트' };
    case 'matchclock': return { type, action: 'start', label: '4Q', time: '00:18.4' };
    case 'clock': return { type, time: '01:14' };
    case 'notice': return { type, style: 'toast', text: '' };
    case 'link': return { type, label: '추리하러 가기', href: 'mystery.html' };
    case 'deposit': return { type, style: 'app', bank: '하늘뱅크', from: '', amount: 0 };
    case 'desktop': return { type, intro: '컴퓨터를 발견했다.', time: '23:41', wallpaper: 'night', files: [{ kind: 'text', name: '일기.txt', text: '' }, { kind: 'folder', name: '새 폴더', text: '' }] };
    case 'ambient': return { type, mode: 'rain' };
    case 'echo': return { type, text: '' };
    case 'compare': return { type, title: '', before: '', after: '', clue: '' };
    case 'cut': return { type, style: 'door' };
    case 'courtCall': return { type, style: 'timeout', text: '', sfx: REFEREE_CALLS.timeout.sound };
    case 'courtTaping': return { type, target: 'wrist', text: '' };
    case 'managerNote': return { type, title: '연습 노트', pages: [''] };
    case 'journal': return { type, book: '연습 노트', date: '', flip: 'left', text: '' };
    case 'teary': return { type, text: '', blinks: 2 };
    case 'album': return { type, title: '', photos: [{ text: '' }] };
    case 'vaultPuzzle': return vaultExample('clockHands');
    case 'scoreboard': return { type, homeName: '우리 팀', awayName: '상대 팀', home: 24, away: 24, targetHome: 25 };
    case 'tactile': return { type, style: 'flip', front: '', back: '' };
    case 'receiptWait': return { type, text: '', ms: 3000 };
    case 'imageScene': return { type, style: 'plain', asset: Object.keys(story.assets ?? {})[0] ?? '', text: '' };
    case 'dialogue': return { type, character: firstChar, text: '' };
    case 'choice': return { type, prompt: '', options: [{ text: '', goto: '' }, { text: '', goto: '' }] };
    case 'messenger': return { type, room: story.characters?.[firstChar]?.messengerName ?? '', messages: [{ from: firstChar || 'me', text: '' }], typing: true, sfx: true };
    case 'system': return { type, style: 'status', title: '', text: '' };
    case 'goto': return { type, scene: '' };
    case 'ending': return { type, endingId: Object.keys(story.endings ?? {})[0] ?? '' };
    case 'sns': return { type, from: firstChar || 'me', handle: '', time: '', text: '', likes: 0, reposts: 0, replies: [] };
    case 'call': return { type, from: firstChar, lines: [{ from: firstChar || 'me', text: '' }, { from: 'me', text: '' }], typing: true, sfx: true };
    case 'letter': return { type, style: 'letter', title: '', text: '', sign: '' };
    case 'effect': return { type, effect: 'shake' };
    case 'mood': return { type, mood: 'night' };
    case 'stage': return { type };
    case 'input': return { type, prompt: '', answers: [''], correct: {} };
    case 'notify': return { type, app: '메시지', from: firstChar, text: '' };
    case 'break': return { type, style: 'line' };
    case 'item': {
      const genre = story.meta?.genre;
      const kind = genre === 'thriller' || genre === 'horror' ? 'clue' : genre === 'romance' || genre === 'daily' ? 'memory' : 'item';
      return { type, kind, name: '', text: '' };
    }
    case 'investigate': return { type, prompt: '', spots: [{ name: '', text: '' }, { name: '', text: '' }] };
    case 'document': return { type, style: 'news', title: '', byline: '', text: '' };
    case 'cctv': return { type, camera: 'CAM 01', time: '', text: '' };
    case 'countdown': return { type, label: '', time: '00:10:00', ticking: true };
    case 'profile': return { type, character: firstChar, rows: [{ label: '나이', value: '' }, { label: '직업', value: '' }], text: '' };
    case 'gauge': {
      const firstNumber = Object.entries(story.variables ?? {}).find(([, v]) => v.type === 'number')?.[0] ?? '';
      return { type, var: firstNumber, style: story.meta?.genre === 'horror' || story.meta?.genre === 'fantasy' ? 'danger' : 'heart' };
    }
    case 'calendar': return { type, date: '', weekday: '', weather: '☀', text: '' };
    case 'location': return { type, place: '', time: '' };
    case 'search': return { type, query: '', results: [{ title: '', text: '' }] };
    case 'dice': return { type, prompt: '', chance: 50, success: {}, fail: {} };
    case 'qte': return { type, prompt: '', taps: 10, time: 5, success: {}, fail: {} };
    case 'random': return { type, prompt: '', options: [{ text: '', weight: 1, goto: '' }, { text: '', weight: 1, goto: '' }] };
    case 'email': return { type, from: '', subject: '', time: '', text: '' };
    case 'voice': return { type, from: firstChar || 'me', length: '0:12', text: '' };
    case 'music': return { type, title: '', artist: '', lines: [''] };
    case 'photo': return { type, style: 'polaroid', scene: '📷', caption: '', date: '' };
    case 'receipt': return { type, style: 'receipt', title: '', rows: [{ label: '', value: '' }], footer: '' };
    case 'timeline': return { type, title: '', rows: [{ label: '', value: '' }, { label: '', value: '' }] };
    case 'poll': return { type, question: '', options: [{ text: '', percent: 50 }, { text: '', percent: 50 }], votes: '' };
    case 'quote': return { type, text: '', source: '' };
    case 'pause': return { type, ms: 800 };
    case 'note': return { type, direction: 'right', title: '', text: '' };
    case 'crumple': return { type, text: '' };
    case 'ink': return { type, tool: 'uv', text: '', secret: '' };
    case 'phone': return {
      type, intro: '휴대폰을 발견했다.', time: '01:02', wallpaper: 'night',
      lock: { code: '', hint: '' },
      apps: [{ app: 'messages', badge: 1, text: '' }, { app: 'notes', text: '', memory: '' }],
    };
    // 화면 블록: 내용은 글쓰기 에디터의 「추가 도구」에서 고쳐요
    case 'board': return { type, style: 'anon', title: '', body: '', pages: [{ comments: [{ name: '익명1', text: '' }] }] };
    case 'postit': return { type, notes: [{ color: 'yellow', text: '' }] };
    case 'story_vn': return defaultStoryVn();
    case 'document_sheet': return defaultDocumentSheet();
    case 'passport': return defaultPassport();
    case 'twitter_x': return Object.assign(defaultTwitterX(), { tweets: [Object.assign(defaultTweet(1), { text: '' })] });
    case 'paperboard': return { type, name: '', boardBg: 'cork', papers: [{ ...blankPaper(), pin: 'tape', color: 'yellow' }] };
    case 'market': return { type, item: { name: '', price: '', status: 'selling' }, messages: [{ from: firstChar || 'me', text: '' }] };
    case 'dm': return { type, account: '', messages: [{ from: firstChar || 'me', text: '' }] };
    case 'story': return { type, account: '', slides: [{ backdrop: 'night' }] };
    case 'delivery': return { type, store: '', items: [{ name: '', qty: 1, price: 0 }], fee: 0, step: 0 };
    case 'discord_voice': return defaultDiscordVoice();
    case 'guild': return { type, server: '', channel: '일반', items: [{ from: '익명', text: '' }] };
    case 'live': return { type, channel: '', title: '', game: '', viewers: 0, mood: 'fun', items: [{ from: '시청자', text: '' }] };
    case 'memory': return { type, effects: [] };
    case 'callend': return { type };
    case 'rewrite': return { type, from: '', to: '' };
    case 'rename': return { type, from: '', to: '', ms: 2500 };
    case 'redact': return { type, parts: [{ text: '' }, { secret: '' }], effects: [] };
    case 'tune': return { type, target: 98.5, min: 88, max: 108, tolerance: 0.3, line: '', correct: { effects: [] } };
    case 'receive': return { type, prompt: '', speedMs: SPORT_LIMITS.receiveMs[2], perfect: { effects: [] }, good: { effects: [] }, miss: { effects: [] } };
    case 'highfive': return { type, character: '', prompt: '', text: '', effects: [] };
    case 'cheer': return { type, prompt: '', seconds: SPORT_LIMITS.cheerSeconds[2], targetTaps: SPORT_LIMITS.cheerTaps[2], success: { effects: [] }, fail: { effects: [] } };
    case 'eyecontact': return { type, prompt: '', seconds: SPORT_LIMITS.eyeSeconds[2], success: { effects: [] }, fail: { effects: [] } };
    case 'windowdraw': return { type, prompt: '', hint: '반쪽 하트', success: { effects: [] } };
    case 'inkdraw': return { type, prompt: '', surface: 'window', strokes: [], speed: 100, success: { effects: [] } };
    case 'wires': return { type, prompt: '', look: 'box', level: 'easy', title: '', missing: 2, tries: 0, seconds: 0, success: { effects: [] }, fail: { effects: [] } };
    case 'bench': return { type, prompt: '', time: SPORT_LIMITS.benchSeconds[2], items: [...BENCH_ITEMS], mode: 'order', success: { effects: [] }, fail: { effects: [] } };
    case 'catchball': return { type, prompt: '', durationMs: SPORT_LIMITS.catchMs[2], success: { effects: [] }, fail: { effects: [] } };
    case 'mvpnote': return { type, title: '', stats: '', prompt: '', options: [] };
    case 'flashlight': return { type, text: '', clue: '', correct: { effects: [] } };
    case 'jigsaw': return { type, title: '', text: '', correct: { effects: [] } };
    case 'breath': return { type, text: '', strength: 'normal' };
    case 'deduce': return { type, name: '', need: [], conclusion: '', correct: { effects: [] } };
    case 'poster': return { type, label: '안내문', style: 'clean', title: '', lines: ['1. '] };
    default: throw new Error(`모르는 블록 종류: ${type}`);
  }
}

/** 배열 안에서 항목 옮기기 (원본 수정). 범위를 벗어나면 아무 일도 안 함 */
export function moveItem(list, from, to) {
  if (to < 0 || to >= list.length || from === to) return false;
  const [item] = list.splice(from, 1);
  list.splice(to, 0, item);
  return true;
}

export function addScene(story, title) {
  const id = uniqueId('scene', story.scenes);
  const count = Object.keys(story.scenes).length + 1;
  story.scenes[id] = { title: title || `${count}. 새 장면`, blocks: [] };
  return id;
}

/** 장면을 가리키는 곳 목록 (삭제 전에 경고용) */
export function sceneUsage(story, sceneId) {
  const uses = [];
  if (story.start === sceneId) uses.push('시작 장면');
  for (const [id, scene] of Object.entries(story.scenes)) {
    const name = scene.title || id;
    if (scene.next === sceneId) uses.push(`「${name}」의 다음 장면`);
    for (const b of scene.blocks) {
      if (b.type === 'goto' && b.scene === sceneId) uses.push(`「${name}」의 장면 이동`);
      if (b.type === 'system' && b.display === 'popup') for (const o of b.buttons ?? []) if (o.goto === sceneId) uses.push(`「${name}」의 시스템창 버튼 "${o.text}"`);
      if (hasQuestButtons(b)) for (const o of b.buttons) if (o.goto === sceneId) uses.push(`「${name}」의 퀘스트 버튼 "${o.text}"`);
      if (['choice', 'random', 'mvpnote'].includes(b.type)) for (const o of b.options ?? []) if (o.goto === sceneId) uses.push(`「${name}」의 ${b.type === 'random' ? '운명 뽑기' : b.type === 'mvpnote' ? 'MVP 후보' : '선택지'} "${o.text}"`);
      if (b.type === 'call' && b.decline?.goto === sceneId) uses.push(`「${name}」의 전화 거절`);
      if (b.type === 'input' && b.correct?.goto === sceneId) uses.push(`「${name}」의 정답 입력 (맞혔을 때)`);
      if (b.type === 'input' && b.wrong?.goto === sceneId) uses.push(`「${name}」의 정답 입력 (틀렸을 때)`);
      if (['dice', 'qte', 'eyecontact', 'windowdraw', 'inkdraw', 'wires', 'bench', 'catchball', 'cheer', 'vaultPuzzle'].includes(b.type) && b.success?.goto === sceneId) uses.push(`「${name}」의 ${BLOCK_LABELS[b.type].label} (성공)`);
      if (['dice', 'qte', 'eyecontact', 'wires', 'bench', 'catchball', 'cheer'].includes(b.type) && b.fail?.goto === sceneId) uses.push(`「${name}」의 ${BLOCK_LABELS[b.type].label} (실패)`);
      if (b.type === 'receive') {
        for (const [key, label] of [['perfect', '완벽'], ['good', '좋음'], ['miss', '놓침']]) {
          if (b[key]?.goto === sceneId) uses.push(`「${name}」의 타이밍 맞추기 (${label})`);
        }
      }
    }
  }
  return uses;
}

/** 장면 삭제: 그 장면을 가리키던 연결은 모두 비움 */
export function removeScene(story, sceneId) {
  if (Object.keys(story.scenes).length <= 1) return false; // 마지막 장면은 못 지움
  delete story.scenes[sceneId];
  for (const scene of Object.values(story.scenes)) {
    if (scene.next === sceneId) delete scene.next;
    for (const b of scene.blocks) {
      if (b.type === 'goto' && b.scene === sceneId) b.scene = '';
      if (['choice', 'random', 'mvpnote'].includes(b.type)) for (const o of b.options ?? []) if (o.goto === sceneId) o.goto = '';
      if (b.type === 'system') for (const o of b.buttons ?? []) if (o.goto === sceneId) o.goto = '';
      for (const branch of [b.decline, b.correct, b.wrong, b.success, b.fail, ...(b.type === 'receive' ? [b.perfect, b.good, b.miss] : [])]) if (branch?.goto === sceneId) delete branch.goto;
    }
  }
  if (story.start === sceneId) story.start = Object.keys(story.scenes)[0];
  return true;
}

export function addCharacter(story, name = '새 캐릭터') {
  const id = uniqueId('char', story.characters);
  const color = PALETTE[Object.keys(story.characters).length % PALETTE.length];
  story.characters[id] = { name, messengerName: name, color };
  return id;
}

export function characterUsage(story, charId) {
  let count = 0;
  for (const scene of Object.values(story.scenes)) {
    for (const b of scene.blocks) {
      if ((b.type === 'dialogue' || b.type === 'highfive') && b.character === charId) count += 1;
      if (b.type === 'messenger') count += (b.messages ?? []).filter((m) => m.from === charId).length;
    }
  }
  for (const v of Object.values(story.variables)) if (v.character === charId) count += 1;
  return count;
}

export function removeCharacter(story, charId) {
  delete story.characters[charId];
  for (const scene of Object.values(story.scenes)) {
    for (const b of scene.blocks) {
      if (b.type === 'dialogue' && b.character === charId) b.character = '';
      if (b.type === 'highfive' && b.character === charId) delete b.character;
    }
  }
  for (const v of Object.values(story.variables)) if (v.character === charId) delete v.character;
}

export function addVariable(story, type, label) {
  const id = uniqueId('var', story.variables);
  story.variables[id] = type === 'flag'
    ? { type: 'flag', label: label || '새 기억', initial: false }
    : { type: 'number', label: label || '새 숫자', initial: 0, min: 0, max: 100 };
  return id;
}

/** 캐릭터 호감도 변수 한 번에 만들기 */
export function addAffection(story, charId) {
  const id = addVariable(story, 'number', `${story.characters[charId]?.name ?? ''} 호감도`);
  story.variables[id].character = charId;
  return id;
}

export function variableUsage(story, varId) {
  const json = JSON.stringify(story.scenes);
  const pattern = new RegExp(`"(flag|var|set|add)":"${varId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`, 'g');
  const placeholders = json.split(`{$${varId}`).length - 1;
  return (json.match(pattern) ?? []).length + placeholders;
}

export function addEnding(story, title = '새 엔딩') {
  const id = uniqueId('end', story.endings);
  story.endings[id] = { title, kind: 'normal', description: '' };
  return id;
}

export function endingUsage(story, endingId) {
  let count = 0;
  for (const scene of Object.values(story.scenes)) {
    for (const b of scene.blocks) if (b.type === 'ending' && b.endingId === endingId) count += 1;
  }
  return count;
}

/** 장면 이름 (목록에 보여 줄 때) */
export function sceneLabel(story, id) {
  return story.scenes[id]?.title?.trim() || id;
}
