import { normalizeMessengerExtensions } from './messenger-extensions.js?v=kakao-room2';
import { normalizeStoryVn } from './story-vn.js?v=2';
import { cleanAfterword } from './afterword.js?v=1';
import { normalizeDocumentSheet } from './document-sheet.js?v=font1';
import { normalizeDiscordVoice } from './discord-voice.js?v=cv2';
import { cleanPhoneArrivals, PHONE_ARRIVAL_LIMITS } from './phone-arrivals.js';
import { cleanTicketColors } from './ticket.js';
import { WALKIE_CHANNELS, WALKIE_DEFAULT, walkieChannel } from './walkie.js';
/**
 * 작품 불러오기 + 검사
 *
 * 1) schemaVersion을 확인하고, 예전 버전이면 지금 버전 모양으로 바꿉니다(마이그레이션).
 * 2) 빠진 칸은 기본값으로 채웁니다. (작가가 일부를 안 써도 안 깨지게)
 * 3) 없는 장면으로 가는 선택지 같은 실수를 찾아 경고합니다.
 *
 * errors   : 이게 있으면 작품을 열 수 없음
 * warnings : 열 수는 있지만 작가가 고치면 좋은 것
 */
import { cleanAmbient } from './ambient.js?v=fxs3';
import { cleanNarrationBox } from './narration-box.js?v=2';
import { blackoutHold } from './blackout.js?v=fxs3';
import { normalizePostitNote } from './postit.js';
import { normalizePaperboard } from './paperboard.js?v=ppr1';
import { normalizePassport } from './passport.js?v=pp3';
import { normalizeTwitterX } from './twitter-x.js?v=tx2';
import { normalizeQuestNotice } from './quest-notice.js?v=da2';
import { normalizeDisasterAlert } from './disaster-alert.js?v=ntc1';
export { POSTIT_COLORS } from './postit.js';
import { normalizeWires } from './wires.js?v=stg20';
import { INK_LIMITS, INK_SURFACES, cleanStrokes, inkNumber } from './ink.js?v=ink1';
import { BENCH_ITEMS, SPORT_BLOCKS, SPORT_LIMITS, SPORT_OUTCOMES, outcomeKeys, sportInteger } from './sports.js?v=stg20';
import { youtubeClip } from './youtube-music.js';
import { COURT_PAGE_LIMIT, COURT_NOTE_LIMIT, courtScoreFrame, courtColors, TAPING_TARGETS } from './court.js?v=fxs3';
import { JOURNAL_LIMITS, JOURNAL_FLIPS, JOURNAL_HANDS } from './journal.js?v=ul1';
import { cleanTextSpans } from './text-spans.js?v=authorstyle1';
import { CUT_PRESETS, normalizeCutCard } from './cut-presets.js?v=da3';
import { variablesInCondition } from './conditions.js';
import { cleanDesktop } from './desktop.js?v=3';
import { cleanDeposit } from './deposit.js?v=currency1';
import { resolveSoundEffect } from './sound-names.js?v=gun1';
import { IMAGE_ID, IMAGE_STYLES, normalizeStoryImages } from './image-assets.js?v=stg20';

import { CINEMATIC_EFFECTS, CINEMATIC_BLOCKS, cinematicEffect } from './screen-effects.js?v=fxs3';
import { cabinetClues, cabinetMode } from './cabinet.js';
import { SCENE_MODE_EFFECTS } from './scene-mode.js';
import { normalizeDevice } from './device-options.js?v=ppr1';
import { cleanPaint, normalizePaint } from './block-paint.js?v=ppr1';
import { fxColor, fxMs, fxSize, fxGlyph, fxAmount, fxScale, fxStrength } from './effect-options.js?v=fxs3';
import { cleanSfxWord, sfxWordText } from './sfx-word.js?v=sw1';
import { screenFx, fxStrengthMax } from './screen-fx.js?v=fxs3';

import { phoneAttemptLimit, cleanPhoneHints } from './phone-lock.js';

import { normalizeVaultPuzzle } from './vault.js';
import { cleanStage, cleanStageCue } from './stage.js?v=8';
import { SPEECH_STYLES, cleanSpeaker } from './speech.js?v=2';

export const CURRENT_SCHEMA_VERSION = 25;

/** 지금 버전의 렌더러가 그릴 수 있는 블록 종류 */
export const BLOCK_TYPES = ['narration', 'dialogue', 'choice', 'messenger', 'system', 'ending', 'goto', 'sns', 'call', 'letter', 'effect', 'mood', 'stage', 'input', 'notify', 'break',
  // 4버전: 장르별 블록
  'item', 'investigate', 'document', 'cctv', 'countdown', 'matchclock', 'tapscore', 'profile', 'gauge', 'calendar', 'location', 'search', 'dice', 'qte',
  // 5버전
  'random', 'email', 'voice', 'music', 'photo', 'receipt', 'timeline', 'poll', 'quote',
  // 6버전: 가상 휴대폰
  'phone',
  // 8버전: 텍스트 에디터의 [멈춤]
  'pause',
  // 9버전: 아날로그 종이 기믹 — 접힌 쪽지 / 구겨진 종이 / 비밀 잉크
  'note', 'crumple', 'ink',
  // 10버전: 게시판·포스트잇·앱 화면 — 게시판(익명/학교), 포스트잇, 중고거래, DM, 스토리, 배달
  'board', 'postit', 'market', 'dm', 'story', 'delivery', 'poster', 'memory',
  // 게임 방송: 방송 화면 + 실시간 채팅 (후원·투표·독자 채팅)
  'live',
  // 서버 채팅방 (디코 느낌): 프사·이름 묶음, 입력 중, 답장·멘션, 반응, 독자 메시지
  'guild', 'discord_voice',
  // 21버전: 3D 자유 종이 보드 (안내문·포스트잇을 하나로)
  'paperboard',
  // 22버전: 여권 도장 (여권이 열리고 비자 면에 도장 쾅 → 비자 카드)
  'story_vn',
  'document_sheet',
  'passport',
  'twitter_x',
  // 14버전: 통화 끝(callend), 추리 조합(deduce)
  'callend', 'deduce',
  // 15버전: 읽은 글 바꾸기(rewrite), 이름 바꾸기(rename)
  'rewrite', 'rename',
  // 16버전: 호러·방탈출 기믹 — 검열 긁기(redact), 주파수(tune), 손전등(flashlight), 조각 퍼즐(jigsaw), 과호흡(breath)
  'redact', 'tune', 'flashlight', 'jigsaw', 'breath',
  // 18버전: 합성 효과음·폰 시계·에디토리얼 공지
  'sound', 'clock', 'notice',
  // 19버전: 장면 배경음·여운·이미지/기록 비교
  'ambient', 'echo', 'compare',
  'cut', 'tactile', 'receiptWait', 'imageScene', 'managerNote', 'scoreboard', 'courtCall', 'courtTaping', 'vaultPuzzle', ...SPORT_BLOCKS,
  // 손글씨 일지: 탭하면 연필로 써지고, 같은 노트는 지난 장을 넘기고 이어 써요
  'journal',
  // 젖은 시야: 눈물로 화면 가장자리가 뿌옇게 번지고, 독자가 눈을 깜빡여 걷어 내요
  'teary',
  // 사진첩: 표지를 펼치고 한 장씩 넘기는 앨범 (작가가 올린 사진 또는 글로 된 사진)
  'album',
  // 링크 버튼: 우리 사이트 안의 다른 페이지(예: 추리게임)로 가는 단추
  'link',
  // 가상 컴퓨터: 바탕화면 파일(이름·아이콘 지정)을 누르면 창이 뜸
  'desktop',
  // 입금 확인: 폰 은행 앱 알림(app) / 종이 통장 정리(book)
  'deposit'];
/** 메모장·공문서 문단의 창 제목 길이 */
export const DOC_TITLE_MAX = 40;
/** 링크 버튼 이름 길이 */
export const LINK_LABEL_MAX = 40;
/**
 * 링크 버튼 주소: 우리 사이트 안 페이지만 (예: mystery.html?case=043).
 * https:// 나 다른 사이트, 폴더(/), javascript: 같은 건 받지 않아요.
 * @param {unknown} raw
 * @returns {string|null}
 */
export function sitePageLink(raw) {
  if (typeof raw !== 'string') return null;
  const m = raw.trim().match(/^(?:\.\/)?([a-z0-9][a-z0-9-]{0,40}\.html)(\?[A-Za-z0-9_\-=&%.]{0,200})?(#[A-Za-z0-9_-]{0,60})?$/);
  return m ? m[1] + (m[2] ?? '') + (m[3] ?? '') : null;
}
/** 사진첩 한도: 제목, 사진 장수, 사진 아래 메모, 마지막 빈 장의 글 */
export const ALBUM_LIMITS = Object.freeze({ title: 40, photos: 8, text: 120, last: 120 });
/** 젖은 시야에서 깜빡일 수 있는 횟수 */
export const TEARY_BLINKS = Object.freeze([1, 5]);
/** 작품 안에서 쓰는 가상 커뮤니티 화면. */
export const BOARD_STYLE_LABELS = { anon: '익명게시판', school: '학교게시판', talk: '커뮤 토크', fan: '팬 라운지' };
export const BOARD_STYLES = Object.keys(BOARD_STYLE_LABELS);
/** 익명게시판 모양: 실제 커뮤니티 화면 느낌 (로고·상표 그림은 없이 배치·색만) */
export const BOARD_LOOK_LABELS = { qoo: '더쿠', instiz: '인스티즈', everytime: '에브리타임', blind: '직장인 익명' };
export const BOARD_LOOK_WORDS = { 더쿠: 'qoo', 인스티즈: 'instiz', 인티: 'instiz', 에브리타임: 'everytime', 에타: 'everytime', 블라인드: 'blind', 직장인: 'blind', 익명게시판: '', 기본: '' };
export const BOARD_COMMENT_LENGTH = 300;
/** 포스트잇 색 */
/** 스토리 배경 그림 (사진을 올리는 대신 정해진 그림) */
export const STORY_BACKDROPS = ['night', 'rain', 'dusk', 'sea', 'snow', 'cafe', 'bloom'];
/** 중고거래 상태 */
export const MARKET_STATUSES = ['selling', 'reserved', 'sold'];
/** 배달 단계 (독자가 새로고침할 때마다 한 칸씩) */
export const DELIVERY_STEPS = ['주문 접수', '조리 중', '배달 출발', '도착'];
/** 게임 방송 채팅 분위기: 웃김 / 공포 / 흥분 / 평온 (자동 군중 채팅이 이 분위기로 섞여요) */
export const LIVE_MOODS = ['fun', 'scary', 'hype', 'calm'];
export const LIVE_MOOD_WORDS = { 웃김: 'fun', 웃음: 'fun', 공포: 'scary', 무서움: 'scary', 흥분: 'hype', 열광: 'hype', 평온: 'calm', 잔잔: 'calm' };
export const GUILD_LIMITS = { items: 160, server: 40, channel: 40, nick: 20, text: 400, time: 20, reactions: 6, label: 12 };
export const LIVE_LIMITS = { items: 160, channel: 40, title: 100, game: 40, nick: 20, text: 200, scene: 300 };
/** 화면 블록에 넣을 수 있는 개수 */
/** 안내문·벽보 카드: 머리말 / 모양 (old = 바랜 종이) */
export const POSTER_LABELS = ['안내문', '벽보', '공지'];
export const POSTER_STYLES = ['clean', 'old'];

export const SCREEN_LIMITS = { comments: 60, pages: 10, notes: 12, messages: 60, slides: 6, items: 12, lines: 20, autoMs: [1000, 30000] };
/** 접힌 쪽지를 펼치는 방향 (독자가 그쪽으로 끌어야 열림) */
export const NOTE_DIRECTIONS = ['up', 'down', 'left', 'right'];
/** 비밀 잉크 도구: UV 라이트 / 특수 시약 */
export const INK_TOOLS = ['uv', 'reagent'];
/**
 * 메신저 대화방 꾸미기 (방마다). 작가는 정해진 이름만 고를 수 있어요 (CSS를 넣을 수 없게)
 *   theme 말풍선 색 / font 글꼴 / bg 방 배경 / size 글씨 크기
 *   read:false = 안 읽음 '1' 숨김, time:true = 보낸 시간 보이기, avatar:false = 프로필 동그라미 숨김
 */
export const MESSENGER_LOOK = {
  theme: ['yellow', 'green', 'blue', 'purple', 'pink', 'mono', 'dark'],
  font: ['sans', 'round', 'hand'],
  bg: ['sky', 'gray', 'white', 'dark'],
  size: ['s', 'm', 'l'],
};
/** 내 메시지의 '1'이 사라지기까지 최대 기다림 (10분) */
export const CLOCK_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
export const READ_AFTER_MAX = 600000;
/** 선택지 모양: 목록 / 2열 격자 / 큰 카드 */
export const CHOICE_STYLES = ['list', 'grid', 'card', 'call'];
/** 정답 입력 모양: 글자 / 숫자 키패드 */
export const INPUT_STYLES = ['text', 'keypad', 'lock'];
/** 잠금장치(input style 'lock')·침묵(choice.silence)에 넣을 수 있는 범위 */
export const LOCK_LIMITS = { digits: [1, 12], tries: [1, 20], hints: 5 };
export const SILENCE_LIMITS = { ms: [2000, 120000], nudges: 3 };
/** 변수 이름으로 쓸 수 없는 이름 (자바스크립트 객체를 망가뜨릴 수 있어요) */
const BAD_VAR_NAMES = new Set(['__proto__', 'constructor', 'prototype']);
/** 사진 모양: 폴라로이드 / 필름 */
export const PHOTO_STYLES = ['polaroid', 'film'];
/** 영수증 모양: 영수증 / 티켓 */
export const RECEIPT_STYLES = ['receipt', 'ticket'];
/** 작품 장르: 에디터의 '블록 추가' 메뉴에 장르에 맞는 블록이 먼저 떠요 */
export const GENRES = ['free', 'romance', 'thriller', 'horror', 'fantasy', 'daily'];
/** 수집 블록 종류: 단서 / 아이템 / 추억 / 업적 */
export const ITEM_KINDS = ['clue', 'item', 'memory', 'achievement', 'evidence', 'deduction'];
/** 증거 분류 (아이콘이 달라요) */
export const EVIDENCE_CATEGORIES = ['photo', 'document', 'object', 'record', 'testimony'];
/** 통화 줄 연출: 잡음 / 끊김 */
export const CALL_FX = ['noise', 'cut'];
/** 추리 조합 범위 */
export const DEDUCE_LIMITS = { need: [2, 6], tries: [1, 20] };
/** 문서 블록 모양: 뉴스 기사 / 수사 보고서 / 진술서 / 공고문 */
export const DOCUMENT_STYLES = ['news', 'report', 'testimony', 'notice'];
/** 게이지 모양: 하트 / 막대 / 위험 */
export const GAUGE_STYLES = ['heart', 'bar', 'danger'];
/** 연타(QTE) 범위 */
export const QTE_LIMIT = { taps: [3, 30], time: [2, 15] };
/** 책 안의 비교 이미지는 사이트에 배포한 로컬 래스터 파일만 허용합니다. */
export function compareImagePath(value) {
  const url = typeof value === 'string' ? value.trim() : '';
  return /^(?:assets|stories)\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:png|jpe?g|webp|avif)$/i.test(url) ? url : '';
}

export const CUT_STYLES = CUT_PRESETS.map(({ id }) => id);
export const TACTILE_STYLES = ['flip','impress','glass'];
export const NOTICE_STYLES = ['push', 'toast', 'widget', 'disaster', 'quest'];
export const SYSTEM_STYLES = ['status', 'alert', 'quest', 'warning'];
/** 시스템창 모양: 영롱한 유리(기본) / 게임 HUD / 레트로 RPG / 쪽지 / 메모지 / 홀로그램 / 깔끔한 카드 / 두루마리 */
export const SYSTEM_SKINS = ['glass', 'game', 'pixel', 'note', 'memo', 'hologram', 'card', 'scroll'];
/** 시스템창 색 (모양과 따로 고름) */
export const SYSTEM_TINTS = ['lavender', 'pink', 'mint', 'sky', 'peach', 'lemon', 'red', 'mono'];
/** 시스템창 띄우는 방식: 글 사이 / 화면 가운데 팝업(버튼을 눌러야 넘어감) */
export const SYSTEM_DISPLAYS = ['inline', 'popup'];
/** 가상 휴대폰 앱: 메시지 / 전화 / 메모 / 갤러리 / SNS / 음성 메모 */
export const PHONE_APPS = ['messages', 'call', 'notes', 'gallery', 'sns', 'voice'];
/** 가상 휴대폰 배경화면 */
export const PHONE_WALLPAPERS = ['night', 'dusk', 'ocean', 'rose', 'forest', 'mono'];
/** 편지 블록 모양: 편지 / 일기 / 쪽지 */
export const LETTER_STYLES = ['letter', 'diary', 'memo'];
/** 화면 연출 종류 (독자가 '연출 효과 끄기'를 켜면 전부 꺼짐) */
export const EFFECTS = [
  'shake', 'flash', 'flash-red', 'blackout', 'bigtext', 'vibrate',
  // 날씨·분위기 입자 (몇 초 동안 화면 위로 떨어짐)
  'rain', 'snow', 'petals', 'hearts', 'sparkle',
  // 화면 효과
  'glitch', 'zoom', 'whiteout', 'heartbeat', 'dizzy',
  // 4버전: 입자
  'leaves', 'fireflies', 'confetti', 'drip',
  // 4버전: 화면 효과
  'static', 'siren', 'spotlight', 'crack', 'blush', 'bloom',
  // 5버전
  'stars', 'bubbles', 'ash', 'flicker', 'quake', 'ripple', 'ink', 'rewind',
  // 운석: 글에 구멍 (그 글이 끝날 때까지 남음)
  'meteor',
  // 효과글자: 크게 나왔다가 다음 문장에서 사라지는 글자
  'sfxword',
  ...CINEMATIC_EFFECTS.map(({ id }) => id),
  ...SCENE_MODE_EFFECTS.map(({ id }) => id),
];
export const INLINE_SCREEN_EFFECTS = EFFECTS.filter((effect) => !['bigtext', 'sfxword', 'vibrate', ...SCENE_MODE_EFFECTS.map(({ id }) => id)].includes(effect));
/** 분위기: 장면이 끝날 때까지(또는 다음 분위기 블록까지) 배경이 바뀜 */
export const MOODS = ['none', 'night', 'dusk', 'rain', 'memory', 'danger', 'dreamy', 'cold', 'fog', 'warm', 'neon', 'snowy', 'deep',
  // 장소 배경 (본문 뒤에 아주 연한 그림. 다음 장소 배경이 나올 때까지 장면이 바뀌어도 유지)
  'gym', 'classroom', 'bus', 'cafe', 'corridor', 'paper'];
/** 장소 배경 8종: 체육관 / 방과 후 교실 / 비 오는 버스 / 빗속 / 심야 카페 / 밤하늘·옥상 / 어두운 복도 / 기본 종이(원래대로) */
export const PLACE_MOODS = ['gym', 'classroom', 'bus', 'rain', 'cafe', 'night', 'corridor', 'paper'];
/** 대사 종류: 보통 / 속마음 / 외침 / 속삭임 */
export const DIALOGUE_KINDS = ['say', 'thought', 'shout', 'whisper', 'phone', 'echo', 'sing'];
/** 장면 나눔 모양: 구분선 / 점 세 개 / 시간 흐름 / 챕터 제목 */
export const BREAK_STYLES = ['line', 'dots', 'time', 'chapter'];
/** 선택지 시간 제한 (초) */
export const TIME_LIMIT = { min: 3, max: 60 };
/** 작가가 고를 수 있는 테마 (임의 CSS는 받지 않음) */
export const THEMES = ['default', 'midnight', 'paper', 'spring', 'ocean', 'antique', 'neon', 'mono', 'forest', 'sunset', 'horror', 'dreamy', 'cherry', 'cyber', 'library', 'candy'];

/**
 * 글 꾸미기 (지문·대사): 정해진 값만 허용. 그 밖의 값은 조용히 버림
 *   { bold: true, italic: true, size: 'large', align: 'center', tone: 'red' }
 */
/** 지문 글자 연출: [타자] 한 글자씩 + 커서 / [피] 붉게 찍히며 흘러내림 / [창문] 김 서린 유리창 손글씨 */
export const TEXT_FX = ['type', 'blood', 'window', 'blackout', 'shake', 'big', 'small', 'swap', 'glitch', 'address'];
/** 제한 시간 범위(ms)·진행 방식·시작 방식 */
export const TIMER_LIMITS = { ms: [3000, 3600000] };
export const TIMER_MODES = ['real', 'pause'];
export const TIMER_STARTS = ['auto', 'manual'];
/** 글리치 세기 */
export const GLITCH_STRENGTHS = ['weak', 'normal', 'strong'];
/** 주파수: 범위(MHz)·허용 오차 */
export const TUNE_LIMITS = { freq: [1, 2000], tolerance: [0.05, 2] };
/** 과호흡 세기 */
export const BREATH_STRENGTHS = ['normal', 'strong'];

export const TEXT_FORMAT = {
  delivery: ['thought', 'aside'],
  size: ['small', 'large', 'xlarge'],
  align: ['center', 'right'],
  tone: ['red', 'blue', 'gold', 'gray', 'accent'],
  highlight: ['yellow', 'mint', 'lavender'],
  face: ['diary', 'archive', 'classic', 'linen', 'clean', 'roundplay', 'scribble'],
  // 메모장 파일 · 공문서: 컴퓨터에서 연 파일처럼 보이는 문단
  layout: ['quote', 'heading', 'notepad', 'official'],
  // 글자 움직임: 타자기 / 떨림 / 빛남 / 흐릿하게 나타남
  anim: ['typewriter', 'typewriterSound', 'tremble', 'glow', 'blur', 'wave', 'rainbow', 'flicker'],
};
export function cleanFormat(format) {
  if (!isObject(format)) return null;
  const out = {};
  for (const key of ['bold', 'italic', 'underline', 'strike']) {
    if (format[key] === true) out[key] = true;
  }
  for (const [key, allowed] of Object.entries(TEXT_FORMAT)) {
    if (allowed.includes(format[key])) out[key] = format[key];
  }
  return Object.keys(out).length ? out : null;
}

/**
 * 버전 올리기 함수 모음. 예: 2버전이 생기면
 *   1: (story) => { ...바꾸기...; return story; }
 * 처럼 "1버전 → 2버전" 변환을 여기에 추가합니다.
 */
const MIGRATIONS = {
  // 1 → 2: '장면 이동(goto)' 블록이 새로 생김. 예전 작품은 고칠 것이 없어서 그대로 둠.
  1: (story) => story,
  // 2 → 3: SNS·전화·편지·화면 연출 블록, 글 꾸미기, 테마가 새로 생김. 예전 작품은 그대로.
  2: (story) => story,
  // 3 → 4: 장르, 단서·조사·문서·CCTV·주사위·연타 등 장르별 블록이 새로 생김. 예전 작품은 그대로.
  3: (story) => story,
  // 4 → 5: 운명 뽑기·메일·음성·노래·사진·영수증·타임라인·투표·인용구 블록, 선택지 모양, 키패드. 예전 작품은 그대로.
  4: (story) => story,
  // 5 → 6: 가상 휴대폰 블록, 화면 가운데 팝업 시스템창(버튼), 시스템창 모양·색. 예전 작품은 그대로.
  5: (story) => story,
  // 6 → 7: 메신저·전화의 타이핑 효과(typing)와 효과음(sfx). 예전 작품은 그대로(효과 없음).
  6: (story) => story,
  // 7 → 8: 텍스트 에디터 문법 — [멈춤](pause 블록), 대화창 날짜 구분선({divider}), [망설임](hesitate), [스포](spoiler). 예전 작품은 그대로.
  7: (story) => story,
  // 8 → 9: 종이 기믹 블록 — 접힌 쪽지(note), 구겨진 종이(crumple), 비밀 잉크(ink). 예전 작품은 그대로.
  8: (story) => story,
  // 9 → 10: 게시판·포스트잇·중고거래·DM·스토리·배달 화면 블록. 예전 작품은 그대로.
  9: (story) => story,
  // 10 → 11: 지문 글자 연출 [타자]·[피]·[창문] (narration.fx). 예전 작품은 그대로.
  10: (story) => story,
  // 11 → 12: 글자 연출 [암전]·[흔들림]·[크게]·[작게]·[글자바뀜], 안내문·벽보(poster) 블록. 예전 작품은 그대로.
  11: (story) => story,
  // 14 → 15: 제한 시간(choice·input의 timer), 글리치 세기·시간(effect strength/ms), 글자 연출 glitch·address, [화면변조](rewrite), [이름바뀜](rename). 예전 작품은 그대로.
  // 13 → 14: 통화 안 선택지·잡음·끊김(call open/cont, callend), 증거(item kind evidence), 추리 조합(deduce). 예전 작품은 그대로.
  // 12 → 13: 기억(memory) 블록, 잠금장치(input style lock: 해시 정답·시도 횟수·단계 힌트), 침묵(choice.silence). 예전 작품은 그대로.
  12: (story) => story,
  13: (story) => story,
  14: (story) => story,
  // 15 → 16: 호러·방탈출 기믹 redact·tune·flashlight·jigsaw·breath. 예전 작품은 그대로.
  15: (story) => story,
  // 16 → 17: 잠금장치 다이얼 모양(input dial). 예전 작품은 그대로.
  16: (story) => story,
  // 17 → 18: 합성 효과음·폰 시계·에디토리얼 공지. 예전 작품은 그대로.
  17: (story) => story,
  18: (story) => story,
  19: (story) => story,
  // 20 → 21: 3D 종이 보드(paperboard) 블록 — 안내문·포스트잇을 한 블록으로. 예전 작품은 그대로.
  20: (story) => story,
  // 21 → 22: 여권 도장(passport) 블록. 예전 작품은 그대로.
  21: (story) => story,
  // 22 → 23: X 타임라인(twitter_x) 커뮤 블록. 예전 작품은 그대로.
  22: (story) => story,
  // 23 → 24: 퀘스트 알림 양식(홀로그램·영화·웹툰)과 목표·보상·제한·실패 칸, 창 안 버튼. 예전 작품은 그대로.
  23: (story) => story,
  // 24 → 25: 재난문자 양식 '경보'(화면 전체)와 종류, 장면 전환 '타이틀'. 예전 작품은 그대로.
  24: (story) => story,
};

import { readTapScore } from './tapscore.js';
import { MATCH_CLOCK_ACTIONS, MATCH_FINAL_SECONDS, matchClockMs, formatMatchClock, linkMatchClock } from './matchclock.js';

const COLOR = /^#[0-9a-fA-F]{3,8}$/;
const DEFAULT_COLOR = '#8a8a9a';

export function prepareStory(raw) {
  const errors = [];
  const warnings = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { story: null, errors: ['작품 파일이 비어 있거나 올바른 JSON이 아니에요.'], warnings };
  }
  let story = JSON.parse(JSON.stringify(raw));

  // ── 1. 버전 확인 ──
  let version = story.schemaVersion;
  if (version === undefined) {
    warnings.push('schemaVersion이 없어서 1로 간주했어요.');
    version = 1;
  }
  if (!Number.isInteger(version) || version < 1) {
    return { story: null, errors: ['schemaVersion은 1 이상의 정수여야 해요.'], warnings };
  }
  if (version > CURRENT_SCHEMA_VERSION) {
    warnings.push(`이 작품은 더 새로운 버전(${version})용이에요. 일부 연출이 보이지 않을 수 있어요.`);
  }
  while (version < CURRENT_SCHEMA_VERSION) {
    const migrate = MIGRATIONS[version];
    if (!migrate) {
      return { story: null, errors: [`${version}버전 작품을 변환하는 방법이 없어요.`], warnings };
    }
    story = migrate(story);
    version += 1;
  }
  story.schemaVersion = version;

  // ── 2. 기본값 채우기 ──
  const meta = isObject(story.meta) ? story.meta : {};
  story.meta = {
    ...meta,
    id: String(meta.id ?? 'story').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60) || 'story',
    title: String(meta.title ?? '제목 없음'),
    author: String(meta.author ?? ''),
    summary: String(meta.summary ?? ''),
    warnings: Array.isArray(meta.warnings) ? meta.warnings.map(String) : [],
    hasSound: Boolean(meta.hasSound || meta.backgroundSound === 'rain'),
    theme: THEMES.includes(meta.theme) ? meta.theme : 'default',
    genre: GENRES.includes(meta.genre) ? meta.genre : 'free',
  };
  if (story.meta.backgroundSound !== 'rain') delete story.meta.backgroundSound;
  const ambient = cleanAmbient(meta.ambient);
  if (ambient) story.meta.ambient = ambient;
  else delete story.meta.ambient;
  const stage = cleanStage(meta.stage);
  if (stage) story.meta.stage = stage;
  else delete story.meta.stage;
  const afterword = cleanAfterword(meta.afterword);
  if (afterword) story.meta.afterword = afterword;
  else delete story.meta.afterword;
  if (!Object.hasOwn(SPEECH_STYLES, String(meta.speech))) delete story.meta.speech;
  if (meta.theme && !THEMES.includes(meta.theme)) warnings.push(`테마 "${meta.theme}"는 없어서 기본 테마를 썼어요.`);

  story.characters = isObject(story.characters) ? story.characters : {};
  for (const [id, ch] of Object.entries(story.characters)) {
    const c = isObject(ch) ? ch : {};
    if (c.color && !COLOR.test(c.color)) warnings.push(`캐릭터 "${id}"의 색 "${c.color}"는 #RRGGBB 형식이 아니에요.`);
    story.characters[id] = {
      ...c,
      name: String(c.name || id),
      messengerName: String(c.messengerName || c.name || id),
      color: COLOR.test(c.color ?? '') ? c.color : DEFAULT_COLOR,
    };
    if (typeof c.avatarAsset !== 'string' || !IMAGE_ID.test(c.avatarAsset)) delete story.characters[id].avatarAsset;
  }

  story.variables = isObject(story.variables) ? story.variables : {};
  for (const name of Object.keys(story.variables)) {
    if (BAD_VAR_NAMES.has(name)) {
      warnings.push(`변수 이름 "${name}"은 쓸 수 없어서 지웠어요.`);
      delete story.variables[name];
    }
  }
  for (const [name, v] of Object.entries(story.variables)) {
    if (!isObject(v) || (v.type !== 'number' && v.type !== 'flag')) {
      warnings.push(`변수 "${name}"의 type은 "number" 또는 "flag"여야 해요.`);
      story.variables[name] = { type: 'number', initial: 0 };
    }
  }

  story.reader = isObject(story.reader) ? story.reader : {};
  story.reader.fields = isObject(story.reader.fields) ? story.reader.fields : {};
  story.endings = isObject(story.endings) ? story.endings : {};
  story.scenes = isObject(story.scenes) ? story.scenes : {};
  for (const [id, scene] of Object.entries(story.scenes)) {
    const s = isObject(scene) ? scene : {};
    const blocks = Array.isArray(s.blocks) ? s.blocks.filter(isObject) : [];
    for (const b of blocks) {
      if (b.withPrevious !== true) delete b.withPrevious;
      if (b.screenFx !== undefined && !(b.type === 'narration'
        ? INLINE_SCREEN_EFFECTS.includes(b.screenFx)
        : CINEMATIC_BLOCKS.includes(b.type) && cinematicEffect(b.screenFx))) delete b.screenFx;
      if (b.blackoutHoldMs !== undefined) {
        const hold = blackoutHold(b.blackoutHoldMs);
        if (hold !== null && ((b.type === 'effect' && b.effect === 'blackout') ||
            (b.type === 'narration' && (b.fx === 'blackout' || b.screenFx === 'blackout')))) b.blackoutHoldMs = hold;
        else delete b.blackoutHoldMs;
      }
      // 작가가 정한 연출 색·길이: 맞는 자리에만, 정해진 모양으로만 남김
      const cinematicHere = cinematicEffect(b.type === 'effect' ? b.effect : b.screenFx);
      const blackoutHere = (b.type === 'effect' && b.effect === 'blackout') || (b.type === 'narration' && (b.fx === 'blackout' || b.screenFx === 'blackout'));
      const fxHere = screenFx(b.type === 'effect' ? b.effect : b.type === 'narration' ? b.screenFx : null);
      const particleHere = fxHere?.kind === 'particle';
      for (const [key, check, ok] of [
        ['screenColor', fxColor, (cinematicHere && cinematicHere.id !== 'cctv-skip') || fxHere?.color],
        ['screenMs', fxMs, cinematicHere || fxHere?.ms],
        ['screenGlyph', fxGlyph, particleHere], ['screenAmount', fxAmount, particleHere], ['screenScale', fxScale, particleHere || fxHere?.scale],
        ['screenStrength', (v) => { const n = fxStrength(v); return n === null ? null : Math.min(n, cinematicHere ? 1 : fxStrengthMax(fxHere)); }, cinematicHere || fxStrengthMax(fxHere) > 0],
        ['blackoutColor', fxColor, blackoutHere]]) {
        if (b[key] === undefined) continue;
        const value = ok ? check(b[key]) : null;
        if (value === null) delete b[key]; else b[key] = value;
      }
      if (b.type === 'choice' && b.timeLimit !== undefined) {
        const t = Number(b.timeLimit);
        if (Number.isFinite(t) && t > 0) b.timeLimit = Math.min(TIME_LIMIT.max, Math.max(TIME_LIMIT.min, Math.round(t)));
        else delete b.timeLimit;
      }
      // 숫자 칸은 정해진 범위로 맞춤
      if (b.type === 'dice') b.chance = clampInt(b.chance, 1, 99, 50);
      if (b.type === 'tapscore') {
        const points = readTapScore(b);
        if (b.action === 'start' && points) Object.assign(b, points);
        else if (b.action === 'end') for (const key of ['home', 'away', 'target', 'label']) delete b[key];
        else errors.push(`장면 "${id}"의 상단 점수판은 0~99 사이의 시작 점수와 더 높은 목표 점수가 필요해요.`);
      }
      if (b.type === 'matchclock') {
        if (!MATCH_CLOCK_ACTIONS.includes(b.action)) {
          errors.push(`장면 "${id}"의 경기시계 동작은 start, set, end 중 하나여야 해요.`);
          continue;
        }
        if (b.action !== 'end') {
          const ms = matchClockMs(b.time);
          if (ms === null) errors.push(`장면 "${id}"의 경기시계는 00:18.4처럼 시간을 적어 주세요.`);
          else b.time = formatMatchClock(ms);
        } else delete b.time;
        if (b.action === 'start') b.label = str(b.label, 24).trim() || '경기';
        else delete b.label;
      }
      if (b.type === 'qte') {
        b.taps = clampInt(b.taps, ...QTE_LIMIT.taps, 10);
        b.time = clampInt(b.time, ...(b.matchClock === true ? MATCH_FINAL_SECONDS : QTE_LIMIT.time), 5);
      }
      if (b.type === 'choice' && b.style !== undefined && !CHOICE_STYLES.includes(b.style)) delete b.style;
      if (b.type === 'input' && b.style !== undefined && !INPUT_STYLES.includes(b.style)) delete b.style;
      if (b.type === 'receipt') cleanTicketColors(b);
      if (b.type === 'input') normalizeLock(b);
      if (b.type === 'dialogue' && b.presentation !== 'face') delete b.presentation;
      if (b.type === 'choice' && b.silence !== undefined) normalizeSilence(b);
      if (b.type === 'memory' && !Array.isArray(b.effects)) b.effects = [];
      if (b.type === 'call') normalizeCall(b);
      if (b.type === 'callend') { if (b.cut !== true) delete b.cut; }
      if (b.type === 'item') normalizeItem(b);
      if (b.type === 'deduce') normalizeDeduce(b);
      if (b.type === 'vaultPuzzle') normalizeVaultPuzzle(b);
      if ((b.type === 'choice' || b.type === 'input') && b.timer !== undefined) normalizeTimer(b);
      if (!linkMatchClock(b)) delete b.matchClock;
      if (b.type === 'effect') {
        if (b.strength !== undefined && !GLITCH_STRENGTHS.includes(b.strength)) delete b.strength;
        if (b.effect === 'sfxword') { b.text = sfxWordText(b.text); b.word = cleanSfxWord(b.word); } else delete b.word;
        if (b.ms !== undefined) b.ms = clampInt(b.ms, 300, 5000, 1000); // 너무 오래 깜빡이지 않게 5초까지
      }
      if (['redact', 'tune', 'flashlight', 'jigsaw', 'breath'].includes(b.type)) normalizeHorror(b);
      if (b.type === 'rewrite') { b.from = str(b.from, 1000); b.to = str(b.to, 1000); }
      if (b.type === 'rename') { b.from = str(b.from, 40); b.to = str(b.to, 40); b.ms = clampInt(b.ms, 800, 6000, 2500); }
      if (b.type === 'cut') {
        if (!CUT_STYLES.includes(b.style)) b.style = 'quiet';
        normalizeCutCard(b);
        normalizePaint(b);
      }
      if (b.type === 'tactile') {
        if (!TACTILE_STYLES.includes(b.style)) b.style = 'flip';
        b.front = str(b.front, 240);
        b.back = str(b.back, 400);
      }
      if (b.type === 'courtCall') {
        b.style = b.style === 'end' ? 'end' : 'timeout';
        b.text = str(b.text, 300);
      }
      if (SPORT_BLOCKS.includes(b.type)) normalizeSport(b);
      if (['receive', 'highfive', 'cheer'].includes(b.type)) story.meta.hasSound = true;
      if (b.type === 'courtTaping') {
        if (!Object.hasOwn(TAPING_TARGETS, b.target)) b.target = 'wrist';
        b.text = str(b.text, 300);
      }
      if (b.type === 'album') {
        b.title = str(b.title, ALBUM_LIMITS.title).trim();
        b.photos = (Array.isArray(b.photos) ? b.photos : []).filter(isObject).slice(0, ALBUM_LIMITS.photos).map((photo) => {
          const out = { text: str(photo.text, ALBUM_LIMITS.text).trim() };
          if (typeof photo.asset === 'string' && IMAGE_ID.test(photo.asset)) out.asset = photo.asset;
          return out;
        }).filter((photo) => photo.asset || photo.text);
        if (b.last !== undefined) b.last = str(b.last, ALBUM_LIMITS.last).trim();
        if (!b.last) delete b.last;
        if (!b.title) delete b.title;
      }
      if (b.type === 'desktop') cleanDesktop(b);
      if (b.type === 'deposit') cleanDeposit(b);
      if (b.type === 'link') {
        b.label = str(b.label, LINK_LABEL_MAX).trim() || '이동하기';
        const href = sitePageLink(b.href);
        if (href) b.href = href;
        else delete b.href;
      }
      if (b.type === 'teary') {
        b.text = str(b.text, 300);
        b.blinks = clampInt(b.blinks, TEARY_BLINKS[0], TEARY_BLINKS[1], 2);
      }
      if (b.type === 'journal') {
        b.book = str(b.book, JOURNAL_LIMITS.book).trim() || '일지';
        b.text = str(b.text, JOURNAL_LIMITS.text);
        if (b.date !== undefined) b.date = str(b.date, JOURNAL_LIMITS.date);
        if (!b.date) delete b.date;
        if (!JOURNAL_FLIPS.includes(b.flip)) b.flip = 'left';
        if (b.tears !== undefined) {
          b.tears = clampInt(b.tears, 0, JOURNAL_LIMITS.tears, 0);
          if (!b.tears) delete b.tears;
        }
        if (b.doodles !== undefined) {
          b.doodles = (Array.isArray(b.doodles) ? b.doodles : []).filter(isObject).slice(0, JOURNAL_LIMITS.doodles)
            .map((d) => ({ hand: JOURNAL_HANDS.includes(d.hand) ? d.hand : 'loose', text: str(d.text, JOURNAL_LIMITS.doodle).trim() }))
            .filter((d) => d.text);
          if (!b.doodles.length) delete b.doodles;
        }
        story.meta.hasSound = true;
      }
      if (b.type === 'managerNote') {
        b.title = str(b.title, 60);
        b.pages = (Array.isArray(b.pages) ? b.pages : []).slice(0, COURT_PAGE_LIMIT)
          .map((page) => str(page, COURT_NOTE_LIMIT)).filter((page) => page.trim());
      }
      if (b.type === 'scoreboard' && b.targetHome !== undefined) {
        b.homeName = str(b.homeName, 24).trim() || '우리 팀';
        b.awayName = str(b.awayName, 24).trim() || '상대 팀';
        b.home = clampInt(b.home, 0, 98, 0);
        b.away = clampInt(b.away, 0, 99, 0);
        b.targetHome = clampInt(b.targetHome, b.home + 1, 99, b.home + 1);
        delete b.scores;
        story.meta.hasSound = true;
      } else if (b.type === 'scoreboard') {
        b.home = str(b.home, 24).trim();
        b.away = str(b.away, 24).trim();
        b.scores = (Array.isArray(b.scores) ? b.scores : []).slice(0, COURT_PAGE_LIMIT)
          .map(courtScoreFrame).filter(Boolean);
        if (b.auto !== undefined) b.auto = clampInt(b.auto, 600, 5000, 1600);
      }
      if (b.type === 'scoreboard') {
        const colors = courtColors(b.colors);
        if (colors) b.colors = colors; else delete b.colors;
      }
      if (b.type === 'receiptWait') {
        b.text = str(b.text, 260);
        b.ms = clampInt(b.ms, 1000, 8000, 3000);
      }
      if (b.type === 'imageScene') {
        if (!IMAGE_STYLES.includes(b.style)) b.style = 'plain';
        b.asset = typeof b.asset === 'string' && IMAGE_ID.test(b.asset) ? b.asset : '';
        b.text = str(b.text, 240);
      }
      if (b.type === 'music' && ('youtubeUrl' in b || 'startSec' in b || 'endSec' in b)) {
        const clip = youtubeClip(b.youtubeUrl, b.startSec, b.endSec);
        if (clip) {
          b.youtubeUrl = b.youtubeUrl.trim();
          b.startSec = clip.startSec;
          b.endSec = clip.endSec;
        } else {
          delete b.youtubeUrl;
          delete b.startSec;
          delete b.endSec;
        }
      }
      if (b.type === 'crumple') story.meta.hasSound = true;
      if (b.type === 'ambient') {
        b.mode = b.mode === 'rain' ? 'rain' : 'cut';
        if (b.mode === 'rain') story.meta.hasSound = true;
      }
      if (b.type === 'echo') b.text = str(b.text, 180);
      if (b.type === 'compare') {
        for (const key of ['before', 'after', 'clue']) b[key] = str(b[key], 400);
        for (const key of ['title', 'beforeLabel', 'afterLabel']) if (b[key] !== undefined) b[key] = str(b[key], 45);
        for (const key of ['beforeImage', 'afterImage']) {
          const id = b[key];
          const path = typeof id === 'string' && IMAGE_ID.test(id) ? id : compareImagePath(id);
          if (path) b[key] = path;
          else delete b[key];
        }
      }
      if (b.type === 'notice') {
        if (!NOTICE_STYLES.includes(b.style)) b.style = 'toast';
        b.text = str(b.text, 4000);
        const label = str(b.label, 100).trim();
        if (label) b.label = label;
        else delete b.label;
        normalizeQuestNotice(b);
        normalizeDisasterAlert(b);
        normalizePaint(b);
      }
      if (b.type === 'system') { // 모양·색은 정해진 이름만 (작가가 CSS를 넣을 수 없게)
        if (b.skin !== undefined && !SYSTEM_SKINS.includes(b.skin)) delete b.skin;
        if (b.tint !== undefined && !SYSTEM_TINTS.includes(b.tint)) delete b.tint;
        if (b.display !== undefined && !SYSTEM_DISPLAYS.includes(b.display)) delete b.display;
        if (!['basic', 'warning'].includes(b.notice)) delete b.notice;
        // 기존 원고의 시스템/경고 팝업도 연결. 블록 에디터에서 모양/색을 골랐다면 보존.
        if (b.display === 'popup' && !b.notice && !b.skin && !b.tint && [undefined, 'alert', 'warning'].includes(b.style)) {
          b.notice = b.style === 'warning' ? 'warning' : 'basic';
        }
        if (b.buttons !== undefined) b.buttons = (Array.isArray(b.buttons) ? b.buttons : []).filter(isObject).slice(0, 4);
        normalizePaint(b);
      }
      if (b.type === 'pause') b.ms = clampInt(b.ms, 100, 3000, 800);
      if (b.type === 'note' && !NOTE_DIRECTIONS.includes(b.direction)) b.direction = 'right';
      if (b.type === 'ink' && !INK_TOOLS.includes(b.tool)) b.tool = 'uv';
      if (SCREEN_TYPES.includes(b.type)) normalizeScreen(b);
      if (b.type === 'messenger' || b.type === 'call') { // 켜기/끄기 값만 (true일 때만 남김)
        for (const key of ['typing', 'sfx']) if (b[key] !== true) delete b[key];
        if (b.type === 'messenger') { normalizeMessengerLook(b); normalizeMessengerExtensions(b); }
        if (b.type === 'messenger' && Array.isArray(b.messages)) { // 말풍선 대기 시간 [N초 뒤] = 0.1~60초
          for (const m of b.messages) {
            if (!m || typeof m !== 'object') continue;
            if (m.delay !== undefined) m.delay = clampInt(m.delay, 100, 60000, 1000);
            if (m.typingDuration !== undefined) {
              const v = m.typingDuration;
              if (typeof m.text !== 'string' || typeof v !== 'number' || !Number.isFinite(v)) delete m.typingDuration;
              else m.typingDuration = clampInt(v, 100, 8000, 1200);
            }
          }
        }
        if (b.sfx) story.meta.hasSound = true; // 효과음이 있으면 시작 전에 '소리 안내'
      }
      if (b.type !== 'messenger' && b.type !== 'call' && b.sfx !== undefined) {
        const effect = typeof b.sfx === 'string' ? resolveSoundEffect(b.sfx) : null;
        if (effect) { b.sfx = effect; story.meta.hasSound = true; }
        else delete b.sfx;
      }
      if (typeof b.sfx !== 'string' || ![2, 3].includes(b.sfxRepeat)) delete b.sfxRepeat;
      if (b.type === 'clock') {
        const time = str(b.time, 30).trim();
        b.time = CLOCK_TIME.test(time) ? time : '–:–';
        for (const key of ['date', 'status']) {
          const value = str(b[key], 40).trim();
          if (value) b[key] = value;
          else delete b[key];
        }
      }
      if (b.type === 'phone') {
        if (b.wallpaper !== undefined && !PHONE_WALLPAPERS.includes(b.wallpaper)) delete b.wallpaper;
        // 모양: 'flip' = 폴더폰 (없으면 스마트폰)
        if (b.model !== undefined && b.model !== 'flip') delete b.model;
        if (b.arrivals !== undefined) {
          const arrivals=b.model === 'flip' ? [] : cleanPhoneArrivals(b.arrivals);
          if (arrivals.length) b.arrivals=arrivals;
          else delete b.arrivals;
        }
        if (b.chatRoom !== undefined) {
          const name=b.model === 'flip' ? '' : str(b.chatRoom,PHONE_ARRIVAL_LIMITS.room).trim();
          if(name)b.chatRoom=name;
          else delete b.chatRoom;
        }
        b.apps = (Array.isArray(b.apps) ? b.apps : []).filter((a) => isObject(a) && PHONE_APPS.includes(a.app)).slice(0, 8);
        for (const a of b.apps) if (a.badge !== undefined) a.badge = clampInt(a.badge, 0, 99, 0);
        if (b.lock !== undefined && !isObject(b.lock)) delete b.lock;
        if (b.lock) {
          const max = phoneAttemptLimit(b.lock.maxTries);
          if (max) b.lock.maxTries = max;
          else delete b.lock.maxTries;
          const hints = cleanPhoneHints(b.lock.hints);
          if (hints.length) b.lock.hints = hints;
          else delete b.lock.hints;
          if (typeof b.lock.failGoto !== 'string' || !b.lock.failGoto.trim()) delete b.lock.failGoto;
        }
      }
      if (b.type === 'random' && Array.isArray(b.options)) for (const o of b.options) if (isObject(o)) o.weight = clampInt(o.weight ?? 1, 1, 100, 1);
      if (b.type === 'poll' && Array.isArray(b.options)) for (const o of b.options) if (isObject(o)) o.percent = clampInt(o.percent ?? 0, 0, 100, 0);
      if (b.type === 'gauge' && b.max !== undefined) b.max = clampInt(b.max, 1, 100000, 100);
      if (b.type === 'narration' && b.fx !== undefined && !TEXT_FX.includes(b.fx)) delete b.fx;
      // 메모장·공문서 문단의 제목 (그 모양일 때만)
      if (b.docTitle !== undefined) {
        const docTitle = b.type === 'narration' && ['notepad', 'official'].includes(b.format?.layout) ? str(b.docTitle, DOC_TITLE_MAX).trim() : '';
        if (docTitle) b.docTitle = docTitle;
        else delete b.docTitle;
      }
      // [글자바뀜]: 바뀔 문장 (없으면 그냥 지문)
      if (b.type === 'narration' && b.fx === 'swap') b.after = str(b.after, 1000);
      else if (b.type === 'narration') delete b.after;
      if (b.type === 'narration' && !(b.fx === 'glitch' && GLITCH_STRENGTHS.includes(b.strength))) delete b.strength;
      if (b.box !== undefined) {
        const box = b.type === 'narration' ? cleanNarrationBox(b.box) : undefined;
        if (box) b.box = box;
        else delete b.box;
      }
      if (b.who !== undefined) {
        const who = b.type === 'narration' ? cleanSpeaker(b.who) : '';
        if (who) b.who = who;
        else delete b.who;
      }
      if (b.over !== true || !['narration', 'dialogue'].includes(b.type)) delete b.over;
      // 글 꾸미기: 허용된 값만 남김 (작가가 CSS를 넣을 수 없게)
      if (b.textSpans !== undefined) {
        const spans = ['narration', 'dialogue'].includes(b.type) ? cleanTextSpans(b.text, b.textSpans) : [];
        if (spans.length) b.textSpans = spans;
        else delete b.textSpans;
      }
      const format = cleanFormat(b.format);
      if (format) b.format = format;
      else delete b.format;
    }
    story.scenes[id] = { ...s, blocks };
  }

  // ── 3. 검사 ──
  const photos = normalizeStoryImages(story, story.assets, (message) => warnings.push(message));
  if (Object.keys(photos).length) story.assets = photos;
  else delete story.assets;
  if (Object.keys(story.scenes).length === 0) errors.push('장면(scenes)이 하나도 없어요.');
  if (!story.scenes[story.start]) errors.push(`시작 장면 "${story.start}"을(를) 찾을 수 없어요.`);

  const checkVars = (cond, where) => {
    for (const name of variablesInCondition(cond)) {
      if (!story.variables[name]) warnings.push(`${where}: 조건에 쓴 변수 "${name}"이(가) variables에 없어요.`);
    }
  };

  for (const [id, scene] of Object.entries(story.scenes)) {
    if (scene.next && !story.scenes[scene.next]) warnings.push(`장면 "${id}"의 next "${scene.next}"이(가) 없는 장면이에요.`);
    scene.blocks.forEach((block, i) => {
      const where = `장면 "${id}" ${i + 1}번째 블록`;
      if (!BLOCK_TYPES.includes(block.type)) {
        warnings.push(`${where}: "${block.type}" 블록은 이 버전에서 지원하지 않아 건너뛰어요.`);
      }
      checkVars(block.if, where);
      if (block.type === 'dialogue' && block.character !== 'me' && !story.characters[block.character]) {
        warnings.push(`${where}: 캐릭터 "${block.character}"이(가) characters에 없어요.`);
      }
      if (block.type === 'goto') {
        if (!block.scene) warnings.push(`${where}: 장면 이동 블록에 가는 곳이 비어 있어요.`);
        else if (!story.scenes[block.scene]) warnings.push(`${where}: 가는 곳 "${block.scene}"이(가) 없는 장면이에요.`);
      }
      if (block.type === 'ending' && !story.endings[block.endingId]) {
        warnings.push(`${where}: 엔딩 "${block.endingId}"이(가) endings에 없어요.`);
      }
      if ((block.type === 'story' || block.type === 'live') && block.poll) {
        for (const opt of block.poll.options) for (const eff of opt.effects ?? []) {
          const name = eff?.set ?? eff?.add;
          if (!story.variables[name]) warnings.push(`${where} 투표: 바꾸려는 변수 "${name}"이(가) variables에 없어요.`);
        }
      }
      if (['choice', 'random', 'system', 'mvpnote', 'notice'].includes(block.type)) {
        const list = ['system', 'notice'].includes(block.type) ? block.buttons : block.options;
        (Array.isArray(list) ? list : []).forEach((opt, j) => {
          const w = `${where} ${j + 1}번 ${['system', 'notice'].includes(block.type) ? '버튼' : '선택지'}`;
          if (opt.goto && !story.scenes[opt.goto]) warnings.push(`${w}: 가는 곳 "${opt.goto}"이(가) 없는 장면이에요.`);
          checkVars(opt.if, w);
          for (const eff of Array.isArray(opt.effects) ? opt.effects : []) {
            const name = eff?.set ?? eff?.add;
            if (!story.variables[name]) warnings.push(`${w}: 바꾸려는 변수 "${name}"이(가) variables에 없어요.`);
          }
        });
      }
      const speakers = [];
      if (block.type === 'call') speakers.push(block.from, ...(Array.isArray(block.lines) ? block.lines.map((l) => l?.from) : []));
      if (block.type === 'sns') speakers.push(...[block.from, ...(Array.isArray(block.replies) ? block.replies.map((r) => r?.from) : [])].filter(Boolean));
      for (const who of speakers) {
        if (who && who !== 'me' && !story.characters[who]) warnings.push(`${where}: 캐릭터 "${who}"이(가) characters에 없어요.`);
      }
      if (block.type === 'call' && block.decline) {
        if (block.decline.goto && !story.scenes[block.decline.goto]) warnings.push(`${where} 거절: 가는 곳 "${block.decline.goto}"이(가) 없는 장면이에요.`);
        for (const eff of Array.isArray(block.decline.effects) ? block.decline.effects : []) {
          const name = eff?.set ?? eff?.add;
          if (!story.variables[name]) warnings.push(`${where} 거절: 바꾸려는 변수 "${name}"이(가) variables에 없어요.`);
        }
      }
      if (block.timer) {
        for (const k of ['goto', 'done']) if (block.timer[k] && !story.scenes[block.timer[k]]) warnings.push(`${where} 제한 시간: 가는 곳 "${block.timer[k]}"이(가) 없는 장면이에요.`);
        for (const eff of [...block.timer.effects, ...block.timer.doneEffects]) {
          const name = eff?.set ?? eff?.add;
          if (!story.variables[name]) warnings.push(`${where} 제한 시간: 바꾸려는 변수 "${name}"이(가) variables에 없어요.`);
        }
      }
      if (block.type === 'choice' && block.silence) {
        if (block.silence.goto && !story.scenes[block.silence.goto]) warnings.push(`${where} 침묵: 가는 곳 "${block.silence.goto}"이(가) 없는 장면이에요.`);
        for (const eff of block.silence.effects) {
          const name = eff?.set ?? eff?.add;
          if (!story.variables[name]) warnings.push(`${where} 침묵: 바꾸려는 변수 "${name}"이(가) variables에 없어요.`);
        }
      }
      for (const [k, label] of [['correct', '성공'], ['tabooGo', '금기'], ['redact', '']]) {
        const br = k === 'redact' ? (block.type === 'redact' ? { effects: block.effects } : null) : (['tune', 'flashlight', 'jigsaw'].includes(block.type) ? block[k] : null);
        if (!br) continue;
        if (br.goto && !story.scenes[br.goto]) warnings.push(`${where} ${label}: 가는 곳 "${br.goto}"이(가) 없는 장면이에요.`);
        for (const eff of br.effects ?? []) {
          const name = eff?.set ?? eff?.add;
          if (!story.variables[name]) warnings.push(`${where}: 바꾸려는 변수 "${name}"이(가) variables에 없어요.`);
        }
      }
      if (block.type === 'memory') {
        for (const eff of block.effects) {
          const name = eff?.set ?? eff?.add;
          if (!story.variables[name]) warnings.push(`${where} 기억: 바꾸려는 변수 "${name}"이(가) variables에 없어요.`);
        }
      }
      if (block.type === 'vaultPuzzle') {
        if (!block.data) errors.push(`${where}: 금고 퍼즐의 설정을 확인해 주세요.`);
        if (block.success?.goto && !Object.hasOwn(story.scenes,block.success.goto)) errors.push(`${where}: 퍼즐 성공 후 이동할 장면이 없어요.`);
        for (const eff of block.success?.effects ?? []) {
          const name = eff.set ?? eff.add;
          if (!Object.hasOwn(story.variables,name)) warnings.push(`${where}: 퍼즐이 바꾸는 변수 "${name}"을(를) 먼저 정의해 주세요.`);
        }
      }
      if (block.type === 'deduce') {
        const all = evidenceList(story).map((e) => e.name);
        for (const n of block.need) if (!all.includes(n)) warnings.push(`${where} 추리: 증거 "${n}"을(를) 모으는 곳이 없어요.`);
        if (block.need.length < DEDUCE_LIMITS.need[0]) warnings.push(`${where} 추리: 필요한 증거를 2개 이상 정해 주세요.`);
        for (const k of ['correct', 'wrong']) {
          if (block[k]?.goto && !story.scenes[block[k].goto]) warnings.push(`${where} 추리: 가는 곳 "${block[k].goto}"이(가) 없는 장면이에요.`);
          for (const eff of block[k]?.effects ?? []) {
            const name = eff?.set ?? eff?.add;
            if (!story.variables[name]) warnings.push(`${where} 추리: 바꾸려는 변수 "${name}"이(가) variables에 없어요.`);
          }
        }
      }
      if (block.type === 'phone' && block.lock?.failGoto) {
        const target = block.lock.failGoto;
        if (!Object.hasOwn(story.scenes, target)) warnings.push(`${where} 휴대폰 실패: 장면 "${target}"이(가) 없어서 현재 장면을 계속해요.`);
        if (!block.lock.maxTries) warnings.push(`${where} 휴대폰 실패 장면을 쓰려면 최대 시도 횟수를 정해 주세요.`);
      }
      if (block.type === 'input' && block.triesVar && !story.variables[block.triesVar]) warnings.push(`${where}: 오답 횟수를 적을 변수 "${block.triesVar}"이(가) variables에 없어요.`);
      if (block.type === 'effect' && !EFFECTS.includes(block.effect)) warnings.push(`${where}: 연출 "${block.effect}"는 없어서 건너뛰어요.`);
      if (block.type === 'stage') {
        const cue = cleanStageCue(block);
        for (const key of ['y', 'home', 'image', 'place', 'reset', 'dim', 'blur']) delete block[key];
        Object.assign(block, cue);
      }
      if (block.type === 'mood' && !MOODS.includes(block.mood)) warnings.push(`${where}: 분위기 "${block.mood}"는 없어서 건너뛰어요.`);
      const sportBranches = outcomeKeys(block.type).map((key) => [key, SPORT_OUTCOMES[key]]);
      const branches = sportBranches.length ? sportBranches : { input: [['correct', '정답'], ['wrong', '오답']], dice: [['success', '성공'], ['fail', '실패']], qte: [['success', '성공'], ['fail', '실패']] }[block.type];
      if (block.type === 'item' || block.type === 'investigate' || block.type === 'phone' || block.type === 'desktop' || block.type === 'ink' || block.type === 'highfive') {
        const effects = ['item', 'ink', 'highfive'].includes(block.type) ? block.effects
          : block.type === 'phone' ? block.apps.flatMap((a) => (Array.isArray(a.effects) ? a.effects : []))
            : block.type === 'desktop' ? block.files.flatMap((f) => (Array.isArray(f.effects) ? f.effects : []))
            : (Array.isArray(block.spots) ? block.spots.flatMap((s) => s?.effects ?? []) : []);
        for (const eff of Array.isArray(effects) ? effects : []) {
          const name = eff?.set ?? eff?.add;
          if (!story.variables[name]) warnings.push(`${where}: 바꾸려는 변수 "${name}"이(가) variables에 없어요.`);
        }
      }
      if (block.type === 'gauge' && !story.variables[block.var]) warnings.push(`${where}: 게이지로 보여 줄 변수 "${block.var}"이(가) variables에 없어요.`);
      if (block.type === 'profile' && block.character && block.character !== 'me' && !story.characters[block.character]) warnings.push(`${where}: 캐릭터 "${block.character}"이(가) characters에 없어요.`);
      if (branches) {
        for (const [key, label] of branches) {
          const branch = block[key];
          if (!branch) continue;
          if (branch.goto && !Object.hasOwn(story.scenes, branch.goto)) warnings.push(`${where} ${label}: 가는 곳 "${branch.goto}"이(가) 없는 장면이에요.`);
          for (const eff of Array.isArray(branch.effects) ? branch.effects : []) {
            const name = eff?.set ?? eff?.add;
            if (!story.variables[name]) warnings.push(`${where} ${label}: 바꾸려는 변수 "${name}"이(가) variables에 없어요.`);
          }
        }
      }
      if (block.type === 'messenger') {
        for (const m of Array.isArray(block.messages) ? block.messages : []) {
          if (m?.divider !== undefined || m?.readAll === true) continue; // 카톡 제어 줄
          if (m.from !== 'me' && !story.characters[m.from]) warnings.push(`${where}: 메신저 보낸 사람 "${m.from}"이(가) characters에 없어요.`);
        }
      }
    });
  }

  return { story: errors.length ? null : story, errors, warnings };
}

const SCREEN_TYPES = ['board', 'postit', 'market', 'dm', 'story', 'delivery', 'poster', 'live', 'guild', 'paperboard', 'discord_voice', 'passport', 'twitter_x', 'document_sheet', 'story_vn'];
/** 글 칸: 문자열로, 길이 제한 */
const str = (v, max = 2000) => (v === undefined || v === null ? '' : String(v).slice(0, max));
/** 화면 블록: 정해진 칸·값만 남김 (작가가 CSS·HTML을 넣을 수 없게, 글은 글자로만) */
/** 잠금장치: 정해진 칸만 남기고 범위 맞추기 (정답은 해시만) */
function normalizeLock(b) {
  if (b.answerHashes !== undefined) {
    b.answerHashes = (Array.isArray(b.answerHashes) ? b.answerHashes : []).filter((h) => typeof h === 'string' && /^[0-9a-z]{1,40}$/.test(h)).slice(0, 10);
  }
  if (b.digits !== undefined) b.digits = clampInt(b.digits, ...LOCK_LIMITS.digits, 4);
  if (b.maxTries !== undefined) b.maxTries = clampInt(b.maxTries, ...LOCK_LIMITS.tries, 3);
  if (b.hints !== undefined) b.hints = (Array.isArray(b.hints) ? b.hints : []).filter((h) => typeof h === 'string').slice(0, LOCK_LIMITS.hints).map((h) => h.slice(0, 200));
  for (const k of ['keypad', 'mask', 'dial']) if (b[k] !== undefined && b[k] !== true) delete b[k];
  if (b.dial && !(b.digits >= 1)) delete b.dial; // 다이얼은 자리 수가 있어야 그릴 수 있음
  if (b.name !== undefined) b.name = String(b.name).slice(0, 40);
  if (b.triesVar !== undefined && typeof b.triesVar !== 'string') delete b.triesVar;
  if (isObject(b.correct) && b.correct.item !== undefined) b.correct.item = String(b.correct.item).slice(0, 60);
}

/**
 * 작품에 나오는 모든 증거 (추리 보드의 '미확인' 칸도 이걸로 셈)
 * @returns {Array<{ name: string, text: string, category?: string, place?: string, image?: string }>}
 */
export function evidenceList(story) {
  const seen = new Map();
  const clues = new Map();
  const needed = new Set();
  for (const scene of Object.values(story?.scenes ?? {})) {
    for (const b of Array.isArray(scene?.blocks) ? scene.blocks : []) {
      if (b?.type === 'deduce' && Array.isArray(b.need)) {
        for (const name of b.need) needed.add(String(name ?? '').trim());
      }
      if (b?.type !== 'item' || !['evidence', 'clue'].includes(b.kind)) continue;
      const name = String(b.name ?? '').trim();
      const catalog = b.kind === 'evidence' ? seen : clues;
      if (!name || catalog.has(name)) continue;
      catalog.set(name, { name, text: String(b.text ?? ''), category: b.category, place: b.place, image: b.image });
    }
  }
  // Older drafts can award a requested piece as a clue rather than evidence.
  // Only names explicitly requested by a deduction count; unrelated clues stay in the notebook.
  for (const [name, clue] of clues) if (needed.has(name) && !seen.has(name)) seen.set(name, clue);
  return [...seen.values()];
}

export function earnedEvidenceNames(items, catalog) {
  const eligible = new Set(catalog.map((entry) => entry.name));
  return new Set((items ?? [])
    .filter((it) => ['evidence', 'clue'].includes(it.kind) && eligible.has(it.name))
    .map((it) => it.name));
}

/** 전화: 켜기 값·번호·통화 줄 모양만 */
function normalizeCall(b) {
  for (const k of ['open', 'cont', 'outgoing']) if (b[k] !== undefined && b[k] !== true) delete b[k];
  if (b.number !== undefined) b.number = str(b.number, 20);
  if (b.theme !== 'light') delete b.theme; // 밝은 통화 화면
  if (b.accept !== undefined) b.accept = isObject(b.accept) ? { effects: Array.isArray(b.accept.effects) ? b.accept.effects.filter(isObject) : [] } : undefined;
  if (b.accept === undefined) delete b.accept;
  b.lines = (Array.isArray(b.lines) ? b.lines : []).filter(isObject).slice(0, 200).map((l) => {
    if (l.fx !== undefined) return CALL_FX.includes(l.fx) ? { fx: l.fx } : null;
    if (l.pause !== undefined) return { pause: clampInt(l.pause, 300, 10000, 2000) };
    if (l.note !== undefined) return { note: str(l.note, 500) };
    const out = { text: str(l.text, 1000) };
    if (typeof l.from === 'string') out.from = l.from.slice(0, 40);
    return out;
  }).filter(Boolean);
}

/** 단서·증거: 정해진 칸만 (증거 분류·발견 장소·사진 설명은 글자로만) */
function normalizeItem(b) {
  if (b.kind !== 'evidence') {
    for (const k of ['category', 'place', 'image']) delete b[k];
    return;
  }
  if (b.category !== undefined && !EVIDENCE_CATEGORIES.includes(b.category)) delete b.category;
  for (const k of ['place', 'image']) if (b[k] !== undefined) b[k] = str(b[k], 120);
}

/** 추리 조합: 필요한 증거 이름 2~6개, 결론·실패 글·힌트, 최대 시도 */
function normalizeDeduce(b) {
  b.need = [...new Set((Array.isArray(b.need) ? b.need : []).filter((n) => typeof n === 'string' && n.trim()).map((n) => n.trim().slice(0, 60)))].slice(0, DEDUCE_LIMITS.need[1]);
  for (const k of ['name', 'conclusion', 'failText', 'hint']) if (b[k] !== undefined) b[k] = str(b[k], 500);
  if (b.maxTries !== undefined) b.maxTries = clampInt(b.maxTries, ...DEDUCE_LIMITS.tries, 3);
  for (const k of ['correct', 'wrong']) {
    if (b[k] === undefined) continue;
    if (!isObject(b[k])) { delete b[k]; continue; }
    b[k] = { effects: Array.isArray(b[k].effects) ? b[k].effects.filter(isObject) : [], ...(typeof b[k].goto === 'string' && b[k].goto ? { goto: b[k].goto } : {}) };
  }
}

function normalizeSport(b) {
  b.prompt = str(b.prompt, SPORT_LIMITS.prompt);
  const normalize = (value, textLimit = SPORT_LIMITS.prompt) => ({
    ...branch(value),
    text: str(value?.text, textLimit),
  });
  for (const key of outcomeKeys(b.type)) b[key] = normalize(b[key]);
  if (b.type === 'eyecontact') b.seconds = sportInteger(b.seconds, SPORT_LIMITS.eyeSeconds);
  if (b.type === 'catchball') b.durationMs = sportInteger(b.durationMs, SPORT_LIMITS.catchMs);
  if (b.type === 'receive') b.speedMs = sportInteger(b.speedMs, SPORT_LIMITS.receiveMs);
  if (b.type === 'receive' || b.type === 'catchball') {
    const ball = fxGlyph(b.ball);
    if (ball) b.ball = ball; else delete b.ball;
  }
  if (b.type === 'highfive') {
    b.character = str(b.character, SPORT_LIMITS.title).trim();
    b.text = str(b.text, SPORT_LIMITS.prompt);
    b.effects = branch(b).effects;
  }
  if (b.type === 'cheer') {
    b.seconds = sportInteger(b.seconds, SPORT_LIMITS.cheerSeconds);
    b.targetTaps = sportInteger(b.targetTaps, SPORT_LIMITS.cheerTaps);
  }
  if (b.type === 'windowdraw') {
    b.hint = str(b.hint, SPORT_LIMITS.prompt) || '반쪽 하트';
    delete b.fail;
  }
  if (b.type === 'inkdraw') {
    b.surface = Object.hasOwn(INK_SURFACES, b.surface) ? b.surface : 'window';
    b.strokes = cleanStrokes(b.strokes);
    b.speed = inkNumber(b.speed, INK_LIMITS.speed);
  }
  if (b.type === 'wires') normalizeWires(b);
  if (b.type === 'bench') {
    b.time = sportInteger(b.time, SPORT_LIMITS.benchSeconds);
    b.mode = b.mode === 'moving' ? 'moving' : 'order';
    const names = (Array.isArray(b.items) ? b.items : []).slice(0, SPORT_LIMITS.items)
      .filter((item) => typeof item === 'string').map((item) => item.trim().slice(0, SPORT_LIMITS.itemText)).filter(Boolean);
    b.items = names.length ? [...new Set(names)] : [...BENCH_ITEMS];
  }
  if (b.type === 'mvpnote') {
    b.title = str(b.title, SPORT_LIMITS.title);
    b.stats = str(b.stats, SPORT_LIMITS.prompt);
    b.options = (Array.isArray(b.options) ? b.options : []).slice(0, SPORT_LIMITS.options).filter(isObject)
      .map((value) => normalize(value, SPORT_LIMITS.optionText)).filter((option) => option.text.trim());
  }
}

/** 갈 곳·기억 묶음 { effects, goto } */
function branch(v) {
  const out = { effects: Array.isArray(v?.effects) ? v.effects.filter(isObject) : [] };
  if (typeof v?.goto === 'string' && v.goto) out.goto = v.goto;
  return out;
}
const num = (v, min, max, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

/** 호러·방탈출 기믹 5종: 글자는 문자열로만, 숫자는 범위 안으로 */
function normalizeHorror(b) {
  normalizeDevice(b);
  if (b.type === 'redact') {
    b.parts = (Array.isArray(b.parts) ? b.parts : []).filter(isObject).slice(0, 20)
      .map((p) => (p.secret !== undefined ? { secret: str(p.secret, 500) } : { text: str(p.text, 2000) }))
      .filter((p) => (p.secret ?? p.text) !== '');
    b.effects = Array.isArray(b.effects) ? b.effects.filter(isObject) : [];
    if (b.name !== undefined) b.name = str(b.name, 40);
  }
  if (b.type === 'tune') {
    if (b.variant === 'walkie') {
      b.min = 1;
      b.max = WALKIE_CHANNELS;
      b.target = walkieChannel(b.target) ?? WALKIE_DEFAULT;
      b.tolerance = 0;
      b.line = str(b.line, 300);
      b.correct = branch(b.correct);
      return;
    }
    let min = num(b.min, ...TUNE_LIMITS.freq, 88);
    let max = num(b.max, ...TUNE_LIMITS.freq, 108);
    if (max - min < 1) { min = 88; max = 108; }
    b.min = min;
    b.max = max;
    b.target = num(b.target, min, max, (min + max) / 2);
    b.tolerance = num(b.tolerance, ...TUNE_LIMITS.tolerance, 0.3);
    b.line = str(b.line, 300);
    b.correct = branch(b.correct);
  }
  if (b.type === 'flashlight') {
    b.text = str(b.text, 500);
    if (b.lightSize !== undefined) { const size = fxSize(b.lightSize); if (size === null) delete b.lightSize; else b.lightSize = size; }
    for (const key of ['lightColor', 'darkColor']) if (b[key] !== undefined && !fxColor(b[key])) delete b[key];
    b.clue = str(b.clue, 200);
    b.correct = branch(b.correct);
    if (b.cabinet && typeof b.cabinet === 'object') {
      const clues = cabinetClues(b.cabinet);
      if (Object.keys(clues).length) {
        b.cabinet = { mode: cabinetMode(b.cabinet.mode), clues };
        delete b.taboo;
        delete b.tabooGo;
      } else delete b.cabinet;
    } else delete b.cabinet;
    if (b.taboo !== undefined && str(b.taboo, 200)) {
      b.taboo = str(b.taboo, 200);
      b.tabooGo = branch(b.tabooGo);
    } else {
      delete b.taboo;
      delete b.tabooGo;
    }
  }
  if (b.type === 'jigsaw') {
    b.title = str(b.title, 60);
    b.text = str(b.text, 600);
    b.correct = branch(b.correct);
  }
  if (b.type === 'breath') {
    b.text = str(b.text, 1000);
    if (!BREATH_STRENGTHS.includes(b.strength)) b.strength = 'normal';
  }
}

/** 제한 시간: 시간·방식·갈 곳·기억만 */
function normalizeTimer(b) {
  const t = isObject(b.timer) ? b.timer : null;
  if (!t) {
    delete b.timer;
    return;
  }
  const out = {
    ms: clampInt(t.ms, ...((b.type === 'choice' && b.matchClock === true) ? [3000, 10000] : TIMER_LIMITS.ms), b.matchClock === true && b.type === 'choice' ? 5000 : 30000),
    mode: TIMER_MODES.includes(t.mode) ? t.mode : 'real',
    start: TIMER_STARTS.includes(t.start) ? t.start : 'auto',
    effects: Array.isArray(t.effects) ? t.effects.filter(isObject) : [],
    doneEffects: Array.isArray(t.doneEffects) ? t.doneEffects.filter(isObject) : [],
  };
  out.warn = clampInt(t.warn ?? Math.min(10000, Math.round(out.ms / 3)), 1000, out.ms, 10000);
  if (t.name !== undefined) out.name = str(t.name, 40);
  for (const k of ['goto', 'done']) if (typeof t[k] === 'string' && t[k]) out[k] = t[k];
  b.timer = out;
  if (b.type === 'choice') delete b.silence; // 타이머와 침묵은 한 선택지에 같이 쓰지 않음
}

/** 침묵: 시간·재촉 대사·효과만 */
function normalizeSilence(b) {
  const s = isObject(b.silence) ? b.silence : null;
  if (!s) {
    delete b.silence;
    return;
  }
  const out = { ms: clampInt(s.ms, ...SILENCE_LIMITS.ms, 10000), effects: Array.isArray(s.effects) ? s.effects.filter(isObject) : [] };
  if (typeof s.goto === 'string' && s.goto) out.goto = s.goto;
  if (s.button === true) out.button = true;
  if (s.auto === false) out.auto = false;
  out.nudges = (Array.isArray(s.nudges) ? s.nudges : []).filter(isObject).slice(0, SILENCE_LIMITS.nudges)
    .map((n) => ({ at: clampInt(n.at, 500, out.ms - 100, Math.round(out.ms / 2)), text: String(n.text ?? '').slice(0, 200) }))
    .filter((n) => n.text);
  if (!out.nudges.length) delete out.nudges;
  b.silence = out;
}

function normalizeScreen(b) {
  if (b.paint !== undefined) {
    const paint = cleanPaint(b.type, b.paint);
    if (paint) b.paint = paint; else delete b.paint;
  }
  const L = SCREEN_LIMITS;
  const list = (v, max) => (Array.isArray(v) ? v.filter(isObject).slice(0, max) : []);
  if (b.type === 'board') {
    if (!BOARD_STYLES.includes(b.style)) b.style = 'anon';
    for (const k of ['name', 'title', 'author']) b[k] = str(b[k], 200);
    b.body = str(b.body);
    if (b.compose !== true) delete b.compose;
    if (b.style !== 'anon' || !Object.hasOwn(BOARD_LOOK_LABELS, b.look)) delete b.look;
    if (!str(b.category, 32)) delete b.category;
    else b.category = str(b.category, 32);
    for (const k of ['likes', 'views']) if (b[k] !== undefined) b[k] = clampInt(b[k], 0, 9999999, 0);
    b.pages = list(b.pages, L.pages).map((p, i) => {
      const page = { comments: list(p.comments, L.comments).map((c) => {
        const out = { name: str(c.name, 40), text: str(c.text, 1000) };
        for (const k of ['reply', 'op', 'me', 'deleted', 'gray']) if (c[k] === true) out[k] = true;
        // 댓글 줄 앞 [01.19 · 좋아요 122 · 2초 뒤 · 회색]: 날짜·좋아요·앞 댓글에서 기다리는 시간
        if (c.date !== undefined && str(c.date, 12).trim()) out.date = str(c.date, 12).trim();
        if (c.likes !== undefined) out.likes = clampInt(c.likes, 0, 9999999, 0);
        if (c.delay !== undefined) out.delay = clampInt(c.delay, 100, 60000, 1000);
        for (const k of ['id', 'parent']) {
          if (typeof c[k] === 'string' && /^[a-z0-9_-]{1,24}$/i.test(c[k])) out[k] = c[k];
        }
        return out;
      }) };
      if (i > 0 && b.compose && p.afterPost === true) page.afterPost = true;
      if (i > 0 && p.auto !== undefined) page.auto = clampInt(p.auto, ...L.autoMs, 5000);
      return page;
    });
    if (!b.pages.length) b.pages = [{ comments: [] }];
  }
  if (b.type === 'postit') {
    b.name = str(b.name, 100);
    b.notes = list(b.notes, L.notes).map(normalizePostitNote);
  }
  if (b.type === 'market' || b.type === 'dm') {
    b.messages = list(b.messages, L.messages).map((m) => {
      const out = { from: m.from === 'me' ? 'me' : str(m.from, 40) };
      if (m.photo !== undefined) out.photo = str(m.photo, 100);
      else out.text = str(m.text, 1000);
      if (b.type === 'dm' && m.heart === true) out.heart = true;
      return out;
    });
  }
  if (b.type === 'market') {
    b.app = str(b.app, 30);
    const item = isObject(b.item) ? b.item : {};
    b.item = { name: str(item.name, 100), price: str(item.price, 30), place: str(item.place, 30), status: MARKET_STATUSES.includes(item.status) ? item.status : 'selling' };
    for (const k of ['manner', 'meet']) if (b[k] !== undefined) b[k] = str(b[k], 100);
  }
  if (b.type === 'dm') {
    b.account = str(b.account, 40);
    if (b.seen !== true) delete b.seen;
  }
  if (b.type === 'story') {
    b.account = str(b.account, 40);
    b.ago = str(b.ago, 20);
    b.slides = list(b.slides, L.slides).map((s) => {
      const out = { backdrop: STORY_BACKDROPS.includes(s.backdrop) ? s.backdrop : 'night' };
      for (const k of ['alt', 'music', 'location', 'text', 'small', 'tag']) if (s[k]) out[k] = str(s[k], 120);
      if (s.poll === true) out.poll = true;
      return out;
    });
    if (!b.slides.length) b.slides = [{ backdrop: 'night' }];
    if (b.poll !== undefined) {
      const poll = isObject(b.poll) ? b.poll : {};
      const options = list(poll.options, 4).map((o) => ({ ...o, text: str(o.text, 60) }));
      if (options.length >= 2) b.poll = { question: str(poll.question, 120), options };
      else delete b.poll;
    }
    if (b.poll && !b.slides.some((s) => s.poll)) b.slides[b.slides.length - 1].poll = true;
  }
  if (b.type === 'paperboard') normalizePaperboard(b);
  if (b.type === 'poster') {
    if (!POSTER_LABELS.includes(b.label)) b.label = '안내문';
    if (!POSTER_STYLES.includes(b.style)) b.style = 'clean';
    b.title = str(b.title, 100);
    b.lines = (Array.isArray(b.lines) ? b.lines : []).filter((s) => typeof s === 'string').slice(0, L.lines).map((s) => str(s, 300));
  }
  if (b.type === 'discord_voice') normalizeDiscordVoice(b);
  if (b.type === 'story_vn') normalizeStoryVn(b);
  if (b.type === 'document_sheet') normalizeDocumentSheet(b);
  if (b.type === 'passport') normalizePassport(b);
  if (b.type === 'twitter_x') normalizeTwitterX(b);
  if (b.type === 'guild') {
    const G = GUILD_LIMITS;
    b.server = str(b.server, G.server);
    b.channel = str(b.channel, G.channel).replace(/^#+/, '');
    if (b.input !== true) delete b.input;
    b.items = list(b.items, G.items).map((it) => {
      if (it.divider !== undefined) return { divider: str(it.divider, G.text) };
      const out = { from: str(it.from, G.nick), text: str(it.text, G.text) };
      if (it.time) out.time = str(it.time, G.time);
      if (isObject(it.reply)) out.reply = { from: str(it.reply.from, G.nick), text: str(it.reply.text, 80) };
      const reactions = list(it.reactions, G.reactions).map((r) => ({ label: str(r.label, G.label), count: clampInt(r.count, 1, 9999, 1) })).filter((r) => r.label);
      if (reactions.length) out.reactions = reactions;
      return out;
    }).filter((it) => it.divider !== undefined || (it.from && it.text));
  }
  if (b.type === 'live') {
    const LL = LIVE_LIMITS;
    b.channel = str(b.channel, LL.channel);
    b.title = str(b.title, LL.title);
    b.game = str(b.game, LL.game);
    b.viewers = clampInt(b.viewers, 0, 99999999, 0);
    if (!LIVE_MOODS.includes(b.mood)) b.mood = 'fun';
    if (b.input !== true) delete b.input;
    if (b.crowd !== false) delete b.crowd;
    let opening = true;
    b.items = list(b.items, LL.items).map((it, i) => {
      const history = opening && it.history === true && it.from && it.text && !it.donate && !it.poll && it.screen === undefined && it.streamer === undefined;
      if (!history && !(i === 0 && it.screen !== undefined && it.delay === undefined)) opening = false;
      // 템포: delay = 앞 줄에서 몇 ms 뒤에 나올지, ms = 스트리머 자막(또는 정적)이 머무는 시간
      const tempo = (o) => {
        if (it.delay !== undefined) o.delay = clampInt(it.delay, 100, 60000, 1000);
        if (o.streamer !== undefined && it.ms !== undefined) o.ms = clampInt(it.ms, 100, 60000, 1500);
        return o;
      };
      if (it.screen !== undefined) return tempo({ screen: str(it.screen, LL.scene) });
      if (it.streamer !== undefined) return tempo({ streamer: str(it.streamer, LL.scene) });
      if (it.donate === true) return { donate: true, from: str(it.from, LL.nick), amount: clampInt(it.amount, 0, 100000000, 0), text: str(it.text, LL.text) };
      if (it.poll === true) return { poll: true };
      const row = { from: str(it.from, LL.nick), text: str(it.text, LL.text) };
      return history ? { ...row, history: true } : tempo(row);
    }).filter((it) => it.streamer !== '' || it.ms);
    if (b.poll !== undefined) {
      const poll = isObject(b.poll) ? b.poll : {};
      const options = list(poll.options, 4).map((o) => ({ ...o, text: str(o.text, 60) }));
      if (options.length >= 2) b.poll = { question: str(poll.question, 120), options };
      else delete b.poll;
    }
    if (!b.poll) b.items = b.items.filter((it) => !it.poll);
    else {
      const at = b.items.findIndex((it) => it.poll);
      b.items = b.items.filter((it, i) => !it.poll || i === at);
      if (at < 0) b.items.push({ poll: true });
    }
  }
  if (b.type === 'delivery') {
    for (const k of ['app', 'store', 'request', 'rider', 'eta']) b[k] = str(b[k], 200);
    b.items = list(b.items, L.items).map((it) => ({ name: str(it.name, 60), qty: clampInt(it.qty, 1, 99, 1), price: clampInt(it.price, 0, 10000000, 0) }));
    b.fee = clampInt(b.fee, 0, 1000000, 0);
    b.step = clampInt(b.step, 0, DELIVERY_STEPS.length - 1, 0);
  }
}

/** 메신저 방 꾸미기·메시지별 '몇 초 뒤 읽음'을 정해진 값만 남김 */
function normalizeMessengerLook(b) {
  if (b.look !== undefined) {
    const look = isObject(b.look) ? b.look : {};
    if (look.font === 'serif') look.font = 'round'; // 명조는 없어졌어요 → 둥근 글꼴
    const clean = {};
    for (const [key, allowed] of Object.entries(MESSENGER_LOOK)) if (allowed.includes(look[key])) clean[key] = look[key];
    if (look.read === false) clean.read = false;
    if (look.time === true) clean.time = true;
    if (look.avatar === false) clean.avatar = false;
    if (look.animation === 'typewriter' || look.animation === 'pop') clean.animation = look.animation;
    if (look.hideTyping === true) clean.hideTyping = true;
    const paint = cleanPaint('messenger', look.paint);
    if (paint) clean.paint = paint;
    if (Object.keys(clean).length) b.look = clean;
    else delete b.look;
  }
  if (!Array.isArray(b.messages)) return;
  let previousIsBubble = false;
  let mineSinceRead = false;
  b.messages = b.messages.filter((m) => {
    if (!isObject(m)) { previousIsBubble = false; return false; }
    if (m.readAll === true) {
      const keep = mineSinceRead;
      // Keep the previous anchor only if this invalid marker disappears.
      if (keep) {
        mineSinceRead = previousIsBubble = false;
      }
      return keep;
    }
    delete m.readAll;
    const bubble = m.divider === undefined && typeof m.text === 'string';
    if (m.withPrevious !== true || !bubble || !previousIsBubble) delete m.withPrevious;
    previousIsBubble = bubble;
    if (!bubble || m.hideUnread !== true) delete m.hideUnread;
    if (!bubble || m.keepUnread !== true || m.hideUnread === true) delete m.keepUnread;
    if (bubble && m.hideUnread !== true && (m.from === 'me' || m.keepUnread === true)) mineSinceRead = true;
    if (m.cutAmbience !== true || !bubble) delete m.cutAmbience;
    if (m.readAfter !== undefined) {
      if (bubble && m.from === 'me' && !m.keepUnread && !m.hideUnread) m.readAfter = clampInt(m.readAfter, 0, READ_AFTER_MAX, 0);
      else delete m.readAfter;
    }
    return true;
  }).map(m => m.readAll === true ? { readAll: true } : m);
}

function clampInt(v, min, max, fallback) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

function isObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}
