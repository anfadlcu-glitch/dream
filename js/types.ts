/**
 * 통합 데이터 모델 (TypeScript 타입 정의)
 *
 * 이 파일은 실행되지 않아요. "데이터가 어떤 모양이어야 하는지"를 적어 둔 설계도예요.
 * JS 파일 맨 위에 // @ts-check 를 쓰고 JSDoc으로 이 타입을 가져다 쓰면,
 * `npm run typecheck` 가 모양이 틀린 곳을 찾아 줘요. (빌드 과정은 없어요)
 *
 *   /** @typedef {import('../types.ts').Story} Story *\/
 *
 * 크게 세 묶음이에요.
 *   1. 작품 본문 (Story)      — 엔진이 읽는 것. 텍스트 에디터(parser.js)가 만들어 줌
 *   2. 플랫폼 (Work 등)        — 서버(Supabase)에 저장되는 작품 정보·반응
 *   3. 브라우저 저장 (Local*)   — localStorage에만 두는 것 (서버 비용 0원)
 */

// ───────────────────────── 1. 작품 본문 ─────────────────────────

export type SceneId = string;
export type CharacterId = string; // 'me' = 드림주(독자)

export interface Story {
  schemaVersion: number;
  meta: StoryMeta;
  assets?: Record<string, { data: string; alt: string }>;
  /** 드림주 이름 입력칸. 기본은 { 이름: { label: '이름', default: '서윤' } } */
  reader: { fields: Record<string, { label: string; default?: string }>; preview?: string };
  characters: Record<CharacterId, Character>;
  variables: Record<string, Variable>;
  start: SceneId;
  scenes: Record<SceneId, Scene>;
  endings: Record<string, Ending>;
}

export interface StoryMeta {
  id: string;
  title: string;
  author?: string;
  summary?: string;
  warnings?: string[];
  hasSound?: boolean;
  installmentMode?: 'ongoing' | 'complete';
  plainProse?: true; // explicit scroll-only text post
  plainNameTemplate?: true; // opt-in dream name substitution; no default nickname
  backgroundSound?: 'rain'; // 작품 전체에서 반복되는 배경음
  readingMode?: 'dark' | 'light'; // 작가의 선택적 읽기 화면 추천
  theme?: string;
  genre?: string;
  /** 다 읽은 뒤 엔딩 카드 대신 보여 줄 작가의 말 */
  afterword?: { on: boolean; text: string };
}

export interface Character {
  name: string;
  messengerName?: string;
  color?: string; // #RRGGBB
  avatarAsset?: string; // ID of an image in this story
}

export type Variable =
  | { type: 'flag'; initial: boolean; label?: string }
  | { type: 'number'; initial: number; label?: string };

/** 조건: 변수가 켜졌는지 / 숫자 비교 / 여러 조건 묶음 */
export type Condition =
  | { flag: string; value?: boolean }
  | { var: string; op: '>=' | '<=' | '==' | '>' | '<' | '!='; value: number }
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition };

export type Effect = { set: string; value: boolean | number } | { add: string; value: number };

export interface Scene {
  title?: string;
  blocks: Block[];
}

export interface Ending {
  title: string;
  kind?: 'normal' | 'true' | 'bad' | 'hidden';
  description?: string;
}

/** 모든 블록 공통: if가 있으면 조건이 맞을 때만 보여요 */
/** 게시판·메신저 꾸밈: 색은 '#rrggbb', size·round는 기본의 몇 배 */
export interface BlockPaint { bg?: string; text?: string; accent?: string; mine?: string; other?: string; size?: number; round?: number; alpha?: number; corner?: number; glow?: number; flash?: number; ms?: number; cover?: string; paper?: string; stamp?: string; visa?: string; zoom?: number; tilt?: number; depth?: number; sway?: number }
interface BlockBase {
  paint?: BlockPaint;
  if?: Condition;
  /** Optional visual effect on a supported narration, photograph or CCTV block. */
  screenFx?: string;
  /** Milliseconds spent fully black, excluding fade-in/out. */
  blackoutHoldMs?: number;
  /** Compatible adjacent blocks start on the same reading beat. */
  withPrevious?: true;
  /** 한 화면 모드: 바로 앞 서류·화면을 띄워 둔 채 그 위에 글상자만 바꿔요. */
  over?: true;
}

export interface TextFormat {
  bold?: boolean; italic?: boolean; underline?: boolean; strike?: boolean;
  size?: 'small' | 'large' | 'xlarge'; align?: 'center' | 'right';
  tone?: 'red' | 'blue' | 'gold' | 'gray' | 'accent';
  anim?: 'typewriter' | 'typewriterSound' | 'tremble' | 'glow' | 'blur' | 'wave' | 'rainbow' | 'flicker';
  highlight?: 'yellow' | 'mint' | 'lavender';
  face?: 'diary' | 'archive' | 'classic' | 'linen' | 'clean' | 'roundplay' | 'scribble';
  layout?: 'quote' | 'heading';
  delivery?: 'thought' | 'aside';
}

/** Styling over untouched source text offsets (UTF-16). */
type TextSpanFormat = Pick<TextFormat, 'bold' | 'italic' | 'underline' | 'strike' | 'highlight' | 'face' | 'tone' | 'size' | 'delivery'>;
export type TextSpan = { start: number; end: number; format: TextSpanFormat };

export interface NarrationBlock extends BlockBase {
  type: 'narration';
  text: string;
  /** 한 화면 모드의 이름표: 'me'(드림주 이름) 또는 말하는 사람 이름 */
  who?: string;
  box?: { preset: string; line: string; texture: string; color: string; width: number };
  format?: TextFormat;
  textSpans?: TextSpan[];
  /** 합성 효과음 이름 */
  sfx?: string;
  sfxRepeat?: 2 | 3;
  /** [스포] 줄: 독자가 눌러야 보이는 가림막 글 */
  spoiler?: true;
  /** 글자 연출: [타자]·[피]·[창문]·[암전]·[흔들림]·[크게]·[작게]·[글자바뀜] */
  fx?: 'type' | 'blood' | 'window' | 'blackout' | 'shake' | 'big' | 'small' | 'swap';
  /** [글자바뀜]: 바뀐 뒤 문장 */
  after?: string;
}

export interface MessengerMessage {
  from: CharacterId;
  text: string;
  time?: string;
  /** 이 말풍선이 나타나는 순간 합성 배경음을 끔 */
  cutAmbience?: true;
  /** 도착까지 기다리는 시간(ms). [느림]=2400, [빠름]=300 */
  delay?: number;
  /** [망설임]: 썼다 지웠다 '...'를 1.2초 보여 준 뒤 도착 */
  hesitate?: true;
  /** 같은 방의 바로 위 말풍선과 한 번에 도착 */
  withPrevious?: true;
  /** 내 메시지만: 이만큼(ms) 뒤 '1'이 사라짐. 글에서는 "(3초 뒤 읽음)" */
  readAfter?: number;
  /** 받거나 보낸 말풍선에 안 읽음 1을 남김. 명시적인 읽음 지점에서 해제. */
  keepUnread?: true;
}

/** 메신저 방 꾸미기: 정해진 이름만 (engine/story.js MESSENGER_LOOK) */
export interface MessengerLook {
  paint?: BlockPaint;
  theme?: 'yellow' | 'green' | 'blue' | 'purple' | 'pink' | 'mono' | 'dark';
  font?: 'sans' | 'round' | 'hand';
  bg?: 'sky' | 'gray' | 'white' | 'dark';
  size?: 's' | 'm' | 'l';
  /** false = 안 읽음 '1'을 아예 안 보임 */
  read?: false;
  /** true = 보낸 시간 보이기 (따로 안 쓰면 독자가 읽는 지금 시각) */
  time?: true;
  /** false = 프로필 동그라미 숨김 */
  avatar?: false;
}

/** 대화창 가운데 양옆 실선 구분선: [다음 날] / [날짜: 3월 2일] */
export interface MessengerDivider {
  divider: string;
}

/** 이 지점까지 독자 쪽 말풍선에 남은 안 읽음 표시를 해제합니다. */
export interface MessengerReadMarker {
  readAll: true;
}

export interface MessengerBlock extends BlockBase {
  type: 'messenger';
  room?: string;
  messages: Array<MessengerMessage | MessengerDivider | MessengerReadMarker>;
  /** 방 꾸미기 (방마다 다르게). 글에서는 [카톡: 은우, 초록, 손글씨, 하늘 배경] */
  look?: MessengerLook;
  typing?: true;
  sfx?: true;
}

export interface ChoiceOption {
  text: string;
  goto?: SceneId;
  effects?: Effect[];
  if?: Condition;
}

export interface ChoiceBlock extends BlockBase {
  type: 'choice';
  matchClock?: true;
  prompt?: string;
  options: ChoiceOption[];
}

/** 시스템창. display:'popup'이면 화면 정중앙 모달 + 안쪽 버튼 */
export interface SystemBlock extends BlockBase {
  type: 'system';
  style?: 'status' | 'alert' | 'quest' | 'warning';
  notice?: 'basic' | 'warning';
  title?: string;
  text: string;
  display?: 'inline' | 'popup';
  buttons?: ChoiceOption[];
  skin?: string;
  tint?: string;
}

export type PhoneAppKind = 'messages' | 'call' | 'notes' | 'gallery' | 'sns' | 'voice';

export interface PhoneApp {
  app: PhoneAppKind;
  text?: string;
  badge?: number;
  /** 이 앱을 열면 "기억의 조각이 저장되었습니다!" + 효과 적용 */
  memory?: string;
  effects?: Effect[];
}

export interface PhoneBlock extends BlockBase {
  type: 'phone';
  intro?: string;
  time?: string;
  date?: string;
  wallpaper?: string;
  lock?: { code: string; hint?: string; hints?: string[]; maxTries?: number; failGoto?: SceneId };
  notification?: { app: PhoneAppKind; text: string };
  apps: PhoneApp[];
}

/** [멈춤]: 다음 문단 전에 잠깐 쉼 (ms, 기본 800) */
export interface PauseBlock extends BlockBase {
  type: 'pause';
  ms: number;
}

/** [접힌쪽지: 방향] 겉 | 안 — 정한 방향으로 끌어야 펼쳐짐 (9버전) */
export interface NoteBlock extends BlockBase {
  type: 'note';
  direction: 'up' | 'down' | 'left' | 'right';
  title: string;
  text: string;
}

/** [구겨진종이] 글 — 탭·문지르기로 단계적으로 펴짐 (9버전) */
export interface CrumpleBlock extends BlockBase {
  type: 'crumple';
  text: string;
}

/** [비밀잉크: uv|시약] 겉 | 비밀 — 비춘 곳만 비밀 글, 충분히 보면 기억의 조각 (9버전) */
export interface InkBlock extends BlockBase {
  type: 'ink';
  tool: 'uv' | 'reagent';
  text: string;
  secret: string;
  memory?: string;
  effects?: Effect[];
}

export interface GotoBlock extends BlockBase {
  type: 'goto';
  scene: SceneId;
}

export interface EndingBlock extends BlockBase {
  type: 'ending';
  endingId: string;
}

/**
 * 텍스트 문법으로 만드는 블록들. 이 밖의 연출 블록(전화·CCTV·주사위 등 30여 종)은
 * '고급 모드' 블록 에디터에서만 만들 수 있고, 엔진은 그대로 읽어요.
 */
export interface ClockBlock extends BlockBase {
  type: 'clock';
  time: string;
  date?: string;
  status?: string;
}

export interface MatchClockBlock extends BlockBase {
  type: 'matchclock';
  action: 'start' | 'set' | 'end';
  label?: string;
  time?: string;
}

export interface BuzzerQteBlock extends BlockBase {
  type: 'qte';
  matchClock: true;
  time: number;
  taps: number;
  prompt?: string;
  success?: SportOutcome;
  fail?: SportOutcome;
}

export interface SoundBlock extends BlockBase {
  type: 'sound';
  sfx: string;
  sfxRepeat?: 2 | 3;
}

export interface NoticeBlock extends BlockBase {
  type: 'notice';
  style: 'push' | 'toast' | 'widget' | 'disaster' | 'quest';
  label?: string;
  text: string;
}

export interface AmbientBlock extends BlockBase {
  type: 'ambient';
  mode: 'rain' | 'cut';
}

export interface EchoBlock extends BlockBase {
  type: 'echo';
  text: string;
}

export interface CompareBlock extends BlockBase {
  type: 'compare';
  before: string;
  after: string;
  clue: string;
  title?: string;
  beforeLabel?: string;
  afterLabel?: string;
  beforeImage?: string;
  afterImage?: string;
}

export interface CutBlock extends BlockBase {
  type: 'cut';
  style: 'door' | 'adapt' | 'focus' | 'date' | 'quiet' | 'eyelids' | 'dissolve';
  text?: string;
}
export interface TactileBlock extends BlockBase {
  type: 'tactile';
  style: 'flip' | 'impress' | 'glass';
  front: string;
  back: string;
}
export interface ReceiptWaitBlock extends BlockBase {
  type: 'receiptWait';
  text: string;
  ms: number;
}
export interface ImageSceneBlock extends BlockBase {
  type: 'imageScene';
  style: 'plain' | 'pieces' | 'blur' | 'frost' | 'wipe';
  asset: string;
  text: string;
}

export interface ManagerNoteBlock extends BlockBase {
  type: 'managerNote';
  title?: string;
  pages: string[];
}
export type ScoreboardBlock = BlockBase & { type: 'scoreboard' } & (
  { home: string; away: string; scores: string[] } |
  { homeName: string; awayName: string; home: number; away: number; targetHome: number }
);

export interface CourtCallBlock extends BlockBase {
  type: 'courtCall';
  style: 'timeout' | 'end';
  text?: string;
}
export interface CourtTapingBlock extends BlockBase {
  type: 'courtTaping';
  target: string;
  text?: string;
}

export interface MusicBlock extends BlockBase {
  type: 'music';
  title: string;
  artist?: string;
  lines?: string[];
  youtubeUrl?: string;
  startSec?: number;
  endSec?: number;
}

export interface SportOutcome {
  text?: string;
  effects?: Effect[];
  goto?: SceneId;
}
export interface EyecontactBlock extends BlockBase {
  type: 'eyecontact';
  prompt?: string;
  seconds: number;
  success?: SportOutcome;
  fail?: SportOutcome;
}
export interface WindowDrawBlock extends BlockBase {
  type: 'windowdraw';
  prompt?: string;
  hint?: string;
  success?: SportOutcome;
}
export interface WiresBlock extends BlockBase {
  type: 'wires';
  prompt?: string;
  look: 'box' | 'studio' | 'ship';
  level: 'easy' | 'mid' | 'hard';
  title?: string;
  /** 자리 1~6번에 꽂힐 전선 (-1: 고장 난 자리). 없으면 볼 때마다 섞여요 */
  seats?: number[];
  clues?: string[];
  missing: number;
  tries: number;
  seconds: number;
  success?: SportOutcome;
  fail?: SportOutcome;
}

export interface InkDrawBlock extends BlockBase {
  type: 'inkdraw';
  prompt?: string;
  surface: 'window' | 'snow';
  strokes: Array<{ w: number; p: Array<[number, number]>; hint?: true }>;
  speed: number;
  success?: SportOutcome;
}
export interface BenchBlock extends BlockBase {
  type: 'bench';
  prompt?: string;
  time: number;
  items: string[];
  mode: 'order' | 'moving';
  success?: SportOutcome;
  fail?: SportOutcome;
}
export interface CatchballBlock extends BlockBase {
  type: 'catchball';
  prompt?: string;
  durationMs: number;
  success?: SportOutcome;
  fail?: SportOutcome;
}
export interface MvpnoteBlock extends BlockBase {
  type: 'mvpnote';
  title?: string;
  stats?: string;
  prompt?: string;
  options: (SportOutcome & { text: string })[];
}

export interface ReceiveBlock extends BlockBase {
  type: 'receive';
  prompt?: string;
  speedMs: number;
  perfect?: SportOutcome;
  good?: SportOutcome;
  miss?: SportOutcome;
}
export interface HighfiveBlock extends BlockBase {
  type: 'highfive';
  character?: string;
  prompt?: string;
  text?: string;
  effects?: Effect[];
}
export interface CheerBlock extends BlockBase {
  type: 'cheer';
  prompt?: string;
  seconds: number;
  targetTaps: number;
  success?: SportOutcome;
  fail?: SportOutcome;
}

export type TextBlock =
  | NarrationBlock | MessengerBlock | ChoiceBlock | SystemBlock | MusicBlock
  | ManagerNoteBlock | ScoreboardBlock | CourtCallBlock | CourtTapingBlock
  | EyecontactBlock | WindowDrawBlock | InkDrawBlock | WiresBlock | BenchBlock | CatchballBlock | MvpnoteBlock
  | ReceiveBlock | HighfiveBlock | CheerBlock
  | PhoneBlock | ClockBlock | MatchClockBlock | BuzzerQteBlock | SoundBlock | NoticeBlock | AmbientBlock | EchoBlock | CompareBlock | CutBlock | TactileBlock | ReceiptWaitBlock | ImageSceneBlock | PauseBlock | NoteBlock | CrumpleBlock | InkBlock | GotoBlock | EndingBlock;

/** In-person dialogue uses a frameless, side-aligned layout; omitted means the original layout. */
export interface DialogueBlock extends BlockBase {
  type: 'dialogue';
  character: CharacterId;
  text: string;
  kind?: 'say' | 'thought' | 'shout' | 'whisper' | 'phone' | 'echo' | 'sing';
  presentation?: 'face';
  format?: TextFormat;
  textSpans?: TextSpan[];
  sfx?: string;
  sfxRepeat?: 2 | 3;
}
export interface PostitNote {
  color: 'yellow' | 'pink' | 'sky' | 'green' | 'purple';
  text: string;
  font?: 'classic' | 'linen' | 'clean' | 'roundplay' | 'scribble';
  ink?: 'black' | 'red' | 'blue' | 'pencil';
  tilt?: 'left' | 'right' | 'strong-right' | 'none';
  label?: string;
  align?: 'left' | 'center' | 'right';
}

export interface PostitBlock extends BlockBase {
  type: 'postit';
  name?: string;
  notes: PostitNote[];
}

export type Block = TextBlock | DialogueBlock | PostitBlock | (BlockBase & { type: string; [key: string]: unknown });

// ─────────────────────── 텍스트 에디터 (parser.js) ───────────────────────

export type ParseSeverity = 'error' | 'warning';

/** 파서가 알려 주는 문제. line은 1부터 (에디터에서 그 줄로 이동) */
export interface ParseIssue {
  line: number;
  severity: ParseSeverity;
  message: string;
}

export interface ParseResult {
  story: Story;
  issues: ParseIssue[];
  /** 글자 수 (문법 기호 뺀 실제 글) · 예상 읽기 시간(분) */
  stats: TextStats;
  /** [이전 선택 조건 넣기] 드롭다운에 쓰는 '이미 쓴 선택지' 목록 */
  choices: Array<{ text: string; flag: string; line: number }>;
  /** 인물 퀵 칩: 본문에 나온 순서대로 */
  characters: string[];
  /** 명시적으로 쓴 블록 위치 (자동 엔딩·이동은 제외) */
  authoredAnchors: Array<{ line: number; sceneId: string; index: number }>;
  /** 원고 선택 → 읽기 위치 (작가 미리보기 전용) */
  sourceAnchors: Array<{ line: number; sceneId: string; index: number; textAt?: number; column?: number; length?: number; sourceLength?: number; messageAt?: number }>;
}

export interface TextStats {
  chars: number;
  minutes: number;
}

// ───────────────────────── 2. 플랫폼 (서버) ─────────────────────────

/** 작품 형식: 인터랙티브(엔딩 수집) / 일반 연재(회차 목록) */
export type WorkFormat = 'interactive' | 'general';
export type WorkCategory = 'original' | 'fanfic' | 'dream'; // 1차 / 2차 / 드림
export type Visibility = 'public' | 'password';
/** 드림주 외모 묘사: none = 없음(자유 이입), described = 있음 */
export type Appearance = 'none' | 'described';

export interface WorkCounts {
  views: number;
  likes: number;
  comments: number;
  reposts: number;
  bookmarks: number;
}

export interface Work {
  id: string;
  authorId: string;
  author: { nickname: string };
  title: string;
  summary: string;
  category: WorkCategory;
  format: WorkFormat;
  fandom?: string;
  genres: string[];
  tags: string[];
  /** 지뢰(트리거) 태그: 거르기 필터용 */
  triggers: string[];
  appearance: Appearance;
  visibility: Visibility;
  commentsOff: boolean;
  coverUrl?: string;
  /** 탐색 '첫 문장 블라인드 뽑기'에 쓰는, 작가가 고른 첫 2줄 */
  hook?: string;
  /** 작가 외부 링크 (X·포스타입·후원) 최대 2개, https만 */
  links: Array<{ label: string; url: string }>;
  /** 인터랙티브: 엔딩 수 / 일반: 회차 수 */
  endingCount?: number;
  episodes?: Array<{ id: string; title: string; chars: number }>;
  chars: number;
  counts: WorkCounts;
  createdAt: string;
  updatedAt: string;
}

/** 엔딩을 본 독자가 고르는 여운 키워드 (#새벽감성 등, 정해진 목록에서만) */
export interface AfterglowVote {
  workId: string;
  keyword: string;
}

/** 비공개 익명 응원 쪽지: 작가 본인만 '응원 보관함'에서 읽음 */
export interface CheerNote {
  id: string;
  workId: string;
  text: string; // 최대 300자
  endingId?: string;
  createdAt: string;
}

/** 오류/끊김 1초 제보: 어느 장면·몇 번째 블록에서 막혔는지 */
export interface StuckReport {
  workId: string;
  sceneId: SceneId;
  blockIndex: number;
  createdAt: string;
}

// ───────────────────── 3. 브라우저에만 저장 (localStorage) ─────────────────────

/** 세이브 슬롯 3칸 */
export interface LocalSave {
  slot: 1 | 2 | 3;
  savedAt: number;
  sceneId: SceneId;
  label: string;
  game: unknown; // 엔진 상태 (engine/state.js)
}

/** 엔딩 도감 도장 */
export interface LocalEndingStamp {
  storyId: string;
  endingId: string;
  firstAt: number;
  name?: string;
  lastChoice?: string;
}

/** 작가 에디터 타임머신: 최근 5개 */
export interface LocalSnapshot {
  savedAt: number;
  text: string;
  chars: number;
}
