// @ts-check
/**
 * 가상 컴퓨터(바탕화면) 블록의 규칙: 파일 종류·아이콘·한도와 데이터 정리.
 * 글자는 읽기 화면에서 textContent로만 들어가요. 아이콘은 정해진 그림 이름이나 이모지 한 개만 받아요.
 *
 * {
 *   type: 'desktop', intro: '컴퓨터를 발견했다.', time: '23:41', date: '12월 5일', user: '김도윤', wallpaper: 'night',
 *   lock: { code: 'dy0612', hint: '여동생 생일' },          // 없으면 바로 바탕화면
 *   files: [{ kind: 'text', name: '일기.txt', icon: '📔', text: '메모장에 보일 글', memory: '…', effects: [...],
 *             lock: { code: '0417', hint: '…' } }]
 * }
 */

/** 파일 종류 (열면 뜨는 창 모양) */
export const DESKTOP_KINDS = ['text', 'official', 'image', 'folder', 'audio', 'mail', 'chat', 'web', 'trash'];

/** 원고에 쓰는 낱말 → 파일 종류 */
export const DESKTOP_KIND_WORDS = {
  메모: 'text', 메모장: 'text', 문서: 'text', 텍스트: 'text', 일기: 'text',
  공문: 'official', 공문서: 'official', 서류: 'official',
  사진: 'image', 이미지: 'image', 그림: 'image',
  폴더: 'folder',
  녹음: 'audio', 음성: 'audio', 음악: 'audio',
  메일: 'mail', 이메일: 'mail',
  채팅: 'chat', 메신저: 'chat', 카톡: 'chat',
  인터넷: 'web', 브라우저: 'web', 검색기록: 'web', 방문기록: 'web',
  휴지통: 'trash',
};

/** 종류별 기본 아이콘·창 이름 */
export const DESKTOP_KIND_INFO = {
  text: { icon: '📄', app: '메모장' },
  official: { icon: '📑', app: '문서 보기' },
  image: { icon: '🖼️', app: '사진 보기' },
  folder: { icon: '📁', app: '폴더' },
  audio: { icon: '🎵', app: '녹음 재생' },
  mail: { icon: '✉️', app: '메일' },
  chat: { icon: '💬', app: '메신저' },
  web: { icon: '🌐', app: '인터넷' },
  trash: { icon: '🗑️', app: '휴지통' },
};

/** "아이콘: 자물쇠"처럼 고를 수 있는 그림 이름 */
export const DESKTOP_ICON_WORDS = {
  폴더: '📁', 문서: '📄', 메모: '📝', 사진: '🖼️', 카메라: '📷', 음악: '🎵', 녹음: '🎙️', 영상: '🎬',
  메일: '✉️', 채팅: '💬', 인터넷: '🌐', 휴지통: '🗑️', 자물쇠: '🔒', 열쇠: '🔑', 압축: '🗜️', 프로그램: '⚙️',
  게임: '🎮', 일기장: '📔', 달력: '📅', 별: '⭐', 하트: '❤️', 경고: '⚠️', 해골: '💀', 눈: '👁️', 상자: '📦', 편지: '💌',
};

/** 배경화면 낱말 → 휴대폰과 같은 배경 */
export const DESKTOP_WALL_WORDS = { 밤: 'night', 노을: 'dusk', 바다: 'ocean', 분홍: 'rose', 장미: 'rose', 숲: 'forest', 흑백: 'mono', 회색: 'mono' };
export const DESKTOP_WALLPAPERS = ['night', 'dusk', 'ocean', 'rose', 'forest', 'mono'];

export const DESKTOP_LIMITS = { files: 12, name: 30, text: 4000, code: 16, hint: 120, user: 20 };

/** 검색 화면에 보일 기본 검색창 이름 (실제 서비스 이름은 쓰지 않아요) */
export const WEB_ENGINE = '두리번';

/**
 * 인터넷 기록 글 → 검색어 목록
 *   보통 줄 = 검색어 / "추천: 봉골레" = 이것을 찾으셨나요? / "- 제목 | 출처 | 설명" = 바로 위 검색어의 결과 / "검색창: 이름" = 검색창 이름
 * 결과를 하나도 안 적은 옛 기록은 hasResults가 false라 목록만 보여요.
 * @param {unknown} text
 */
export function webSearches(text) {
  /** @type {{ query: string, suggest?: string, results: { title: string, source: string, summary: string }[] }[]} */
  const searches = [];
  let engine = WEB_ENGINE;
  for (const raw of String(text ?? '').split('\n')) {
    const row = raw.trim();
    if (!row) continue;
    const last = searches.at(-1);
    const named = row.match(/^(검색창|추천)\s*[:：]\s*(.+)$/);
    if (named?.[1] === '검색창') { engine = named[2].slice(0, 20); continue; }
    if (named && last) { last.suggest = named[2]; continue; }
    const result = row.match(/^[-–]\s+(.+)$/);
    if (result && last) {
      const [title, source = '', ...rest] = result[1].split('|').map((part) => part.trim());
      last.results.push({ title, source, summary: rest.join(' | ') });
      continue;
    }
    searches.push({ query: row, results: [] });
  }
  return { engine, searches, hasResults: searches.some((s) => s.results.length > 0 || Boolean(s.suggest)) };
}

const EMOJI = /^\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}|\p{Emoji_Modifier})*️?$/u;

/**
 * 아이콘 값 → 이모지 (그림 이름 또는 이모지 한 개). 못 쓰는 값이면 null
 * @param {unknown} raw
 */
export function desktopIcon(raw) {
  if (typeof raw !== 'string') return null;
  const v = raw.trim();
  if (Object.hasOwn(DESKTOP_ICON_WORDS, v)) return DESKTOP_ICON_WORDS[/** @type {keyof typeof DESKTOP_ICON_WORDS} */ (v)];
  return v.length <= 16 && EMOJI.test(v) ? v : null;
}

/** 파일 이름 끝(확장자)에 맞는 기본 아이콘: 보고서.pdf → 📕, 증거.jpg → 🖼️ */
const EXT_ICONS = {
  pdf: '📕', txt: '📄', hwp: '📃', doc: '📃', docx: '📃', xls: '📊', xlsx: '📊', ppt: '📙', pptx: '📙',
  jpg: '🖼️', jpeg: '🖼️', png: '🖼️', gif: '🖼️', heic: '🖼️', webp: '🖼️',
  mp3: '🎵', m4a: '🎵', wav: '🎵', mp4: '🎬', mov: '🎬', avi: '🎬', zip: '🗜️', rar: '🗜️', '7z': '🗜️', exe: '⚙️', eml: '✉️',
};
export function iconForFileName(name) {
  const ext = String(name ?? '').toLowerCase().match(/\.([a-z0-9]{1,5})$/)?.[1] ?? '';
  return Object.hasOwn(EXT_ICONS, ext) ? EXT_ICONS[/** @type {keyof typeof EXT_ICONS} */ (ext)] : null;
}

/** 바탕화면에 보일 아이콘: 작가가 고른 것 → 확장자 → 종류 기본 */
export function desktopFileIcon(file) {
  return file?.icon || (file?.kind !== 'folder' && file?.kind !== 'trash' ? iconForFileName(file?.name) : null) || DESKTOP_KIND_INFO[file?.kind]?.icon || '📄';
}

/** 비밀번호: 띄어쓰기 없이 글자·숫자만 */
export function desktopCode(raw) {
  const v = String(raw ?? '').trim();
  return /^[\p{L}\p{N}]{1,16}$/u.test(v) ? v : null;
}

const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

function cleanLock(lock) {
  if (!isObject(lock)) return undefined;
  const code = desktopCode(lock.code);
  if (!code) return undefined;
  const out = { code };
  const hint = text(lock.hint, DESKTOP_LIMITS.hint).trim();
  if (hint) out.hint = hint;
  return out;
}

/** 저장·불러오기 때 데이터 정리 (정해진 값만 남김) */
export function cleanDesktop(b) {
  for (const key of ['intro', 'date', 'user']) {
    const v = text(b[key], key === 'intro' ? 300 : DESKTOP_LIMITS.user + 20).trim();
    if (v) b[key] = v;
    else delete b[key];
  }
  b.time = text(b.time, 10).trim() || '23:41';
  if (!DESKTOP_WALLPAPERS.includes(b.wallpaper)) b.wallpaper = 'night';
  const lock = cleanLock(b.lock);
  if (lock) b.lock = lock;
  else delete b.lock;
  b.files = (Array.isArray(b.files) ? b.files : []).filter((f) => isObject(f) && DESKTOP_KINDS.includes(f.kind)).slice(0, DESKTOP_LIMITS.files);
  for (const f of b.files) {
    f.name = text(f.name, DESKTOP_LIMITS.name).trim() || DESKTOP_KIND_INFO[f.kind].app;
    f.text = text(f.text, DESKTOP_LIMITS.text);
    const icon = desktopIcon(f.icon);
    if (icon) f.icon = icon;
    else delete f.icon;
    const fileLock = cleanLock(f.lock);
    if (fileLock) f.lock = fileLock;
    else delete f.lock;
    if (typeof f.memory === 'string' && f.memory.trim()) f.memory = f.memory.trim().slice(0, 60);
    else delete f.memory;
    if (!Array.isArray(f.effects)) delete f.effects;
  }
}
